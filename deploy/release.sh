#!/usr/bin/env bash
# نشر آخر تعديلات مرفوعة على السيرفر (root):   bash /var/www/honey-store/deploy/release.sh
# يأخذ نسخة احتياطية أولاً، والموقع يعرض "صيانة" دقيقة أو أقل. إذا فشلت خطوة يتوقف ويفتح الموقع من جديد.
set -euo pipefail

main() {
    ROOT=/var/www/honey-store
    as() { runuser -u honey -- env HOME=/home/honey "$@"; }
    cd /
    as php "$ROOT/artisan" store:backup --keep=14
    as git -C "$ROOT" fetch --quiet
    echo "التعديلات الجديدة:"; as git -C "$ROOT" --no-pager log --oneline 'HEAD..@{u}'
    trap 'as php "$ROOT/artisan" up' EXIT
    as php "$ROOT/artisan" down --retry=15
    as git -C "$ROOT" merge --ff-only --quiet '@{u}'
    as composer install --working-dir="$ROOT" --no-dev --optimize-autoloader --no-interaction --quiet
    as php "$ROOT/artisan" migrate --force
    as php "$ROOT/artisan" view:cache
    systemctl reload php8.3-fpm
    as php "$ROOT/artisan" store:ready || true
}
main "$@"   # داخل دالة: الملف نفسه قد يتغيّر أثناء السحب
