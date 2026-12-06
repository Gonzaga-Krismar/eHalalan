# Deployment (Hostinger VPS)

The local build runs on XAMPP. Production follows the proposal: an off-campus VPS (NFR-14), HTTPS, Resend for email. PostgreSQL/Supabase is optional; migrations are portable.

## Server

- Ubuntu 22.04+ VPS, 2 vCPU / 4 GB RAM is enough for 15,000 voters (NFR-31).
- PHP 8.2+ (8.3+ to upgrade to Laravel 13) with `pdo_mysql` or `pdo_pgsql`, `mbstring`, `openssl`, `fileinfo`, `zip`, `intl`, `bcmath`, `curl`, `dom`, `gd`.
- Nginx + PHP-FPM, MySQL 8 / MariaDB 10.6+ (or PostgreSQL 15+), Node 20+ for the build, Supervisor.
- TLS with Let's Encrypt. Redirect all HTTP to HTTPS (NFR-08). The app sends HSTS when served over HTTPS.

## Steps

```bash
git clone <repo> /var/www/ehalalan && cd /var/www/ehalalan/backend
composer install --no-dev --optimize-autoloader
npm ci && npm run build
cp .env.example .env && php artisan key:generate
# .env: APP_ENV=production, APP_DEBUG=false, APP_URL=https://..., DB_*, SESSION_SECURE_COOKIE=true,
#       MAIL_MAILER=resend, RESEND_KEY=..., MAIL_FROM_ADDRESS=elecom@<verified-domain>,
#       EHALALAN_DEV_SHOW_CODES=false, DB_DUMP_BINARY_PATH=/usr/bin, BACKUP_NOTIFY_EMAIL=...
php artisan migrate --force
php artisan db:seed --class=RolesSeeder --force
php artisan storage:link
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

Create the first system administrator with `php artisan tinker` (`User::create([...])->syncRoles(['system_admin'])`), then add other staff in **System › Users and roles**. Do **not** run the demo seeders in production.

## Processes

- Queue worker (Supervisor): `php artisan queue:work --tries=3 --max-time=3600`
- Scheduler (cron): `* * * * * cd /var/www/ehalalan/backend && php artisan schedule:run >> /dev/null 2>&1`

## Moving to PostgreSQL / Supabase

Set `DB_CONNECTION=pgsql` and run the migrations. The audit-log triggers are MySQL-only; on PostgreSQL add an equivalent rule:
```sql
CREATE RULE audit_logs_no_update AS ON UPDATE TO audit_logs DO INSTEAD NOTHING;
CREATE RULE audit_logs_no_delete AS ON DELETE TO audit_logs DO INSTEAD NOTHING;
```
For S3-compatible storage (Supabase Storage), add an `s3` disk in `.env` and point the `local` (private) disk usage at it.

## Before election day

- Run `php artisan test` on staging and a load test at 45 req/s (NFR-02).
- Rehearse with a mock election (`is_mock`), then archive it.
- Pair every kiosk, check "Connected", and test an on-site code end to end.
- Confirm backups run every 15 minutes while voting is open and that a restore works (BACKUP_AND_RECOVERY.md).
