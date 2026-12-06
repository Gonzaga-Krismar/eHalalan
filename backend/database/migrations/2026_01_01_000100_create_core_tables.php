<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table) {
            $table->string('key', 100)->primary();
            $table->json('value')->nullable();
            $table->timestamp('updated_at')->nullable();
        });

        Schema::create('colleges', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code', 20)->unique();
            $table->string('name');
            $table->string('polling_place')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreign('college')->references('code')->on('colleges')->cascadeOnUpdate()->nullOnDelete();
        });

        Schema::create('elections', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->string('scope', 20)->default('university'); // university|college
            $table->string('college', 20)->nullable();
            $table->dateTime('start_at');   // voting opens
            $table->dateTime('end_at');     // voting closes
            $table->dateTime('onsite_end_at')->nullable();
            $table->string('status', 20)->default('draft')->index(); // draft|open|paused|closed|certified|archived
            $table->boolean('online_enabled')->default(true);
            $table->boolean('onsite_enabled')->default(true);
            $table->boolean('electronic_ballot_enabled')->default(true);
            $table->boolean('is_mock')->default(false);
            $table->dateTime('voter_list_frozen_at')->nullable();
            $table->dateTime('certified_at')->nullable();
            $table->uuid('certified_by')->nullable();
            $table->dateTime('results_published_at')->nullable();
            $table->dateTime('archived_at')->nullable();
            $table->timestamps();

            $table->foreign('college')->references('code')->on('colleges')->cascadeOnUpdate();
            $table->foreign('certified_by')->references('id')->on('users');
        });

        Schema::create('election_phases', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('phase', 40);
            $table->dateTime('starts_at');
            $table->dateTime('ends_at')->nullable();
            $table->string('rule_ref', 40)->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
            $table->unique(['election_id', 'phase']);
        });

        Schema::create('positions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->unsignedTinyInteger('seats')->default(1);
            $table->unsignedTinyInteger('max_votes')->nullable(); // defaults to seats
            $table->string('college', 20)->nullable(); // null = university-wide
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->foreign('college')->references('code')->on('colleges')->cascadeOnUpdate();
            $table->index(['election_id', 'college', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('positions');
        Schema::dropIfExists('election_phases');
        Schema::dropIfExists('elections');
        Schema::table('users', fn (Blueprint $t) => $t->dropForeign(['college']));
        Schema::dropIfExists('colleges');
        Schema::dropIfExists('settings');
    }
};
