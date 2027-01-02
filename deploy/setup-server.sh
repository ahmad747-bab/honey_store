#!/usr/bin/env bash
# تجهيز سيرفر جديد (Ubuntu 24.04) للمتجر. يُشغَّل مرة واحدة بصلاحية root، وإعادته لا تمسح شيئاً موجوداً:
#   bash setup-server.sh example.com me@example.com
# قبله: حزمة "php artisan store:launch-copy" منسوخة إلى /root/launch
set -euo pipefail

DOMAIN="${1:?اكتب الدومين}"; EMAIL="${2:?اكتب إيميلك (لشهادة HTTPS)}"
REPO="${REPO:-https://github.com/ahmad747-bab/honey_store.git}"; BRANCH="${BRANCH:-hamza-backend}"
ROOT=/var/www/honey-store; LAUNCH=/root/launch; PG=19
[ "$(id -u)" = 0 ] || { echo "شغّله بصلاحية root"; exit 1; }
. /etc/os-release; [ "$VERSION_ID" = 24.04 ] || { echo "مجهّز لـ Ubuntu 24.04، وهذا $VERSION_ID"; exit 1; }
step() { printf '\n== %s\n' "$1"; }
as() { runuser -u honey -- env HOME=/home/honey "$@"; }   # بلا HOME يحاول git و composer قراءة /root ويفشلان
artisan() { as php "$ROOT/artisan" "$@"; }
cd /

step "البرامج"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q; apt-get upgrade -yq
apt-get install -yq apache2 git unzip curl composer ufw fail2ban unattended-upgrades certbot python3-certbot-apache python3-venv postgresql-common \
    php8.3-fpm php8.3-cli php8.3-pgsql php8.3-mbstring php8.3-xml php8.3-curl php8.3-gd php8.3-intl php8.3-bcmath php8.3-zip
/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt-get install -yq "postgresql-$PG"
timedatectl set-timezone Asia/Damascus

step "ذاكرة احتياطية"
if [ -z "$(swapon --show --noheadings)" ]; then
    fallocate -l 2G /swapfile; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

step "ملفات الموقع"
id honey >/dev/null 2>&1 || useradd --create-home --shell /bin/bash honey
install -d -o honey -g honey "$ROOT"; install -d -o honey -g honey -m 700 /var/backups/honey-store
[ -d "$ROOT/.git" ] || as git clone --branch "$BRANCH" "$REPO" "$ROOT"
if [ ! -f "$ROOT/.env" ]; then
    PASSWORD="$(openssl rand -hex 24)"
    sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__DB_PASSWORD__/$PASSWORD/" "$ROOT/deploy/env.production.example" > "$ROOT/.env"
    chown honey:honey "$ROOT/.env"; chmod 600 "$ROOT/.env"
fi
as composer install --working-dir="$ROOT" --no-dev --optimize-autoloader --no-interaction
grep -q '^APP_KEY=.' "$ROOT/.env" || artisan key:generate --force

step "قاعدة البيانات"
PASSWORD="$(sed -n 's/^DB_PASSWORD=//p' "$ROOT/.env")"
db() { runuser -u postgres -- psql -tAc "$1" "${@:2}"; }
[ "$(db "select 1 from pg_roles where rolname='honey_store'")" = 1 ] || db "create role honey_store login password '$PASSWORD'"
[ "$(db "select 1 from pg_database where datname='honey_store'")" = 1 ] || runuser -u postgres -- createdb -O honey_store honey_store
if [ "$(db "select to_regclass('public.products') is null" -d honey_store)" = t ]; then
    [ -f "$LAUNCH/database.dump" ] || { echo "ناقص $LAUNCH/database.dump"; exit 1; }
    PGPASSWORD="$PASSWORD" pg_restore --exit-on-error --no-owner --no-privileges -h 127.0.0.1 -U honey_store -d honey_store "$LAUNCH/database.dump"
fi
artisan migrate --force
if [ -d "$LAUNCH/sham-cash" ]; then
    install -d -o honey -g honey "$ROOT/storage/app/private/sham-cash"; cp -n "$LAUNCH"/sham-cash/* "$ROOT/storage/app/private/sham-cash/"
fi
[ ! -d "$LAUNCH/m" ] || [ -d "$ROOT/public/m" ] || cp -r "$LAUNCH/m" "$ROOT/public/m"
chown -R honey:honey "$ROOT/storage/app" "$ROOT/public"; chmod -R a+rX "$ROOT/public"
artisan view:cache

step "صوت المساعد"
[ -x /opt/honey-tts/bin/python ] || { python3 -m venv /opt/honey-tts && /opt/honey-tts/bin/pip install -q edge-tts; }

step "PHP و Apache"
cat > /etc/php/8.3/mods-available/honey.ini <<'INI'
upload_max_filesize=12M
post_max_size=14M
memory_limit=256M
expose_php=Off
opcache.memory_consumption=192
INI
phpenmod honey
cat > /etc/php/8.3/fpm/pool.d/honey.conf <<'POOL'
[honey]
user = honey
group = honey
listen = /run/php/honey.sock
listen.owner = www-data
listen.group = www-data
pm = dynamic
pm.max_children = 12
pm.start_servers = 3
pm.min_spare_servers = 2
pm.max_spare_servers = 5
pm.max_requests = 500
POOL
printf 'ServerTokens Prod\nServerSignature Off\n' > /etc/apache2/conf-available/honey.conf
[ -f /etc/apache2/sites-available/honey.conf ] || sed "s/__DOMAIN__/$DOMAIN/g" "$ROOT/deploy/apache-site.conf" > /etc/apache2/sites-available/honey.conf
a2enmod -q proxy_fcgi setenvif rewrite headers ssl http2
a2dismod -qf deflate   # الموقع يضغط صفحاته وملفاته بنفسه
a2enconf -q honey; a2ensite -q honey; a2dissite -q 000-default || true
apache2ctl configtest; systemctl restart php8.3-fpm apache2

step "المهام التلقائية والحماية"
cat > /etc/cron.d/honey-store <<CRON
* * * * * honey php $ROOT/artisan schedule:run >/dev/null 2>&1
0 3 * * * honey php $ROOT/artisan store:backup --keep=14 >/dev/null 2>&1
CRON
ufw allow OpenSSH; ufw allow 'Apache Full'; ufw --force enable
systemctl enable --now fail2ban unattended-upgrades
artisan store:backup

step "شهادة HTTPS"
NAMES=(-d "$DOMAIN"); getent hosts "www.$DOMAIN" >/dev/null && NAMES+=(-d "www.$DOMAIN")
certbot --apache --non-interactive --agree-tos --redirect --keep-until-expiring --expand -m "$EMAIL" "${NAMES[@]}" || echo "ما طلعت الشهادة: تأكد أن الدومين يشير إلى هذا السيرفر، ثم أعد تشغيل السكربت."

step "باقي عليك"
echo "1) الأدمن:      runuser -u honey -- php $ROOT/artisan store:admin you@example.com --name=\"الاسم\" --phone=09..."
echo "2) الإعدادات:   nano $ROOT/.env   (الإيميل، مفتاح المساعد، مفاتيح الإشعارات)"
echo "3) الفحص:       runuser -u honey -- php $ROOT/artisan store:ready"
