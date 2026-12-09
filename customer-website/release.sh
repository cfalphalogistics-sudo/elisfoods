#!/usr/bin/env bash
# Build the shop locally and release it to the VPS (static files, no server process).
#   ./release.sh            build + upload into site.new, then swap
#   ./release.sh rollback   swap site.old back in
# CloudPanel web root htdocs/elisfoodsgh.com -> site (symlink); releases swap site.new/site/site.old
set -euo pipefail

SSH_ALIAS="${SSH_ALIAS:-smartwayspos}"
SITE_USER="${SITE_USER:-elisfoodsgh}"
DOMAIN="${DOMAIN:-elisfoodsgh.com}"
# htdocs/<domain> is a symlink to site/, so swapping site dirs switches the live shop.
BASE="/home/${SITE_USER}/htdocs"
remote() { ssh -o BatchMode=yes -o ServerAliveInterval=10 -o ServerAliveCountMax=3 "$SSH_ALIAS" "$@"; }
as_site() { remote "sudo -u ${SITE_USER} -H bash -c $(printf '%q' "set -euo pipefail; cd ${BASE}; $1")"; }

if [ "${1:-}" = "rollback" ]; then
  as_site "test -d site.old && mv site site.failed.\$(date +%Y%m%d%H%M%S) && mv site.old site"
  echo "Rolled back."; exit 0
fi

cd "$(dirname "$0")"
npm run build:vps
grep -rqs "api.elisfoodsgh.com" dist/_next/static || { echo "Build does not point at api.elisfoodsgh.com, aborting." >&2; exit 1; }

as_site "rm -rf site.new && mkdir -p site.new backups && if [ -d site ]; then tar -czf backups/site-\$(date +%Y%m%d-%H%M%S).tgz site; fi"
COPYFILE_DISABLE=1 tar --no-xattrs -C dist -cz . | remote "sudo -u ${SITE_USER} tar -xz -C ${BASE}/site.new"
as_site "test -f site.new/index.html && rm -rf site.old && { [ -d site ] && mv site site.old || true; } && mv site.new site"

remote "for p in / /menu /track; do printf '%-8s %s\n' \"\$p\" \"\$(curl -sk -o /dev/null -w '%{http_code}' --resolve ${DOMAIN}:443:127.0.0.1 https://${DOMAIN}\$p)\"; done"
echo "Shop released. Roll back with: customer-website/release.sh rollback"
