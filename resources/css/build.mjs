// يبني public/css/site.css من كلاسات الصفحات، ويجهّز نسخة مضغوطة (.gz) منه ومن المكتبات الثابتة (public/.htaccess يرسلها).
// التشغيل من مجلد المشروع: node resources/css/build.mjs
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const out = 'public/css/site.css';
const tailwind = process.env.TAILWIND || 'npx --yes tailwindcss@3.4.17';
execSync(`${tailwind} -c tailwind.config.cjs -i resources/css/site.css -o ${out} --minify`, { stdio: 'inherit' });

const libraries = readdirSync('public/vendor', { recursive: true }).map((f) => `public/vendor/${f}`.replaceAll('\\', '/')).filter((f) => /\.(js|css)$/.test(f) && !f.endsWith('fonts.css'));
for (const file of [out, ...libraries]) {
    const plain = Buffer.from(readFileSync(file, 'utf8').replaceAll('\r\n', '\n'));   // نفس النتيجة على كل كمبيوتر
    const small = gzipSync(plain, { level: 9 });
    writeFileSync(`${file}.gz`, small);
    console.log(file, `${Math.round(plain.length / 1024)} KB -> ${Math.round(small.length / 1024)} KB`);
}
