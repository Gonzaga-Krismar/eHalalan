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
        $permission = Permission::findOrCreate('voting.view', 'web');

        foreach ([StaffRole::ChiefCommissioner, StaffRole::CanvassingHead, StaffRole::ElecomOfficer, StaffRole::CollegeRep] as $staffRole) {
            $role = Role::query()->where('name', $staffRole->value)->where('guard_name', 'web')->first();
            $role?->givePermissionTo($permission);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Permission::query()->where('name', 'voting.view')->where('guard_name', 'web')->first()?->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
