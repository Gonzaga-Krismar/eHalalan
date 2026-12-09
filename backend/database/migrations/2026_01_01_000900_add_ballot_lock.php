<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('elections', function (Blueprint $table) {
            $table->dateTime('ballot_locked_at')->nullable();
            $table->foreignUuid('ballot_locked_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::create('ballot_unlock_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('reason');
            $table->dateTime('requested_at');
            $table->foreignUuid('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('approved_at')->nullable();
            $table->foreignUuid('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('cancelled_at')->nullable();
            $table->string('status', 20)->default('pending');
            $table->timestamps();
            $table->index(['election_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ballot_unlock_requests');
        Schema::table('elections', function (Blueprint $table) {
            $table->dropConstrainedForeignId('ballot_locked_by');
            $table->dropColumn('ballot_locked_at');
        });
    }
};
