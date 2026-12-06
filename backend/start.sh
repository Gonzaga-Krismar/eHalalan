#!/usr/bin/env bash
set -euo pipefail

cd /var/www/html

# Ensure writable Laravel directories exist on ephemeral filesystems.
mkdir -p storage/app/private storage/app/public \
    storage/framework/cache/data storage/framework/sessions \
    storage/framework/testing storage/framework/views storage/logs \
    bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

php artisan storage:link --force >/dev/null 2>&1 || true

# Apply schema migrations without wiping existing demo data on restart.
php artisan migrate --force

# Seed initial data only when the database is empty.
USER_COUNT="$(php -r "require 'vendor/autoload.php'; \$app = require 'bootstrap/app.php'; \$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo App\Models\User::count();")"
if [ "${USER_COUNT}" = "0" ]; then
    if [ "${DEMO_SEED:-true}" = "true" ]; then
        php artisan db:seed --force
        php artisan ehalalan:demo-stage voting
    else
        php artisan db:seed --class=RolesSeeder --force
    fi
fi

# Cache framework configuration using runtime environment variables.
php artisan config:cache
php artisan route:cache
php artisan view:cache

# Bind Apache to the port assigned by Render (defaults to 80 locally).
PORT="${PORT:-80}"
sed -ri "s/Listen [0-9]+/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/:[0-9]+>/:${PORT}>/" /etc/apache2/sites-available/000-default.conf

exec apache2-foreground
