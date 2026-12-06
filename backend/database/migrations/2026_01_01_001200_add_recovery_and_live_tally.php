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
        Schema::table('elections', function (Blueprint $table) {
            $table->boolean('recovery_mode')->default(false);
            $table->json('recovery_previous_state')->nullable();
            $table->dateTime('recovery_started_at')->nullable();
            $table->foreignUuid('recovery_started_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('live_tally_status', 20)->default('off');
            $table->text('live_tally_mapping')->nullable();
            $table->text('live_tally_paused_reason')->nullable();
        });

        Schema::create('voting_approval_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('action', 30);
            $table->text('reason');
            $table->foreignUuid('requested_by')->constrained('users');
            $table->foreignUuid('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 20)->default('pending');
            $table->dateTime('requested_at');
            $table->dateTime('approved_at')->nullable();
            $table->timestamps();
            $table->index(['election_id', 'action', 'status']);
        });

        Schema::create('live_tally_snapshots', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->unique()->constrained()->cascadeOnDelete();
            $table->json('snapshot');
            $table->dateTime('refreshed_at');
            $table->timestamps();
        });

        $publish = Permission::findOrCreate('tally.publish', 'web');
        foreach ([StaffRole::ChiefCommissioner, StaffRole::CanvassingHead] as $staffRole) {
            Role::query()->where('name', $staffRole->value)->where('guard_name', 'web')->first()?->givePermissionTo($publish);
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Schema::dropIfExists('live_tally_snapshots');
        Schema::dropIfExists('voting_approval_requests');
        Schema::table('elections', function (Blueprint $table) {
            $table->dropForeign(['recovery_started_by']);
            $table->dropColumn([
                'recovery_mode',
                'recovery_previous_state',
                'recovery_started_at',
                'recovery_started_by',
                'live_tally_status',
                'live_tally_mapping',
                'live_tally_paused_reason',
            ]);
        });

        $publish = Permission::query()->where('name', 'tally.publish')->where('guard_name', 'web')->first();
        foreach ([StaffRole::ChiefCommissioner, StaffRole::CanvassingHead] as $staffRole) {
            Role::query()->where('name', $staffRole->value)->where('guard_name', 'web')->first()?->revokePermissionTo($publish);
        }
        $publish?->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
