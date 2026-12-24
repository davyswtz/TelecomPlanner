<?php

namespace App\Services\MapaRede;

/**
 * Mapa de rede simulado: CTOs fictícias em grade ao redor do centro do mapa.
 * Para um GIS real, mantenha as mesmas assinaturas.
 */
class MapaRedeService
{
    private const LAT = -23.5505;

    private const LNG = -46.6333;

    public function listarCaixas(): array
    {
        $caixas = array_map(fn (int $i) => $this->caixa($i), range(1, 60));

        return ['caixas' => $caixas, 'total_ids' => count($caixas), 'total_com_coordenadas' => count($caixas)];
    }

    public function buscarCaixaPorId(int $id): ?array
    {
        return $id >= 1 && $id <= 60 ? $this->caixa($id) : null;
    }

    public function buscarCaixaPorTermo(string $termo): ?array
    {
        preg_match('/(\d+)\D*$/', $termo, $m);

        return $this->buscarCaixaPorId((int) ($m[1] ?? 0));
    }

    public function obterMapaItens(array $ids): array
    {
        return array_values(array_filter(array_map(fn ($id) => $this->buscarCaixaPorId((int) $id), $ids)));
    }

    private function caixa(int $i): array
    {
        return [
            'id' => $i,
            'sigla' => sprintf('CTO-CT-%03d', $i),
            'item' => 'caixa',
            'status' => $i % 9 === 0 ? 'Manutenção' : 'Ativa',
            'latitude' => round(self::LAT + (($i % 8) - 4) * 0.006 + ($i % 3) * 0.0011, 6),
            'longitude' => round(self::LNG + (intdiv($i, 8) - 4) * 0.007 + ($i % 5) * 0.0009, 6),
            'id_pasta' => null,
            'poste' => ['id' => null, 'item' => null],
            'endereco' => null,
        ];
    }
}
