import { installRemoteImages } from './client.mjs';
import { createRemoteImages } from './server.mjs';
import { readSiblingMarkdown } from './markdown.mjs';

const marker = '// dsh-ears-plus remote v1 ';
export const empty = { voice: false, images: false, markdown: null };

export function workspaceParent(value) {
  const dir = typeof value === 'string' ? value.replaceAll('\\', '/').replace(/\/+$/, '') : '';
  if (!/^[a-z]:\/.+/i.test(dir) || dir.length > 4096 ||
      dir.slice(3).split('/').some(part => !part || /[:<>"|?*\x00-\x1f\x7f\u2028\u2029]/.test(part) || /[. ]$/.test(part))) {
    throw Error('Markdown requires --parent with an absolute Windows folder on the remote device, e.g. "E:/Projects".');
  }
  return dir;
}

// The marker only describes how to reproduce the expected files. The installer
// always compares both files byte-for-byte with a build from a verified original.
export function readOptions(index) {
  const pos = index.indexOf(marker);
  if (pos < 0) return { ...empty };
  const value = JSON.parse(index.slice(pos + marker.length, index.indexOf('\n', pos)));
  return {
    voice: value.voice === true,
    images: value.images === true,
    markdown: value.markdown === null ? null : workspaceParent(value.markdown)
  };
}

export function build(name, src, options) {
  const { voice, images, markdown } = options;
  if (images) src = addImages(name, src);
  if (name !== 'index.js' || (!voice && !images && !markdown)) return src;
  const anchor = 'var LOCAL_ONLY_NAMESPACES = /* @__PURE__ */ new Set(["dynamicCordisRunner"]);';
  const routes = voice ? anchor.replace(']);', ', "dshEars"]);') : anchor;
  src = once(src, anchor, marker + JSON.stringify(options) + '\n' + routes);
  if (markdown) {
    const call = '    const result = await this.dispatchRemote(endpoint, payload, signal);';
    src = once(src, call, [
      '    if (endpoint === "workspaceFiles/stat" || endpoint === "workspaceFiles/read") {',
      '      return (' + readSiblingMarkdown.toString() + ')(this, endpoint, payload, signal, ' +
        JSON.stringify(workspaceParent(markdown)) + ');',
      '    }', call
    ].join('\n'));
  }
  return src;
}

function once(src, anchor, replacement) {
  if (src.split(anchor).length !== 2) throw Error('Expected a unique insertion point in DS Remote.');
  return src.replace(anchor, () => replacement);
}
function addImages(name, src) {
  if (name === 'client.js') {
    const anchor = '        ctx.inject(["fileUpload"], (uploadContext) => {';
    const install = [
      '        // DSH Remote workspace images',
      '        if (!isHostcTunnel && pageDocument.baseURI.startsWith("dsh-app://app/")) {',
      '          ctx.effect(() => {',
      '            try {',
      '              const ui = require2("@deepseek-ai/dsh-client-ui-primitives/client");',
      '              return (' + installRemoteImages.toString() + ')(React, ui, statusFeed, pageDocument.baseURI);',
      '            } catch (error) { console.warn("DS Remote image preview unavailable", error); return () => {}; }',
      '          }, "ds-harness-remote: workspace images");',
      '        }'
    ].join('\n');
    return once(src, anchor, install + '\n' + anchor);
  }
  const marker = 'var DOWNLOAD_TICKET_PATH = ';
  const declaration = 'const dshRemoteImages = (' + createRemoteImages.toString() + ')();\n';
  src = once(src, marker, declaration + marker);
  const anchor = '  const download = req.method === "GET" ? DOWNLOAD_TICKET_PATH.exec(endpoint ?? "") : null;';
  src = once(src, anchor, [
    '  if (req.method === "GET" && endpoint === "workspace.preview/api/file" && serveDownload) {',
    '    return dshRemoteImages.serve(req, res, handler, serveDownload);',
    '  }', anchor
  ].join('\n'));
  const headers = '        "Content-Type": "application/octet-stream",\n        "Content-Disposition": ' +
    String.fromCharCode(96) + 'attachment; filename*=UTF-8';
  return once(src, headers, headers
    .replace('"application/octet-stream"', 'dshRemoteImages.mime.get(response) ?? "application/octet-stream"')
    .replace('"Content-Disposition": ', '"Content-Disposition": dshRemoteImages.mime.has(response) ? "inline" : '));
}
