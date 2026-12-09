<?php

use App\Domain\Shared\Enums\StaffRole;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('election_readiness_checks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('key', 40);
            $table->boolean('passed')->default(false);
            $table->text('detail')->nullable();
            $table->dateTime('checked_at')->nullable();
            $table->foreignUuid('checked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['election_id', 'key']);
        });

        $certify = Permission::findOrCreate('tally.certify', 'web');
        $role = Role::query()->where('name', StaffRole::CanvassingHead->value)->where('guard_name', 'web')->first();
        $role?->givePermissionTo($certify);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $role = Role::query()->where('name', StaffRole::CanvassingHead->value)->where('guard_name', 'web')->first();
        $role?->revokePermissionTo('tally.certify');
        Schema::dropIfExists('election_readiness_checks');
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
