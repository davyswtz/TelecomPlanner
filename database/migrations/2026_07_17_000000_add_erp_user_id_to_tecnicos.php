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

        if (! Schema::hasColumn('tecnicos', 'erp_user_id')) {
            Schema::table('tecnicos', function (Blueprint $table) {
                $table->unsignedBigInteger('erp_user_id')->nullable()->after('google_chat_id');
                $table->index('erp_user_id');
            });
        }

        if (! Schema::hasColumn('tecnicos', 'erp_mention_name')) {
            Schema::table('tecnicos', function (Blueprint $table) {
                $table->string('erp_mention_name', 180)->nullable()->after('erp_user_id');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('tecnicos') || ! Schema::hasColumn('tecnicos', 'erp_user_id')) {
            return;
        }

        Schema::table('tecnicos', function (Blueprint $table) {
            $table->dropIndex(['erp_user_id']);
            $table->dropColumn('erp_user_id');
        });
    }
};
