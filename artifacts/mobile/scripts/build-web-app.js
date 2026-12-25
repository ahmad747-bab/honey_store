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
const html = fs.readFileSync(page, 'utf8').replace(/(href|src)="\/(manifest\.webmanifest|apple-touch-icon\.png|icon-192\.png)"/g, `$1="${BASE}/$2"`);

// The scripts and fonts are about 5 MB; the store sends these smaller copies instead (public/.htaccess there).
const shrink = (file) => fs.writeFileSync(`${file}.gz`, zlib.gzipSync(fs.readFileSync(file), { level: 9 }));
const scripts = path.join(built, '_expo', 'static', 'js', 'web');
for (const name of fs.readdirSync(scripts)) {
  if (name.endsWith('.js')) shrink(path.join(scripts, name));
}
for (const name of fs.readdirSync(path.join(built, 'assets'), { recursive: true })) {
  if (name.endsWith('.ttf')) shrink(path.join(built, 'assets', name));
}

// The page brings the other screens after it opens (public/index.html).
const pages = fs.readdirSync(scripts).filter((name) => name.endsWith('.js') && !html.includes(name)).map((name) => `${BASE}/_expo/static/js/web/${name}`);
fs.writeFileSync(page, html.replace('<div id="root">', () => `<script>window.__pages=${JSON.stringify(pages)}</script>\n    <div id="root">`));

if (target) {
  if (path.basename(target) !== BASE.slice(1)) {
    console.error(`The folder must be called "${BASE.slice(1)}": ${target}`);
    process.exit(1);
  }
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(built, target, { recursive: true });
}
console.log(`Web app ready: ${target ?? built}`);
