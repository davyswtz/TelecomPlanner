<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\MapaRede\MapaRedeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class MapaRedeController extends Controller
{
    public function __construct(private MapaRedeService $mapaRede)
    {
    }

    public function buscarCaixa(Request $request): JsonResponse
    {
        $request->validate([
            'termo' => ['nullable', 'string', 'max:120'],
            'caixa' => ['nullable', 'string', 'max:120'],
            'sigla' => ['nullable', 'string', 'max:120'],
            'id_mapa' => ['nullable', 'integer', 'min:1'],
        ]);

        if ($request->filled('id_mapa')) {
            try {
                $caixa = $this->mapaRede->buscarCaixaPorId((int) $request->input('id_mapa'));

                if ($caixa === null) {
                    return response()->json([
                        'message' => 'Caixa não encontrada no MapaRede.',
                        'caixa' => null,
                    ], 404);
                }

                return response()->json([
                    'message' => 'Caixa localizada no MapaRede.',
                    'caixa' => $caixa,
                ]);
            } catch (RuntimeException $e) {
                return response()->json(['message' => $e->getMessage()], 502);
            }
        }

        $termo = trim((string) ($request->input('termo')
            ?: $request->input('caixa')
            ?: $request->input('sigla')
            ?: ''));

        if ($termo === '') {
            return response()->json([
                'message' => 'Informe o termo, caixa ou sigla para buscar no MapaRede.',
            ], 422);
        }

        try {
            $caixa = $this->mapaRede->buscarCaixaPorTermo($termo);

            if ($caixa === null) {
                return response()->json([
                    'message' => "Caixa \"{$termo}\" não encontrada no MapaRede.",
                    'caixa' => null,
                ], 404);
            }

            return response()->json([
                'message' => 'Caixa localizada no MapaRede.',
                'caixa' => $caixa,
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }

    public function listarCaixas(): JsonResponse
    {
        try {
            $resultado = $this->mapaRede->listarCaixas();

            return response()->json([
                'message' => 'Caixas de Cidade Centro carregadas.',
                'caixas' => $resultado['caixas'],
                'total_ids' => $resultado['total_ids'],
                'total_com_coordenadas' => $resultado['total_com_coordenadas'],
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }

    public function mapaItens(Request $request): JsonResponse
    {
        $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'min:1'],
        ]);

        try {
            $registros = $this->mapaRede->obterMapaItens($request->input('ids'));

            return response()->json([
                'message' => 'Dados de mapa obtidos com sucesso.',
                'registros' => $registros,
                'total' => count($registros),
            ]);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }
}
