<?php

namespace Database\Seeders;

use App\Domain\Shared\Enums\StaffRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach (StaffRole::cases() as $role) {
            foreach ($role->permissions() as $p) {
                Permission::findOrCreate($p, 'web');
            }
            Role::findOrCreate($role->value, 'web')->syncPermissions($role->permissions());
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
