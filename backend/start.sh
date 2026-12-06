#!/usr/bin/env bash
set -euo pipefail

cd /var/www/html

if [ -z "${APP_KEY:-}" ]; then
    echo "ERROR: APP_KEY is not set. Add APP_KEY in Render Environment Variables and redeploy." >&2
    exit 1
fi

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
    else
        php artisan db:seed --class=RolesSeeder --force
    fi
fi

# Ensure the seeded mock election is moved to open voting (also recovers partial first-boot state).
if [ "${DEMO_SEED:-true}" = "true" ]; then
    NEEDS_STAGE="$(php -r "require 'vendor/autoload.php'; \$app = require 'bootstrap/app.php'; \$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); \$e = App\Models\Election::current(); echo (\$e && \$e->is_mock && \$e->status === App\Domain\Shared\Enums\ElectionStatus::Draft && now()->lt(\$e->start_at)) ? '1' : '0';")"
    if [ "${NEEDS_STAGE}" = "1" ]; then
        php artisan ehalalan:demo-stage voting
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
