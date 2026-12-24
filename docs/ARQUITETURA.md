# Arquitetura

## Camadas

| Camada | Onde | Responsabilidade |
|--------|------|------------------|
| Telas | `resources/views`, `public/js` | Kanban, modais, agenda; consomem a API |
| Controllers | `app/Http/Controllers/Api` | Validam a entrada e delegam |
| Services | `app/Services` | Regras de negócio e integrações |
| Models | `app/Models` | Eloquent |

As rotas web só entregam as telas. A proteção está na API (`auth:sanctum` e o
middleware `permissao:*`), então uma tela aberta sem token não carrega dados.

## Modelo

Tudo que é demanda vive em `op_tasks`:

```
Tarefa principal (rompimentos, troca-poste, atendimento-cliente, ...)
  └── OS (categoria = ordem-servico, parent_task_id = id da principal)
```

Outras tabelas: `usuario` (senha em PBKDF2-SHA256), `tecnicos`, `os_tecnicos`,
`agenda_os`, `tecnico_indisponibilidades`, anexos, webhooks e permissões.

## Regras principais

- **Código da tarefa:** `REGIÃO-CATEGORIA-NNN` (ex.: `CT-ROM-001`), sequencial por prefixo.
- **Finalização:** a tarefa principal só é finalizada quando as OS dela estão finalizadas.
- **Agenda:** não programa OS para técnico indisponível na data.
- **Notificações:** disparam na mudança de status, depois da resposta HTTP, em uma
  thread por tarefa. A falha de um canal não bloqueia os outros.
- **Correção de dados:** registros retroativos usam a data informada, não a atual.

## Atualização em tempo real

O quadro usa long polling em `/api/planner/changes/wait`, com broadcast opcional
por Reverb (servidor próprio) ou Pusher (hospedagem compartilhada).

## Integrações

| Integração | Nesta versão pública |
|------------|----------------------|
| Google Chat e Telegram | Código real, desligado sem credenciais |
| ERP (clientes, sinal, chat) | Simulado em `app/Services/Erp/ErpService.php` |
| Mapa de rede | Simulado em `app/Services/MapaRede/MapaRedeService.php` |
| Nominatim (endereço por coordenada) | Real |

## Demo estática

`scripts/build-demo.py` salva as telas renderizadas em `demo/`. Ali,
`demo/mock-api.js` substitui o `fetch` para `/api/*` e guarda os dados de
`demo/demo-data.js` no `localStorage`. Ações que dependem do servidor (anexos,
cadastro de usuários e webhooks) ficam desativadas.

## Melhorias possíveis

- As telas dos módulos repetem muito código entre si; vale extrair um componente
  de kanban único.
- O JavaScript embutido no Blade poderia virar módulos.
- A cobertura de testes se concentra na agenda.
