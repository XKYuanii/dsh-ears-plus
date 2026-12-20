// Runs inside the Remote client. Only ChatView provides a session-backed fileImages delegate.
export function installRemoteImages(React, ui, feed, base) {
  const original = ui.MarkdownDelegateProvider;
  if (typeof original !== 'function' || typeof ui.ImageLightbox !== 'function' ||
      !base.startsWith('dsh-app://app/')) return () => {};

  function mode() {
    const s = feed.getSnapshot();
    if (!s) return 'pending';
    if (s.mode !== 'remote' || s.backend !== 'harness') return 'native';
    if (!s.connected || !s.binaryWorkspaceDownload || !s.connectedTargetDeviceId ||
        (s.target?.deviceId && s.connectedTargetDeviceId !== s.target.deviceId)) return 'pending';
    return 'remote:' + s.connectedTargetDeviceId;
  }

  function makePreview(files, target) {
    const prefix = 'dsh-resource://file/session/';
    const root = files.resourceAddress('');
    if (!root?.startsWith(prefix)) return;
    const slash = root.indexOf('/', prefix.length);
    if (slash <= prefix.length) return;
    const session = decodeURIComponent(root.slice(prefix.length, slash));
    const dir = decodeURIComponent(root.slice(slash + 1)).replace(/\/+$/, '') + '/';
    const windows = /^[a-z]:\//i.test(dir);
    const key = value => windows ? value.toLowerCase() : value;
    const image = path => /\.(?:jpe?g|png|gif|webp|avif|bmp)$/i.test(path);
    function resolve(path) {
      if (!image(path)) return files.resolve(path);
      if (target === 'pending') return 'data:,';
      // Send only the path relative to the session root. Never try a local copy on failure.
      const full = path.replace(/\\/g, '/');
      let rel = full;
      if (/^(?:[a-z]:|\/)/i.test(full)) {
        if (dir === '/' || !key(full).startsWith(key(dir))) return 'data:,';
        rel = full.slice(dir.length);
      }
      rel = rel.replace(/^(\.\/)+/, '');
      if (/[:\x00-\x1f]/.test(rel) || rel.split('/').some(p => !p || p === '.' || p === '..')) return 'data:,';
      const url = new URL('ds-harness-remote/workspace.preview/api/file', base);
      url.searchParams.set('target', target.slice('remote:'.length));
      url.searchParams.set('session', session);
      url.searchParams.set('path', rel);
      return url.href;
    }
    return { ...files, resolve };
  }

  function RemoteMarkdown(props) {
    const target = React.useSyncExternalStore(feed.subscribe, mode, mode);
    const files = props.fileImages;
    const preview = React.useMemo(() => {
      if (target === 'native' || typeof files?.resourceAddress !== 'function') return;
      try { return makePreview(files, target); } catch { return; }
    }, [files, target]);
    const [opened, show] = React.useState(null);
    const close = React.useCallback(() => show(null), []);
    const openFile = React.useCallback((path, opts) => {
      if (preview && opts?.line === undefined && /\.(?:jpe?g|png|gif|webp|avif|bmp)$/i.test(path)) {
        const src = preview.resolve(path);
        if (src && src !== 'data:,') {
          show({ preview, src, alt: path });
          return;
        }
      }
      return props.openFile(path, opts);
    }, [preview, props.openFile]);
    const body = React.createElement(original, preview ? {
      ...props, fileImages: preview, openFile: props.openFile ? openFile : undefined
    } : props);
    return React.createElement(React.Fragment, null, body,
      preview && opened?.preview === preview ? React.createElement(ui.ImageLightbox, {
        src: opened.src, alt: opened.alt, labels: files.labels, onClose: close
      }) : null);
  }

  ui.MarkdownDelegateProvider = RemoteMarkdown;
  return () => {
    if (ui.MarkdownDelegateProvider === RemoteMarkdown) ui.MarkdownDelegateProvider = original;
  };
}
