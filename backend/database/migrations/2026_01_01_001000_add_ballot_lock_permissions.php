<?php

use App\Domain\Shared\Enums\StaffRole;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        $manage = Permission::findOrCreate('voting.manage', 'web');
        $approve = Permission::findOrCreate('voting.approve', 'web');

        foreach ([StaffRole::ChiefCommissioner, StaffRole::CanvassingHead, StaffRole::ElecomOfficer] as $staffRole) {
            $role = Role::query()->where('name', $staffRole->value)->where('guard_name', 'web')->first();
            $role?->givePermissionTo($manage);
        }

        foreach ([StaffRole::ChiefCommissioner, StaffRole::CanvassingHead] as $staffRole) {
            $role = Role::query()->where('name', $staffRole->value)->where('guard_name', 'web')->first();
            $role?->givePermissionTo($approve);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        foreach (['voting.manage', 'voting.approve'] as $name) {
            Permission::query()->where('name', $name)->where('guard_name', 'web')->first()?->delete();
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
