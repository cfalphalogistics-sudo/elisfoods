# Deploying Eli's Food to the VPS (CloudPanel)

The server is shared production. Reach it only through the SSH alias `smartwayspos`, and
never put its address, login or key in this repo. Add only Eli's Food's own pieces: its two
CloudPanel sites, their site users, folders and vhosts. Don't change global
nginx/PHP/MySQL config, the firewall or SSH, and don't reboot.

| Site | CloudPanel type | Site user | Web root (CloudPanel default, symlinked) |
|---|---|---|---|
| `api.elisfoodsgh.com` | PHP 8.4, "Laravel 13" vhost | `elisfoods` | `htdocs/api.elisfoodsgh.com/public` → `app/public` |
| `elisfoodsgh.com` (www → apex) | Static HTML | `elisfoodsgh` | `htdocs/elisfoodsgh.com` → `site/` |

No systemd service is needed. CloudPanel's PHP-FPM pool runs the API, and the shop is plain files.
The web roots are symlinks, so each release swaps a folder and nobody has to edit the
CloudPanel vhosts. The shop is exported with trailing slashes (`/menu/index.html`), so
CloudPanel's stock static vhost serves every page.

## One-time setup

Done on 2026-12-09:

- [x] Both sites created with `clpctl`. Their site-user passwords were randomly generated and
  never recorded. Reset them in CloudPanel if you ever need SFTP.
- [x] MySQL database `elisfood` (user `elisfood`) created.
- [x] `htdocs/api.elisfoodsgh.com/shared/.env` created from `backend/deploy/.env.cloudpanel.example`,
  with a new `APP_KEY` and the DB password generated on the server (never printed).

Still to do:

- [ ] **You:** set `ADMIN_PASSWORD` (12+ chars) in `shared/.env`. Also set the mail settings
  if you want order emails.
- [ ] **You:** DNS A records for `elisfoodsgh.com`, `www.elisfoodsgh.com` and `api.elisfoodsgh.com` pointing at the VPS.
- [ ] Let's Encrypt certificates for both sites, once DNS resolves.
- [ ] First release of each site (below).

## Releasing (from this Mac)

```bash
backend/deploy/release.sh          # API: deploys the committed HEAD
customer-website/release.sh        # shop: builds with build:vps and uploads
```

Each run:

1. Backs up the current release (tar) and the database (`mysqldump`, gzipped) into `backups/`.
   It keeps the last 5 app and 10 DB backups.
2. Uploads into `app.new` / `site.new` and builds it there: composer and the admin theme for
   the API, then checks the DB connection.
3. Switches to maintenance mode, runs migrations, renames `app` to `app.old` and `app.new` to `app`,
   rebuilds the caches, then leaves maintenance mode.
4. Curls the key URLs through the server's own nginx.

To roll back, run `backend/deploy/release.sh rollback` or `customer-website/release.sh rollback`.
Database migrations are not reversed automatically. Restore the matching `backups/db-*.sql.gz` if needed.

On the first API release, the seeder loads the menu and creates `admin@elisfood.com` with
`ADMIN_PASSWORD`. Then log in at `/admin`, and re-enter the SMS API key in Store Settings,
because it's encrypted with the new `APP_KEY`.

Uploaded images live in `shared/storage/app/public`, outside the release folders, so they
survive releases. Include `shared/` in the server backups.

## After go-live

- Place a test order, track it on `/track`, and upload a product photo to check it appears on the shop.
- Change the demo coupons `ELI10` and `FREEDEL` if you don't want them live.
- Turn off the old Render service and Netlify site.
- If Cloudflare proxying (orange cloud) is turned on, add Cloudflare's IP ranges to
  `TRUSTED_PROXIES` in `shared/.env`. Otherwise the rate limits see Cloudflare's IPs
  instead of real visitors.
