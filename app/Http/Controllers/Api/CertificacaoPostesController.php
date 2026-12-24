<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OpTask;
use App\Services\CertificacaoPostesService;
use App\Services\OpTaskService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CertificacaoPostesController extends Controller
{
    public function __construct(
        private CertificacaoPostesService $certificacaoService,
        private OpTaskService $opTaskService,
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $resultado = $this->certificacaoService->getCertificacoes(
            (int) $request->query('limit', 10),
            (int) $request->query('offset', 0),
            $request->query('status'),
            $request->query('regiao'),
            $request->query('tecnico'),
            $request->query('busca', $request->query('taskCode')),
            $request->query('dataInicio'),
            $request->query('dataFim'),
            $request->query('busca'),
        );

        return response()->json([
            'message' => 'Certificações listadas com sucesso',
            'certificacaoPostes' => $resultado,
        ]);
    }

    public function show(OpTask $certificacao_postes): JsonResponse
    {
        if (! $certificacao_postes->isCertificacaoPostesPai()) {
            return response()->json(['message' => 'Certificação não encontrada'], 404);
        }

        return response()->json([
            'message' => 'Certificação encontrada com sucesso',
            'certificacaoPostes' => $this->certificacaoService->normalizarParaExibicao($certificacao_postes),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'titulo' => ['required', 'string', 'max:255'],
            'regiao' => ['required', 'string', 'max:120'],
            'responsavel' => ['nullable', 'string', 'max:255'],
            'prazo' => ['nullable', 'date'],
            'prioridade' => ['nullable', 'string', 'in:Baixa,Média,Alta'],
            'descricao' => ['nullable', 'string'],
            'numero_os' => ['nullable', 'string', 'max:180'],
        ], [
            'titulo.required' => 'Informe o título ou notificação.',
            'regiao.required' => 'Selecione a região.',
        ]);

        $certificacao = $this->certificacaoService->createCertificacao($request->all());

        return response()->json([
            'message' => 'Certificação criada com sucesso',
            'certificacaoPostes' => $this->certificacaoService->normalizarParaExibicao($certificacao),
        ], 201);
    }

    public function update(Request $request, OpTask $certificacao_postes): JsonResponse
    {
        if (! $certificacao_postes->isCertificacaoPostesPai()) {
            return response()->json(['message' => 'Certificação não encontrada'], 404);
        }

        $resultado = $this->certificacaoService->updateCertificacao($certificacao_postes, $request->all());

        return response()->json([
            'message' => 'Certificação atualizada com sucesso',
            'certificacaoPostes' => $this->certificacaoService->normalizarParaExibicao($resultado),
        ]);
    }

    public function destroy(OpTask $certificacao_postes): JsonResponse
    {
        if (! $certificacao_postes->isCertificacaoPostesPai()) {
            return response()->json(['message' => 'Certificação não encontrada'], 404);
        }

        $this->certificacaoService->deleteCertificacao($certificacao_postes);

        return response()->json(['message' => 'Certificação excluída com sucesso']);
    }

    public function listarOS(int $id): JsonResponse
    {
        $pai = OpTask::find($id);

        if (! $pai?->isCertificacaoPostesPai()) {
            return response()->json(['message' => 'Certificação não encontrada'], 404);
        }

        $os = $this->opTaskService->listarOsVinculadas($id);

        return response()->json(['os' => $os]);
    }
}
