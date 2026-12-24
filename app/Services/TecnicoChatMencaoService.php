<?php

namespace App\Services;

use App\Models\OpTask;
use App\Models\Tecnico;
use Illuminate\Support\Facades\Schema;

/** Menções: chat do ERP, com fallback para Google Chat e Telegram. */
class TecnicoChatMencaoService
{
    /** @var array<string, string> google chat ids por chave de nome/username */
    private array $idsPorChave = [];

    /** @var array<string, int> erp user ids por chave de nome/username */
    private array $erpIdsPorChave = [];

    /** @var array<string, string> nome de menção ERP por google_chat_id */
    private array $nomePorGoogleId = [];

    /** @var array<string, int> erp_user_id por google_chat_id */
    private array $erpPorGoogleId = [];

    /** @var array<int, string> nome de menção ERP por erp_user_id */
    private array $nomePorErpId = [];

    /** @var array<int, string> google_chat_id por erp_user_id */
    private array $googlePorErpId = [];

    /** @var array<string, array{id: int, username: ?string, nome: string}> telegram por chave */
    private array $telegramPorChave = [];

    /** @var array<string, array{id: int, username: ?string, nome: string}> telegram por @erp_mention_name */
    private array $telegramPorMencaoErp = [];

    /** @var array<string, array{id: int, username: ?string, nome: string}> telegram por google_chat_id */
    private array $telegramPorGoogleId = [];

    /** @var array<string, string> apelido → nome canônico (normalizados) */
    private array $aliases = [];

    public function __construct(
        private TecnicoNomeResolver $nomes,
    ) {
        foreach ((array) config('planner.tecnico_aliases', []) as $alias => $canonico) {
            $this->aliases[$this->chave((string) $alias)] = $this->chave((string) $canonico);
        }

        $this->carregarIndice();
    }

    public function formatarResponsavel(?string $valor): string
    {
        $valor = trim((string) $valor);
        if ($valor === '' || $valor === '—') {
            return '—';
        }

        $partes = OpTask::parseResponsaveis($valor);
        if ($partes === []) {
            return '—';
        }

        return implode(', ', array_map(fn (string $parte) => $this->mencionar($parte), $partes));
    }

    /** Usa o mapeamento do ERP quando existir. */
    public function mencionar(string $nomeOuUsername): string
    {
        $nomeOuUsername = trim($nomeOuUsername);
        if ($nomeOuUsername === '' || $nomeOuUsername === '—') {
            return '—';
        }

        if ($this->resolverErpUserId($nomeOuUsername) !== null) {
            return $this->mencionarErp($nomeOuUsername);
        }

        $googleId = $this->resolverGoogleChatId($nomeOuUsername);
        if ($googleId !== null) {
            return "<users/{$googleId}>";
        }

        return $this->nomeExibicao($nomeOuUsername);
    }

    /** Menção no formato ERP Chat: @Nome Completo */
    public function mencionarErp(string $nomeOuUsername): string
    {
        $nomeOuUsername = trim($nomeOuUsername);
        if ($nomeOuUsername === '' || $nomeOuUsername === '—') {
            return '—';
        }

        $erpId = $this->resolverErpUserId($nomeOuUsername);
        if ($erpId !== null) {
            $nome = $this->nomePorErpId[$erpId] ?? $this->nomeExibicao($nomeOuUsername);

            return '@' . $nome;
        }

        return $this->nomeExibicao($nomeOuUsername);
    }

    public function formatarResponsavelErp(?string $valor): string
    {
        return $this->formatarResponsavel($valor);
    }

    /** Normaliza menções para @Nome. */
    public function adaptarTextoParaErp(string $texto): string
    {
        return (string) preg_replace_callback(
            '/<users\/([^>]+)>/',
            function (array $m): string {
                $googleId = $m[1];
                $erpId = $this->erpPorGoogleId[$googleId] ?? null;
                if ($erpId !== null) {
                    $nome = $this->nomePorErpId[$erpId] ?? null;
                    if ($nome) {
                        return '@' . $nome;
                    }
                }

                $nomeGoogle = $this->nomePorGoogleId[$googleId] ?? null;

                return $nomeGoogle !== null ? $nomeGoogle : $m[0];
            },
            $texto
        );
    }

    /** Converte menções para Telegram (@username ou tg://user). */
    public function adaptarTextoParaTelegram(string $texto): string
    {
        $texto = (string) preg_replace_callback(
            '/<users\/([^>]+)>/',
            function (array $m): string {
                $info = $this->telegramPorGoogleId[$m[1]] ?? null;
                if ($info !== null) {
                    return $this->formatarMencaoTelegram($info);
                }

                $nome = $this->nomePorGoogleId[$m[1]] ?? null;

                return $nome !== null ? $nome : $m[0];
            },
            $texto
        );

        // Troca @NomeErp → menção Telegram (mais longos primeiro).
        $pares = [];
        foreach ($this->telegramPorMencaoErp as $mencao => $info) {
            $pares['@' . $mencao] = $this->formatarMencaoTelegram($info);
        }
        uksort($pares, fn (string $a, string $b): int => mb_strlen($b) <=> mb_strlen($a));
        foreach ($pares as $de => $para) {
            $texto = str_replace($de, $para, $texto);
        }

        return $texto;
    }

    /**
     * @param  array{id: int, username: ?string, nome: string}  $info
     */
    public function formatarMencaoTelegram(array $info): string
    {
        $username = trim((string) ($info['username'] ?? ''));
        if ($username !== '') {
            return '@' . ltrim($username, '@');
        }

        $id = (int) ($info['id'] ?? 0);
        $nome = trim((string) ($info['nome'] ?? ''));
        if ($id <= 0) {
            return $nome !== '' ? $nome : '—';
        }
        if ($nome === '') {
            $nome = (string) $id;
        }

        // Placeholder protegido depois por CoordenadasChatFormatter (antes do htmlspecialchars).
        return '§§TGUSER' . $id . '|' . str_replace(['§', '|'], '', $nome) . '§§';
    }

    /** Monta HTML final da menção por ID (usado no formatter). */
    public static function htmlMencaoPorId(int $userId, string $nome): string
    {
        $rotulo = htmlspecialchars($nome !== '' ? $nome : (string) $userId, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return '<a href="tg://user?id=' . $userId . '">' . $rotulo . '</a>';
    }

    /** Converte @Nome para <users/ID> do Google Chat. */
    public function adaptarTextoParaGoogle(string $texto): string
    {
        $pares = [];
        foreach ($this->nomePorErpId as $erpId => $nome) {
            $googleId = $this->googlePorErpId[$erpId] ?? null;
            if ($googleId === null || $nome === '') {
                continue;
            }
            $pares['@' . $nome] = '<users/' . $googleId . '>';
        }

        uksort($pares, fn (string $a, string $b): int => mb_strlen($b) <=> mb_strlen($a));

        foreach ($pares as $de => $para) {
            $texto = str_replace($de, $para, $texto);
        }

        return $texto;
    }

    /** @return list<int> */
    public function extrairErpUserIdsDoTexto(string $texto): array
    {
        $ids = [];

        if (preg_match_all('/<users\/([^>]+)>/', $texto, $matches)) {
            foreach ($matches[1] as $googleId) {
                $erpId = $this->erpPorGoogleId[$googleId] ?? null;
                if ($erpId !== null) {
                    $ids[] = $erpId;
                }
            }
        }

        foreach ($this->nomePorErpId as $erpId => $nome) {
            if ($nome !== '' && str_contains($texto, '@' . $nome)) {
                $ids[] = $erpId;
            }
        }

        return array_values(array_unique($ids));
    }

    public function resolverGoogleChatId(string $nomeOuUsername): ?string
    {
        $chave = $this->chave($nomeOuUsername);
        if ($chave === '') {
            return null;
        }

        $chave = $this->aliases[$chave] ?? $chave;
        if (isset($this->idsPorChave[$chave])) {
            return $this->idsPorChave[$chave];
        }

        $resolvido = $this->nomes->resolver($nomeOuUsername);
        if ($resolvido !== null) {
            $chaveCanonica = $this->chave($resolvido['nome']);

            return $this->idsPorChave[$chaveCanonica] ?? null;
        }

        return null;
    }

    public function resolverErpUserId(string $nomeOuUsername): ?int
    {
        $chave = $this->chave($nomeOuUsername);
        if ($chave === '') {
            return null;
        }

        $chave = $this->aliases[$chave] ?? $chave;
        if (isset($this->erpIdsPorChave[$chave])) {
            return $this->erpIdsPorChave[$chave];
        }

        $resolvido = $this->nomes->resolver($nomeOuUsername);
        if ($resolvido !== null) {
            $chaveCanonica = $this->chave($resolvido['nome']);

            return $this->erpIdsPorChave[$chaveCanonica] ?? null;
        }

        return null;
    }

    private function nomeExibicao(string $nomeOuUsername): string
    {
        try {
            return $this->nomes->resolverOuOriginal($nomeOuUsername)['tecnico'];
        } catch (\Throwable) {
            return $nomeOuUsername;
        }
    }

    private function carregarIndice(): void
    {
        if (! Schema::hasTable('tecnicos')) {
            return;
        }

        $temGoogle = Schema::hasColumn('tecnicos', 'google_chat_id');
        $temErp = Schema::hasColumn('tecnicos', 'erp_user_id');
        $temTelegramId = Schema::hasColumn('tecnicos', 'telegram_user_id');
        $temTelegramUser = Schema::hasColumn('tecnicos', 'telegram_username');

        if (! $temGoogle && ! $temErp && ! $temTelegramId) {
            return;
        }

        $cols = ['nome', 'username'];
        if ($temGoogle) {
            $cols[] = 'google_chat_id';
        }
        if ($temErp) {
            $cols[] = 'erp_user_id';
        }
        $temMentionName = Schema::hasColumn('tecnicos', 'erp_mention_name');
        if ($temMentionName) {
            $cols[] = 'erp_mention_name';
        }
        if ($temTelegramId) {
            $cols[] = 'telegram_user_id';
        }
        if ($temTelegramUser) {
            $cols[] = 'telegram_username';
        }

        foreach (Tecnico::query()->get($cols) as $tecnico) {
            $nome = trim((string) ($tecnico->nome ?? ''));
            $mentionName = $temMentionName
                ? trim((string) ($tecnico->erp_mention_name ?? ''))
                : '';
            if ($mentionName === '') {
                $mentionName = $nome;
            }
            $googleId = $temGoogle ? trim((string) ($tecnico->google_chat_id ?? '')) : '';
            $erpId = $temErp ? (int) ($tecnico->erp_user_id ?? 0) : 0;
            $telegramId = $temTelegramId ? (int) ($tecnico->telegram_user_id ?? 0) : 0;
            $telegramUsername = $temTelegramUser
                ? ltrim(trim((string) ($tecnico->telegram_username ?? '')), '@')
                : '';

            if ($googleId !== '') {
                $this->nomePorGoogleId[$googleId] = $mentionName !== '' ? $mentionName : ($nome !== '' ? $nome : $googleId);
            }

            if ($erpId > 0) {
                $this->nomePorErpId[$erpId] = $mentionName !== '' ? $mentionName : (string) $erpId;
                if ($googleId !== '') {
                    $this->erpPorGoogleId[$googleId] = $erpId;
                    $this->googlePorErpId[$erpId] = $googleId;
                }
            }

            $telegramInfo = null;
            if ($telegramId > 0 || $telegramUsername !== '') {
                $telegramInfo = [
                    'id' => $telegramId,
                    'username' => $telegramUsername !== '' ? $telegramUsername : null,
                    'nome' => $mentionName !== '' ? $mentionName : ($nome !== '' ? $nome : (string) $telegramId),
                ];
            }

            foreach ([$tecnico->nome, $tecnico->username, $mentionName] as $alias) {
                $chave = $this->chave((string) $alias);
                if ($chave === '') {
                    continue;
                }
                if ($googleId !== '') {
                    $this->idsPorChave[$chave] = $googleId;
                }
                if ($erpId > 0) {
                    $this->erpIdsPorChave[$chave] = $erpId;
                }
                if ($telegramInfo !== null) {
                    $this->telegramPorChave[$chave] = $telegramInfo;
                }
            }

            if ($telegramInfo !== null) {
                if ($mentionName !== '') {
                    $this->telegramPorMencaoErp[$mentionName] = $telegramInfo;
                }
                if ($nome !== '' && $nome !== $mentionName) {
                    $this->telegramPorMencaoErp[$nome] = $telegramInfo;
                }
                if ($googleId !== '') {
                    $this->telegramPorGoogleId[$googleId] = $telegramInfo;
                }
            }
        }

        foreach ($this->aliases as $alias => $canonico) {
            $chaveAlias = $this->chave($alias);
            $chaveCanonico = $this->chave($canonico);
            if ($chaveAlias === '') {
                continue;
            }
            if (isset($this->idsPorChave[$chaveCanonico])) {
                $this->idsPorChave[$chaveAlias] = $this->idsPorChave[$chaveCanonico];
            }
            if (isset($this->erpIdsPorChave[$chaveCanonico])) {
                $this->erpIdsPorChave[$chaveAlias] = $this->erpIdsPorChave[$chaveCanonico];
            }
            if (isset($this->telegramPorChave[$chaveCanonico])) {
                $this->telegramPorChave[$chaveAlias] = $this->telegramPorChave[$chaveCanonico];
            }
        }
    }

    private function chave(string $valor): string
    {
        $valor = mb_strtolower(trim($valor));
        $valor = preg_replace('/\s+/u', ' ', $valor) ?? $valor;

        return $valor;
    }
}
