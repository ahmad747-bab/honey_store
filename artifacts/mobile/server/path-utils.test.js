const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  indexStaticFiles,
  readConfinedFile,
  resolveStaticPath,
} = require('./path-utils');

test('indexStaticFiles creates exact URL keys and skips symbolic links', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-root-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-outside-'));
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });

  fs.mkdirSync(path.join(root, 'assets'));
  fs.writeFileSync(path.join(root, 'assets', 'bundle.js'), 'safe');
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'outside');
  fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(root, 'secret.txt'));

  const files = indexStaticFiles(root);
  assert.equal(files.get('/assets/bundle.js'), path.join(root, 'assets', 'bundle.js'));
  assert.equal(files.has('/secret.txt'), false);
  assert.equal(files.has('/../secret.txt'), false);
});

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

test('readConfinedFile reads a regular file through its open descriptor', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-root-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const filePath = path.join(root, 'index.html');
  fs.writeFileSync(filePath, 'safe');

  const result = readConfinedFile(root, filePath);
  assert.equal(result.status, 'ok');
  if (result.status === 'ok') {
    assert.equal(result.content.toString(), 'safe');
    assert.equal(result.stats.isFile(), true);
  }
});

test('readConfinedFile rejects a symlink swap after path validation', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-root-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'honeyflow-static-outside-'));
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });

  const candidate = path.join(root, 'asset.txt');
  const outsideFile = path.join(outside, 'secret.txt');
  fs.writeFileSync(candidate, 'safe');
  fs.writeFileSync(outsideFile, 'outside-secret');

  const validatedPath = resolveStaticPath(root, '/asset.txt');
  assert.equal(validatedPath, candidate);
  fs.unlinkSync(candidate);
  fs.symlinkSync(outsideFile, candidate, 'file');

  const result = readConfinedFile(root, validatedPath);
  assert.equal(result.status, 'forbidden');
  if (result.status === 'ok') {
    assert.equal(result.content.toString().includes('outside-secret'), false);
  }
});
