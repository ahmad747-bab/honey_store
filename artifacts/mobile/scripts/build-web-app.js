/**
 * Web version of the app: opens from a link, and from the home screen on iPhone and Android.
 *
 *   pnpm build:web-app <folder>      e.g. pnpm build:web-app ../../../honey_store/public/m
 *
 * The store serves the folder at /m and answers its requests at /app, so both share one address.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BASE = '/m';
const project = path.resolve(__dirname, '..');
const built = path.join(project, 'web-app-build');
const target = process.argv[2] && path.resolve(process.argv[2]);

const cli = require.resolve('expo/bin/cli', { paths: [project] });
const result = spawnSync(process.execPath, [cli, 'export', '--platform', 'web', '--output-dir', built], {
  cwd: project,
  stdio: 'inherit',
  env: { ...process.env, WEB_APP_BASE: BASE, EXPO_PUBLIC_API_URL: '/app' },
});
if (result.status !== 0) process.exit(result.status ?? 1);

// Files of public/ keep the links they were written with; only the bundler's own links get the base.
const page = path.join(built, 'index.html');
fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/href="\/(manifest\.webmanifest|apple-touch-icon\.png)"/g, `href="${BASE}/$1"`));

// The scripts are about 4 MB; the store sends these smaller copies instead (public/.htaccess there).
const scripts = path.join(built, '_expo', 'static', 'js', 'web');
for (const name of fs.readdirSync(scripts)) {
  if (name.endsWith('.js')) fs.writeFileSync(path.join(scripts, `${name}.gz`), zlib.gzipSync(fs.readFileSync(path.join(scripts, name)), { level: 9 }));
}

if (target) {
  if (path.basename(target) !== BASE.slice(1)) {
    console.error(`The folder must be called "${BASE.slice(1)}": ${target}`);
    process.exit(1);
  }
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(built, target, { recursive: true });
}
console.log(`Web app ready: ${target ?? built}`);
