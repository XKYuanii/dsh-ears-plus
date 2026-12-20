// Runs on the controlling desktop, never in the remote file service. The
// original session is authoritative. Only the specific outside-root error
// can mean a document link belongs to a different visible workspace.
export async function readSiblingMarkdown(gateway, endpoint, payload, signal, parent) {
  const args = payload?.args;
  const path = typeof args?.path === 'string' ? args.path.replaceAll('\\', '/') : '';
  const source = args?.workspaceFileScopeId;
  const invoke = () => gateway.dispatchRemote(endpoint, payload, signal);
  const prefix = parent + '/';
  const within = path.toLowerCase().startsWith(prefix.toLowerCase());
  const slash = path.indexOf('/', prefix.length);
  if (!['workspaceFiles/stat', 'workspaceFiles/read'].includes(endpoint) ||
      typeof source !== 'string' || !source || !within || slash <= prefix.length ||
      !/\.(?:md|markdown)$/i.test(path) || path.length > 4096 ||
      path.slice(3).split('/').some(part =>
        !part || /[:<>"|?*\x00-\x1f\x7f]/.test(part) || /[. ]$/.test(part)) ||
      args.baseFile !== undefined || args.options !== undefined || args.sessionId || args.agentId) return invoke();

  let original, failure;
  try {
    original = await invoke();
    if (original?.ok) return original;
  } catch (error) {
    failure = error;
  }
  const denied = failure || original?.error;
  const unchanged = () => {
    signal.throwIfAborted();
    if (failure) throw failure;
    return original;
  };
  if (denied?.code !== 'WORKSPACE_PATH_DENIED' ||
      (denied.details?.reason !== 'outside-root' &&
       denied.message !== 'The requested workspace path is outside the workspace.')) return unchanged();

  // Read the same authenticated peer's current, permission-filtered registry.
  // Do not reuse a session id across connections or consult a local filesystem.
  const lookup = new AbortController();
  let iterator, baseline;
  try {
    const active = AbortSignal.any([signal, lookup.signal, AbortSignal.timeout(5000)]);
    const stream = await gateway.open('workspace/follow', {args:{}}, active);
    iterator = stream[Symbol.asyncIterator]();
    const first = await iterator.next();
    if (!first.done && first.value?.type === 'baseline') baseline = first.value.value;
  } catch {
    return unchanged();
  } finally {
    lookup.abort();
    try { await iterator?.return?.(); } catch {}
  }
  if (!Array.isArray(baseline?.items)) return unchanged();
  const key = value => typeof value === 'string' ? value.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase() : '';
  const rows = baseline.items.filter(row => {
    if (!row?.workspaceId || !Array.isArray(row.sessionIds)) return false;
    const dir = key(row.path);
    return dir.startsWith(prefix.toLowerCase()) && dir.length > prefix.length &&
      !dir.slice(prefix.length).includes('/');
  });
  const root = path.slice(0, slash);
  const from = rows.find(row => row.sessionIds.includes(source));
  const owner = rows.find(row => key(row.path) === key(root));
  if (!from || !owner || from.workspaceId === owner.workspaceId) return unchanged();
  const archived = new Set(baseline.archivedSessionIds ?? []);
  const sessionId = owner.sessionIds.find(id => typeof id === 'string' && id && id !== source && !archived.has(id));
  if (!sessionId) return unchanged();

  // Relative to the owner's root, so the original host still enforces scope,
  // links, protected paths and read limits. Only return the requested file.
  signal.throwIfAborted();
  const nextArgs = {workspaceFileScopeId:sessionId, path:path.slice(root.length + 1)};
  if (endpoint === 'workspaceFiles/read' && args.range !== undefined) nextArgs.range = args.range;
  const result = await gateway.dispatchRemote(endpoint, {...payload, args:nextArgs}, signal);
  if (result?.ok && key(result.value?.absolutePath) !== key(path)) return unchanged();
  return result;
}
