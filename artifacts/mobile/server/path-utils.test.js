const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { resolveStaticPath } = require('./path-utils');

test('resolveStaticPath accepts files within the static root', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-root-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  fs.writeFileSync(path.join(root, 'index.html'), 'safe');
  assert.equal(
    resolveStaticPath(root, '/index.html'),
    path.join(root, 'index.html'),
  );
});

test('resolveStaticPath rejects parent traversal and sibling-prefix paths', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-root-'));
  const sibling = `${root}-outside`;
  fs.mkdirSync(sibling);
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(sibling, { recursive: true, force: true });
  });

  fs.writeFileSync(path.join(sibling, 'secret.txt'), 'outside');
  assert.equal(resolveStaticPath(root, '../outside/secret.txt'), null);
  assert.equal(resolveStaticPath(root, '/../../etc/passwd'), null);
  assert.equal(resolveStaticPath(root, '../' + path.basename(sibling) + '/secret.txt'), null);
});

test('resolveStaticPath rejects symlinks that resolve outside the static root', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-root-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-outside-'));
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });

  fs.writeFileSync(path.join(outside, 'secret.txt'), 'outside');
  fs.symlinkSync(outside, path.join(root, 'linked'), 'dir');
  assert.equal(resolveStaticPath(root, '/linked/secret.txt'), null);
});
