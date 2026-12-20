// Called only after DS Remote's existing control-route authentication and owner check.
export function createRemoteImages() {
  const types = new Map(Object.entries({
    jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', png: 'image/png',
    webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp'
  }));
  const mime = new WeakMap();
  // Two transfers per peer are supported. Don't issue single-use tickets until a slot is free.
  const waiters = [];
  let active = 0;
  function resolve(raw) {
    const path = raw.replace(/\\/g, '/');
    if (!path || path.length > 4096 || /[:\x00-\x1f\x7f]/.test(path) ||
        path.split('/').some(p => !p || p === '.' || p === '..')) return;
    if (!/\.[a-z]+$/i.test(path)) return;
    const type = types.get(path.split('.').pop().toLowerCase());
    if (!type) return;
    return { path, type };
  }

  async function serve(req, res, control, serveDownload) {
    const fail = code => {
      if (!res.headersSent && !res.destroyed) res.writeHead(code, { 'Cache-Control': 'no-store' }).end();
    };
    const params = new URL(req.url, 'http://dsh.internal').searchParams;
    const targetDeviceId = params.get('target');
    const sessionId = params.get('session');
    const file = resolve(params.get('path') || '');
    if (!sessionId || !targetDeviceId || !file) return fail(400);
    if (waiters.length >= 96) return fail(429);
    if (active >= 2) await new Promise(next => waiters.push(next));
    else active++;
    try {
      if (res.destroyed) return;
      const signal = AbortSignal.timeout(15000);
      const status = await control('status', {}, signal);
      const s = status.ok && status.value;
      if (!s || s.mode !== 'remote' || s.backend !== 'harness' || !s.connected ||
          !s.binaryWorkspaceDownload || s.connectedTargetDeviceId !== targetDeviceId ||
          (s.target?.deviceId && s.target.deviceId !== targetDeviceId)) return fail(409);
      if (res.destroyed) return;
      const result = await control('workspace.download.ticket', { targetDeviceId, sessionId, path: file.path }, signal);
      if (!result.ok || !result.value?.ticket) return fail(409);
      mime.set(res, file.type);
      await serveDownload(result.value.ticket, res);
    } catch {
      fail(502);
    } finally {
      mime.delete(res);
      if (waiters.length) waiters.shift()();
      else active--;
    }
  }
  return { mime, serve };
}
