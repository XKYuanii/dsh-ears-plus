import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, empty, readOptions, workspaceParent } from './patches.mjs';

const hashes = {
  'index.js': '88de284cea790dc091d37896fb64454d4bd4dad33db1e74f7fc0ae6b5d2a6dec',
  'client.js': 'a01e45cdee7c6f6ed7be1eadc8c93b94879c1b71ab1e8a35d52271b435a8b419'
};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const usage = 'node manage.mjs status | apply <voice images markdown> [--parent "E:/Projects"] | remove <voice images markdown | all>';

function configure(state, [action = 'status', ...args]) {
  if (action === 'status' && !args.length) return state;
  if (!['apply', 'remove'].includes(action) || !args.length) throw Error(usage);
  if (action === 'remove' && args.length === 1 && args[0] === 'all') return empty;
  const start = args.indexOf('--parent');
  const parent = start === -1 ? undefined : args.splice(start, 2)[1];
  if (!args.length || args.some(name => !Object.hasOwn(empty, name)) ||
      (start !== -1 && (action !== 'apply' || !args.includes('markdown') || !parent))) throw Error(usage);
  const next = { ...state };
  for (const key of args) {
    if (key === 'markdown') next.markdown = action === 'remove' ? null : workspaceParent(parent ?? state.markdown);
    else next[key] = action === 'apply';
  }
  return next;
}

function replace(file, before, after) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(tmp, after, { flag: 'wx' });
    if (!before.equals(readFileSync(file))) throw Error('Remote changed during installation. Try again.');
    renameSync(tmp, file);
  } finally {
    if (existsSync(tmp)) unlinkSync(tmp);
  }
}

export function manage(pkg, backup, args) {
  const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
  if (manifest.name !== 'ds-harness-remote' || manifest.version !== '0.6.11' || manifest.main !== './dist/index.js') {
    throw Error('Only the published ds-harness-remote 0.6.11 package is supported.');
  }
  const files = Object.entries(hashes).map(([name, digest]) => {
    const file = join(pkg, 'dist', name);
    const before = readFileSync(file);
    const saved = join(backup, digest + '.bak');
    const original = hash(before) === digest ? before : existsSync(saved) && readFileSync(saved);
    if (!original || hash(original) !== digest) throw Error('Missing clean original or incompatible edits in ' + name);
    return { file, name, before, saved, original, digest };
  });
  const state = readOptions(files[0].before.toString('utf8'));
  const next = configure(state, args);
  for (const item of files) {
    const src = item.original.toString('utf8');
    if (!item.before.equals(Buffer.from(build(item.name, src, state)))) {
      throw Error('Unrecognized edits in ' + item.name + '. No files changed.');
    }
    item.after = next === state ? item.before : Buffer.from(build(item.name, src, next));
  }
  const changes = files.filter(item => !item.before.equals(item.after));
  if (changes.length) {
    mkdirSync(backup, { recursive: true });
    for (const { saved, original, digest } of changes) {
      if (!existsSync(saved)) writeFileSync(saved, original, { flag: 'wx' });
      if (hash(readFileSync(saved)) !== digest) throw Error('Original backup verification failed.');
    }
  }
  const done = [];
  try {
    for (const item of changes) {
      replace(item.file, item.before, item.after);
      done.push(item);
      if (!readFileSync(item.file).equals(item.after)) throw Error('Installation verification failed.');
    }
  } catch (error) {
    for (const item of done.reverse()) replace(item.file, item.after, item.before);
    throw error;
  }
  return { options: next, changed: done.map(item => item.name) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const pkg = join(homedir(), '.dsh', 'profiles', 'desktop', 'node_modules', 'ds-harness-remote');
    const backup = join(process.env.LOCALAPPDATA || homedir(), 'DSH-Ears-Plus', 'remote-0.6.11');
    if (!existsSync(join(pkg, 'package.json'))) throw Error('DS Remote was not found in the default DSH Desktop profile.');
    const result = manage(pkg, backup, process.argv.slice(2));
    for (const [key, value] of Object.entries(result.options)) console.log(key, value ? 'on' : 'off');
    console.log(result.changed.length ? 'Quit and reopen DSH Desktop for the changes to take effect.' : 'No files changed.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
