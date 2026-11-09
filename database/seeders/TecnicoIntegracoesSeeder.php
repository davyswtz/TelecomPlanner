<?php

namespace Database\Seeders;

use App\Models\Tecnico;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;

/**
 * Vincula técnicos aos IDs de usuário no Google Chat, Nicon e Telegram.
 *
 * Os dados ficam em database/seeders/data/tecnicos.json (fora do Git).
 * Modelo: database/seeders/data/tecnicos.example.json
 *
 * Uso: php artisan db:seed --class=TecnicoIntegracoesSeeder
 */
class TecnicoIntegracoesSeeder extends Seeder
{
    private const CAMPOS = ['google_chat_id', 'nicon_user_id', 'nicon_mention_name', 'telegram_user_id'];

    public function run(): void
    {
        $arquivo = database_path('seeders/data/tecnicos.json');

        if (! is_file($arquivo)) {
            $this->command?->warn('Arquivo não encontrado: database/seeders/data/tecnicos.json (veja tecnicos.example.json).');

            return;
        }

        $tecnicos = json_decode((string) file_get_contents($arquivo), true);
        if (! is_array($tecnicos)) {
            $this->command?->error('tecnicos.json inválido.');

            return;
        }

        $campos = array_values(array_filter(self::CAMPOS, fn (string $c) => Schema::hasColumn('tecnicos', $c)));

        foreach ($tecnicos as $item) {
            $nome = trim((string) ($item['nome'] ?? ''));
            if ($nome === '') {
                continue;
            }

            $dados = array_intersect_key($item, array_flip($campos));

            $tecnico = Tecnico::query()
                ->whereRaw('LOWER(nome) = ?', [mb_strtolower($nome)])
                ->when(! empty($item['regiao']), fn ($q) => $q->where('regiao', $item['regiao']))
                ->first();

            if ($tecnico === null) {
                $tecnico = Tecnico::query()->create([
                    'nome' => $nome,
                    'regiao' => $item['regiao'] ?? null,
                ]);
            }

            if ($dados !== []) {
                Tecnico::query()->whereKey($tecnico->getKey())->update($dados);
            }
        }

        $this->command?->info(count($tecnicos).' técnico(s) processado(s).');
    }
}
