<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('election_polling_controls', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('college', 20);
            $table->boolean('onsite_enabled')->default(true);
            $table->dateTime('onsite_ends_at')->nullable();
            $table->dateTime('closed_at')->nullable();
            $table->text('reason')->nullable();
            $table->foreignUuid('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->foreign('college')->references('code')->on('colleges')->cascadeOnUpdate();
            $table->unique(['election_id', 'college']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('election_polling_controls');
    }
};
