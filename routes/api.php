<?php

use App\Http\Controllers\Api\AtendimentoController;
use App\Http\Controllers\Api\AgendaController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CertificacaoPostesController;
use App\Http\Controllers\Api\CorrecaoDadosController;
use App\Http\Controllers\Api\CorrecaoDeSinalController;
use App\Http\Controllers\Api\MapaRedeController;
use App\Http\Controllers\Api\ManutencaoCorretivaController;
use App\Http\Controllers\Api\MensagemTemplateController;
use App\Http\Controllers\Api\ErpController;
use App\Http\Controllers\Api\NotificacaoController;
use App\Http\Controllers\Api\OpTaskAnexoController;
use App\Http\Controllers\Api\OpTaskController;
use App\Http\Controllers\Api\OrdemServicoController;
use App\Http\Controllers\Api\OtimizacaoDeRedeController;
use App\Http\Controllers\Api\PlannerChangesController;
use App\Http\Controllers\Api\RompimentoController;
use App\Http\Controllers\Api\TecnicoController;
use App\Http\Controllers\Api\TrocaEtiquetaController;
use App\Http\Controllers\Api\TrocaPosteController;
use App\Http\Controllers\Api\UsuarioController;
use App\Http\Controllers\Api\WebhookConfigController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get("/user", function (Request $request) {
    return $request->user();
})->middleware("auth:sanctum");

Route::post("login", [AuthController::class, "login"])
    ->middleware("throttle:10,1");

Route::middleware(["auth:sanctum", "throttle:180,1"])->group(function () {
    Route::get('agenda', [AgendaController::class, 'index']);
    Route::get('agenda-ordens-disponiveis', [AgendaController::class, 'ordensDisponiveis']);
    Route::post('agenda', [AgendaController::class, 'store']);
    Route::put('agenda/{agendaOs}/mover', [AgendaController::class, 'mover'])->whereNumber('agendaOs');
    Route::put('agenda/{agendaOs}/duracao', [AgendaController::class, 'atualizarDuracao'])->whereNumber('agendaOs');
    Route::post('agenda-indisponibilidades', [AgendaController::class, 'registrarIndisponibilidade']);
    Route::delete('agenda-indisponibilidades/{indisponibilidade}', [AgendaController::class, 'removerIndisponibilidade'])
        ->whereNumber('indisponibilidade');
    Route::post("logout", [AuthController::class, "logout"]);
    Route::get("me", [AuthController::class, "me"]);
    Route::get("notificacoes", [NotificacaoController::class, "index"]);
    Route::post("notificacoes/ler-todas", [
        NotificacaoController::class,
        "marcarTodasLidas",
    ]);
    Route::post("notificacoes/{id}/ler", [
        NotificacaoController::class,
        "marcarLida",
    ])->whereNumber("id");
    Route::apiResource("op-tasks", OpTaskController::class);
    Route::put("op-tasks/{parentId}/os/sequencia", [OpTaskController::class, "reordenarOs"])->whereNumber("parentId");
    Route::get("op-tasks/{opTask}/historico", [OpTaskController::class, "historico"]);
    Route::get("op-tasks/{opTask}/anexos", [OpTaskAnexoController::class, "index"]);
    Route::post("op-tasks/{opTask}/anexos", [OpTaskAnexoController::class, "store"]);
    Route::delete("op-tasks/{opTask}/anexos/{anexo}", [OpTaskAnexoController::class, "destroy"])->whereNumber("anexo");
    Route::get("op-tasks/{opTask}/anexos/{anexo}/arquivo", [OpTaskAnexoController::class, "arquivo"])->whereNumber("anexo");
    Route::get("rompimentos/coordenada", [
        RompimentoController::class,
        "buscarEndereco",
    ]);
    Route::apiResource("rompimentos", RompimentoController::class);
    Route::get("rompimentos/{id}/os", [
        RompimentoController::class,
        "listarOS",
    ]);
    Route::apiResource("tecnicos", TecnicoController::class);
    Route::put("os/{id}", [OpTaskController::class, "update"]);
    Route::get("troca-poste/coordenada", [
        TrocaPosteController::class,
        "buscarEndereco",
    ]);
    Route::get("troca-poste/{id}/os", [
        TrocaPosteController::class,
        "listarOS",
    ]);
    Route::apiResource("troca-poste", TrocaPosteController::class);
    Route::get("troca-etiqueta/coordenada", [
        TrocaEtiquetaController::class,
        "buscarEndereco",
    ]);
    Route::get("troca-etiqueta/{id}/os", [
        TrocaEtiquetaController::class,
        "listarOS",
    ]);
    Route::apiResource(
        "troca-etiqueta",
        TrocaEtiquetaController::class,
    )->parameters([
        "troca-etiqueta" => "troca_etiqueta",
    ]);
    Route::get("otimizacao-rede/coordenada", [
        OtimizacaoDeRedeController::class,
        "buscarEndereco",
    ]);
    Route::get("otimizacao-rede/{id}/os", [
        OtimizacaoDeRedeController::class,
        "listarOS",
    ]);
    Route::apiResource("otimizacao-rede", OtimizacaoDeRedeController::class);
    Route::get("atendimento/coordenada", [
        AtendimentoController::class,
        "buscarEndereco",
    ]);
    Route::get("atendimento/{id}/os", [
        AtendimentoController::class,
        "listarOS",
    ]);
    Route::apiResource("atendimento", AtendimentoController::class);
    Route::get("manutencao-corretiva/coordenada", [
        ManutencaoCorretivaController::class,
        "buscarEndereco",
    ]);
    Route::get("manutencao-corretiva/{id}/os", [
        ManutencaoCorretivaController::class,
        "listarOS",
    ]);
    Route::apiResource("manutencao-corretiva", ManutencaoCorretivaController::class);
    Route::get("correcao-sinal/coordenada", [
        CorrecaoDeSinalController::class,
        "buscarEndereco",
    ]);
    Route::post("correcao-sinal/from-caixa", [
        CorrecaoDeSinalController::class,
        "storeFromCaixa",
    ]);
    Route::get("correcao-sinal/{id}/os", [
        CorrecaoDeSinalController::class,
        "listarOS",
    ]);
    Route::apiResource("correcao-sinal", CorrecaoDeSinalController::class);
    Route::get("certificacao-postes/{id}/os", [
        CertificacaoPostesController::class,
        "listarOS",
    ]);
    Route::apiResource(
        "certificacao-postes",
        CertificacaoPostesController::class,
    )->parameters(["certificacao-postes" => "certificacao_postes"]);
    Route::get("ordem-servico/heatmap", [
        OrdemServicoController::class,
        "heatmap",
    ]);
    Route::get("ordem-servico/dashboard", [
        OrdemServicoController::class,
        "dashboard",
    ]);
    Route::get("ordem-servico/exportar", [
        OrdemServicoController::class,
        "exportar",
    ]);
    Route::get("ordem-servico/{id}", [
        OrdemServicoController::class,
        "show",
    ])->whereNumber("id");
    Route::get("ordem-servico", [OrdemServicoController::class, "index"]);
    Route::get("usuarios/opcoes", [UsuarioController::class, "opcoes"]);
    Route::get("erp/caixas", [ErpController::class, "listarCaixas"]);
    Route::get("erp/caixa/resolver", [ErpController::class, "resolverCaixa"]);
    Route::post("erp/sinal-caixa", [
        ErpController::class,
        "buscarSinalCaixa",
    ]);
    Route::post("erp/sinal-atual-cliente", [
        ErpController::class,
        "buscarSinalAtualCliente",
    ]);
    Route::post("mapa-rede/caixa/buscar", [
        MapaRedeController::class,
        "buscarCaixa",
    ]);
    Route::get("mapa-rede/caixas", [MapaRedeController::class, "listarCaixas"]);
    Route::post("mapa-rede/itens/mapa", [MapaRedeController::class, "mapaItens"]);
    Route::middleware("permissao:corrigir_dados")->group(function () {
        Route::get("correcao-dados", [CorrecaoDadosController::class, "index"]);
        Route::post("correcao-dados", [
            CorrecaoDadosController::class,
            "store",
        ]);
        Route::put("correcao-dados/{id}", [
            CorrecaoDadosController::class,
            "update",
        ])->whereNumber("id");
        Route::delete("correcao-dados/{id}", [
            CorrecaoDadosController::class,
            "destroy",
        ])->whereNumber("id");
    });

    Route::middleware("permissao:visualizar_aba_usuarios")->group(function () {
        Route::apiResource("usuarios", UsuarioController::class)->only([
            "index",
            "store",
            "update",
            "destroy",
        ]);
    });
    Route::get("planner/changes", [PlannerChangesController::class, "index"]);
    Route::get("planner/changes/wait", [
        PlannerChangesController::class,
        "wait",
    ]);

    Route::middleware("permissao:adicionar_webhook")->group(function () {
        Route::get("webhook-config", [WebhookConfigController::class, "show"]);
        Route::put("webhook-config", [
            WebhookConfigController::class,
            "update",
        ]);
        Route::post("webhook-config/{id}/testar", [
            WebhookConfigController::class,
            "testar",
        ])->whereNumber("id");
    });

    Route::middleware("permissao:visualizar_tela_mensagens")->group(
        function () {
            Route::get("mensagens-templates", [
                MensagemTemplateController::class,
                "show",
            ]);
            Route::put("mensagens-templates", [
                MensagemTemplateController::class,
                "update",
            ]);
            Route::post("mensagens-templates/preview", [
                MensagemTemplateController::class,
                "preview",
            ]);
        },
    );
});
