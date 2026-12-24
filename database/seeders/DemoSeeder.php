<?php

namespace Database\Seeders;

use App\Models\Tecnico;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/** Usuário demo/demo123 e técnicos fictícios. */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $salt = random_bytes(16);
        $user = User::updateOrCreate(['username' => 'demo'], [
            'pass_salt' => bin2hex($salt),
            'pass_hash' => bin2hex(hash_pbkdf2('sha256', 'demo123', $salt, 60000, 32, true)),
            'pass_iterations' => 60000,
            'cargo' => 'desenvolvedor',
        ]);

        foreach (['visualizar_aba_tarefas', 'visualizar_aba_usuarios', 'adicionar_webhook', 'corrigir_dados', 'visualizar_tela_mensagens'] as $permissao) {
            $user->permissoes()->firstOrCreate(['permissao' => $permissao]);
        }

        $tecnicos = [
            'Centro' => ['Rafael Costa', 'Juliana Alves', 'Marcos Vieira', 'Paula Ribeiro'],
            'Norte' => ['André Santos', 'Camila Duarte', 'Felipe Moraes'],
        ];

        foreach ($tecnicos as $regiao => $nomes) {
            foreach ($nomes as $nome) {
                // A agenda só lista técnicos com login.
                $username = Str::slug($nome, '.');
                User::firstOrCreate(['username' => $username], [
                    'pass_salt' => bin2hex($salt),
                    'pass_hash' => bin2hex(random_bytes(32)),
                    'pass_iterations' => 60000,
                    'cargo' => 'operador',
                ]);
                Tecnico::updateOrCreate(['nome' => $nome], ['regiao' => $regiao, 'username' => $username]);
            }
        }
    }
}
