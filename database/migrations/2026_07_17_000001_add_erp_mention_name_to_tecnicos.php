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

        if (! Schema::hasColumn('tecnicos', 'erp_mention_name')) {
            Schema::table('tecnicos', function (Blueprint $table) {
                $table->string('erp_mention_name', 180)->nullable()->after('erp_user_id');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('tecnicos')) {
            return;
        }

        if (Schema::hasColumn('tecnicos', 'erp_mention_name')) {
            Schema::table('tecnicos', function (Blueprint $table) {
                $table->dropColumn('erp_mention_name');
            });
        }
    }
};
