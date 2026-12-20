import assert from 'node:assert/strict';
import { test } from 'node:test';
import { workspaceParent } from './patches.mjs';
import { readSiblingMarkdown } from './markdown.mjs';
import { createRemoteImages } from './server.mjs';
import { installRemoteImages } from './client.mjs';

test('Markdown retries only a visible sibling inside the selected remote folder', async () => {
  const denied = { ok: false, error: { code: 'WORKSPACE_PATH_DENIED', details: { reason: 'outside-root' } } };
  let lookups = 0;
  let retries = 0;
  const gateway = {
    async *open(endpoint) {
      assert.equal(endpoint, 'workspace/follow');
      lookups++;
      yield { type: 'baseline', value: { items: [
        { workspaceId: 'a', path: 'E:/Projects/Notes', sessionIds: ['first'] },
        { workspaceId: 'b', path: 'E:/Projects/Docs', sessionIds: ['old', 'second'] }
      ], archivedSessionIds: ['old'] } };
    },
    async dispatchRemote(endpoint, { args }) {
      if (args.workspaceFileScopeId === 'first') return denied;
      assert.equal(args.workspaceFileScopeId, 'second');
      assert.equal(args.path, 'folder/readme.md');
      retries++;
      return { ok: true, value: { absolutePath: 'E:\\Projects\\Docs\\folder\\readme.md' } };
    }
  };
  const parent = workspaceParent('E:\\Projects\\');
  const request = (path, endpoint = 'workspaceFiles/read') => readSiblingMarkdown(gateway, endpoint, {
    args: { workspaceFileScopeId: 'first', path }
  }, new AbortController().signal, parent);
  for (const name of ['workspaceFiles/read', 'workspaceFiles/stat']) {
    assert.equal((await request('E:/Projects/Docs/folder/readme.md', name)).ok, true);
  }
  assert.equal(await request('E:/Projects/Other/private.md'), denied);
  assert.equal(await request('E:/Projects/Docs/../notes.md'), denied);
  assert.equal(await request('E:/Projects/Docs/file.txt'), denied);
  assert.equal(await request('E:/Other/Docs/file.md'), denied);
  assert.equal(await request('E:/Projects/Docs/file.md', 'workspaceFiles/write'), denied);
  assert.throws(() => workspaceParent('E:/'));
  assert.equal(lookups, 3);
  assert.equal(retries, 2);
});

test('Image preview is limited to the connected target and the session folder', async () => {
  const state = { mode: 'remote', backend: 'harness', connected: true, binaryWorkspaceDownload: true, connectedTargetDeviceId: 'peer' };
  const ui = { MarkdownDelegateProvider: () => {}, ImageLightbox: () => {} };
  const old = ui.MarkdownDelegateProvider;
  const react = {
    useSyncExternalStore: (_, f) => f(), useMemo: f => f(), useCallback: f => f,
    useState: () => [null, () => {}], createElement: (type, props, first) => first ?? props
  };
  const cleanup = installRemoteImages(react, ui, { getSnapshot: () => state }, 'dsh-app://app/');
  const { fileImages } = ui.MarkdownDelegateProvider({
    fileImages: { resourceAddress: () => 'dsh-resource://file/session/s1/E:/Projects/Docs/' }
  });
  assert.equal(fileImages.resolve('E:/Projects/Other/file.png'), 'data:,');
  assert.equal(fileImages.resolve('../file.png'), 'data:,');
  const url = new URL(fileImages.resolve('E:/Projects/Docs/diagram.png'));
  const previews = createRemoteImages();
  let status;
  let tickets = 0;
  const res = { writeHead(code) { status = code; return { end() {} }; } };
  const call = () => previews.serve({ url: url.href }, res, async (method, params) => {
    if (method === 'status') return { ok: true, value: state };
    assert.equal(method, 'workspace.download.ticket');
    assert.deepEqual(params, { targetDeviceId: 'peer', sessionId: 's1', path: 'diagram.png' });
    tickets++;
    return { ok: true, value: { ticket: 'once' } };
  }, async () => { status = previews.mime.get(res); });
  await call();
  assert.equal(status, 'image/png');
  state.connectedTargetDeviceId = 'other';
  await call();
  assert.equal(status, 409);
  url.searchParams.set('path', '../file.png');
  await call();
  assert.equal(status, 400);
  assert.equal(tickets, 1);
  cleanup();
  assert.equal(ui.MarkdownDelegateProvider, old);
});
