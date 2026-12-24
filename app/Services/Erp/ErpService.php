<?php

namespace App\Services\Erp;

use Illuminate\Support\Facades\Log;

/**
 * ERP simulado: clientes, sinal óptico e chat com dados fictícios e determinísticos.
 * Para um ERP real, mantenha as mesmas assinaturas.
 */
class ErpService
{
    private const NOMES = [
        'Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Elisa Prado', 'Fábio Nunes',
        'Gabriela Reis', 'Hugo Martins', 'Isabela Freitas', 'João Pedro Alves', 'Karina Lopes', 'Lucas Ferreira',
    ];

    public function listarCaixasDaCidade(int $idCidade): array
    {
        $prefixo = $idCidade === 1 ? 'CT' : 'NT';

        return array_map(fn (int $i) => [
            'nome' => sprintf('CTO-%s-%03d', $prefixo, $i),
            'sigla' => sprintf('CTO-%s-%03d', $prefixo, $i),
            'id_caixa_optica' => $idCidade * 1000 + $i,
            'num_clientes' => 4 + $i % 5,
        ], range(1, 20));
    }

    public function resolverCaixaComClientes(int $idCidade, string $nomeCaixa): ?array
    {
        $busca = $this->compactar($nomeCaixa);

        foreach ($this->listarCaixasDaCidade($idCidade) as $caixa) {
            if ($busca !== '' && str_contains($this->compactar($caixa['nome']), $busca)) {
                return $caixa;
            }
        }

        return null;
    }

    public function listarClientesPorCaixa(int $idCidade, string $nomeCaixa, ?int $idCaixaOptica = null): array
    {
        $caixa = $this->resolverCaixaComClientes($idCidade, $nomeCaixa);

        if ($caixa === null) {
            return [];
        }

        return array_map(function (int $porta) use ($caixa) {
            $id = $caixa['id_caixa_optica'] * 100 + $porta;
            $conectado = $id % 7 !== 0;

            return [
                'id_cliente_servico' => $id,
                'id_cliente' => $id + 5000,
                'codigo_cliente' => $id % 90000 + 10000,
                'nome' => self::NOMES[$id % count(self::NOMES)],
                'serial' => sprintf('DEMO%08X', $id),
                'conectado' => $conectado,
                'porta' => $porta,
                'status_servico' => $id % 11 === 0 ? 'Suspenso' : 'Habilitado',
                'lacre' => (string) (1000 + $id % 9000),
                'ultimo_uptime' => now()->subHours($id % 72)->format('d/m/Y H:i'),
                'ultimo_downtime' => $conectado ? null : now()->subHours($id % 5 + 1)->format('d/m/Y H:i'),
                'caixa' => $caixa['nome'],
                'id_caixa_optica' => $caixa['id_caixa_optica'],
            ];
        }, range(1, $caixa['num_clientes']));
    }

    public function enriquecerComStatusConexao(array $clientes): array
    {
        return $clientes;
    }

    public function buscarSinalAtualCliente(int $idClienteServico, ?string $serial = null, bool $forcarRefresh = false): array
    {
        // 1 a cada 7 aparece sem sinal (mesma regra do "conectado").
        return [
            'rx' => $idClienteServico % 7 === 0 ? '0' : number_format(-18 - ($idClienteServico % 90) / 10, 2, '.', ''),
            'data_atualizacao' => now()->format('d/m/Y H:i'),
        ];
    }

    public function buscarSinalClientes(array $idsClienteServico): array
    {
        return $this->buscarSinaisCompletos($idsClienteServico);
    }

    public function buscarSinaisCompletos(array $idsClienteServico, array $seriaisPorId = []): array
    {
        return array_values(array_map(fn ($id) => [
            'id_cliente_servico' => (int) $id,
            'serial' => $seriaisPorId[(int) $id] ?? '',
            'sinal' => $this->buscarSinalAtualCliente((int) $id),
        ], $idsClienteServico));
    }

    public function buscarSinaisPorCidadeECaixa(int $idCidade, string $nomeCaixa, ?int $idCaixaOptica = null): array
    {
        return array_map(
            fn (array $c) => $c + ['sinal' => $this->buscarSinalAtualCliente($c['id_cliente_servico'])],
            $this->listarClientesPorCaixa($idCidade, $nomeCaixa, $idCaixaOptica)
        );
    }

    public function enviarMensagemChat(int $conversaId, string $mensagem): array
    {
        Log::info('Chat ERP (simulado)', ['conversa' => $conversaId, 'mensagem' => $mensagem]);

        return ['id_chat_mensagem' => random_int(1, 999999)];
    }

    public function enviarMensagemThread(int $conversaId, int $idMensagemRaiz, string $mensagem): array
    {
        $this->enviarMensagemChat($conversaId, $mensagem);

        return ['thread' => ['id_chat' => $idMensagemRaiz]];
    }

    public function uploadAnexoChat(int $destinoId, string $conteudo, string $nomeArquivo, ?string $mime = null): array
    {
        return ['id' => random_int(1, 999999)];
    }

    public function enviarMensagemImagem(int $conversaId, int $idAnexo, string $mensagem = ''): array
    {
        return $this->enviarMensagemChat($conversaId, $mensagem);
    }

    private function compactar(string $nome): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $nome) ?? '');
    }
}
