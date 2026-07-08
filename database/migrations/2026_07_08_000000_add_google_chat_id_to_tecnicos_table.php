<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('tecnicos')) {
            return;
        }

        if (! Schema::hasColumn('tecnicos', 'google_chat_id')) {
            Schema::table('tecnicos', function (Blueprint $table) {
                $table->string('google_chat_id', 32)->nullable()->after('regiao');
                $table->index('google_chat_id');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('tecnicos') || ! Schema::hasColumn('tecnicos', 'google_chat_id')) {
            return;
        }

        Schema::table('tecnicos', function (Blueprint $table) {
            $table->dropIndex(['google_chat_id']);
            $table->dropColumn('google_chat_id');
        });
    }
};
