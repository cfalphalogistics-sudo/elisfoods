#!/usr/bin/env bash
# Release the API (backend/) to the VPS from this Mac.
#
#   backend/deploy/release.sh            # deploy the committed HEAD
#   backend/deploy/release.sh rollback   # swap app.old back in
#
# Server access only via the SSH alias below (host/user/key live in ~/.ssh/config).
# Layout on the server, under the CloudPanel site's htdocs folder:
#   app/       live release (web root = app/public)
#   app.old/   previous release, kept for rollback
#   app.new/   release being prepared
#   shared/.env, shared/storage/   kept across releases (uploaded images live here)
#   backups/   tar of app + gzipped DB dump taken before every deploy
set -euo pipefail

SSH_ALIAS="${SSH_ALIAS:-smartwayspos}"
SITE_USER="${SITE_USER:-elisfoods}"
DOMAIN="${DOMAIN:-api.elisfoodsgh.com}"
PHP="${PHP:-php8.4}"
BASE="/home/${SITE_USER}/htdocs/${DOMAIN}"

remote() { ssh -o BatchMode=yes -o ServerAliveInterval=10 -o ServerAliveCountMax=3 "$SSH_ALIAS" "$@"; }
as_site() { remote "sudo -u ${SITE_USER} -H bash -lc $(printf '%q' "set -euo pipefail; cd ${BASE}; $1")"; }

if [ "${1:-}" = "rollback" ]; then
  echo "==> Rolling back to app.old"
  as_site "test -d app.old && mv app app.failed.\$(date +%Y%m%d%H%M%S) && mv app.old app && cd app && ${PHP} artisan optimize && ${PHP} artisan up"
  echo "Rolled back. Note: database migrations are NOT reversed; restore from backups/ if needed."
  exit 0
fi

REPO_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
SHA="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"
if [ -n "$(git -C "$REPO_ROOT" status --porcelain -- backend)" ]; then
  echo "Note: uncommitted changes in backend/ are NOT deployed (deploying ${SHA})."
fi

echo "==> Preflight"
as_site "test -f shared/.env || { echo 'Missing ${BASE}/shared/.env — create it first (see DEPLOY-CLOUDPANEL.md).'; exit 1; }
         mkdir -p shared/storage/app/public shared/storage/framework/{cache/data,sessions,views} shared/storage/logs backups
         if [ ! -d app ] && ! grep -qE '^ADMIN_PASSWORD=.{12,}' shared/.env; then
           echo 'First deploy needs ADMIN_PASSWORD (12+ chars) in shared/.env — the owner sets it, never this script.'; exit 1
         fi
         rm -rf app.new"

echo "==> Backup current app and database"
as_site "TS=\$(date +%Y%m%d-%H%M%S)
  if [ -d app ]; then tar -czf backups/app-\$TS.tgz --exclude=app/node_modules --exclude=app/vendor app; fi
  set -a; . <(grep -E '^DB_(HOST|PORT|DATABASE|USERNAME|PASSWORD)=' shared/.env); set +a
  MYSQL_PWD=\"\$DB_PASSWORD\" mysqldump --single-transaction --no-tablespaces -h \"\${DB_HOST:-127.0.0.1}\" -P \"\${DB_PORT:-3306}\" -u \"\$DB_USERNAME\" \"\$DB_DATABASE\" | gzip > backups/db-\$TS.sql.gz
  ls -1t backups/app-*.tgz 2>/dev/null | tail -n +6 | xargs -r rm -f
  ls -1t backups/db-*.sql.gz | tail -n +11 | xargs -r rm -f
  echo \"backup \$TS ok\""

echo "==> Upload ${SHA} into app.new"
git -C "$REPO_ROOT" archive --format=tar "$SHA" backend \
  | remote "sudo -u ${SITE_USER} bash -c 'mkdir -p ${BASE}/app.new && tar -x --strip-components=1 -C ${BASE}/app.new'"

echo "==> Build and check app.new"
as_site "cd app.new
  ln -sfn ../shared/.env .env
  rm -rf storage && ln -sfn ../shared/storage storage
  echo '${SHA}' > REVISION
  composer install --no-dev --optimize-autoloader --no-interaction --quiet
  npm ci --no-audit --no-fund --silent && npm run build --silent && rm -rf node_modules
  ${PHP} artisan --version
  ${PHP} artisan tinker --execute='DB::connection()->getPdo(); echo \"db connection ok\".PHP_EOL;'"

echo "==> Swap in (brief maintenance window)"
# Seeding resets store settings and re-adds deleted demo products, so it must only
# ever run when there is no previous release. (tinker exits 1 whatever it runs, so
# it can't be used to decide this.)
as_site "FIRST_DEPLOY=yes
  if [ -d app ]; then FIRST_DEPLOY=no; (cd app && ${PHP} artisan down --retry=15 || true); fi
  (cd app.new && ${PHP} artisan migrate --force)
  rm -rf app.old
  if [ -d app ]; then mv app app.old; fi
  mv app.new app
  cd app
  if [ \"\$FIRST_DEPLOY\" = yes ]; then
    echo 'First deploy: seeding menu data and admin user'; ${PHP} artisan db:seed --force
  fi
  ln -sfn ../storage/app/public public/storage   # relative, survives the app.new -> app rename
  ${PHP} artisan filament:assets
  # CloudPanel's nginx serves *.js straight from disk, so Livewire's route-served
  # script 404s (admin forms do nothing). Publish it to public/vendor/livewire.
  ${PHP} artisan vendor:publish --tag=livewire:assets --force >/dev/null
  ${PHP} artisan optimize:clear >/dev/null
  ${PHP} artisan optimize
  ${PHP} artisan up"

echo "==> Smoke test (on the server, via local nginx)"
remote "for p in /up /api/products /admin/login; do
  printf '%-16s %s\n' \"\$p\" \"\$(curl -sk -o /dev/null -w '%{http_code}' --resolve ${DOMAIN}:443:127.0.0.1 https://${DOMAIN}\$p)\"
done"
echo "Deployed ${SHA}. Roll back with: backend/deploy/release.sh rollback"
