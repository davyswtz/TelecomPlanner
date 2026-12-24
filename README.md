# TelecomPlanner

Sistema de gestão operacional para equipes de campo de telecom: kanban por tipo de
demanda, ordens de serviço, agenda de técnicos e notificações no chat.

**[Abrir a demonstração](https://davyswtz.github.io/telecomplanner-portfolio/)** (login `demo` / `demo123`)

A demo roda inteira no navegador, com dados fictícios. Nada é enviado a um servidor.

## O problema

O status do trabalho de campo ficava espalhado entre planilhas, grupos de mensagem e
sistemas que não conversavam. O TelecomPlanner reúne o ciclo todo, do chamado à
finalização em campo, em um só painel.

## Funcionalidades

- Kanban por demanda: rompimento, troca de poste, troca de etiqueta, otimização de
  rede, atendimento, correção de sinal, manutenção corretiva e certificação de postes
- Ordens de serviço ligadas à tarefa principal, com sequência, anexos e histórico
- Agenda de técnicos com duração das OS e indisponibilidades
- Painel com indicadores, mapa de caixas e exportação para Excel
- Notificações por região no Google Chat e no Telegram, com mensagens editáveis
- Atualização do quadro em tempo real (long polling e broadcast)
- Login por token e permissões por usuário

## Stack

PHP 8.3, Laravel 13, Sanctum, MySQL 8, Blade, JavaScript, Leaflet, Reverb/Pusher,
PhpSpreadsheet, Docker e PHPUnit.

## Arquitetura

```
Navegador (Blade + JS)
        │  Bearer token
        ▼
API REST ─► Controllers ─► Services ─► Models ─► MySQL
                              │
                              └─► Google Chat, Telegram, ERP e mapa de rede
```

As regras de negócio ficam em `app/Services`. Toda demanda, principal ou OS, é um
registro de `op_tasks`, separado por `categoria` e `parent_task_id`.
Mais detalhes em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

As integrações com ERP e mapa de rede são **simuladas** nesta versão pública.

## Rodando localmente

Requer PHP 8.3, Composer e MySQL 8.

```bash
composer install
cp .env.example .env
php artisan key:generate
# configure DB_* no .env e use BROADCAST_CONNECTION=log
php artisan migrate --seed   # usuário demo e técnicos fictícios (só para teste local)
php artisan serve
```

Com Docker: `cp deploy/env/docker.env.example .env && docker compose up -d --build`.

## Testes

```bash
composer run test
```

## Demo estática

A pasta [`demo/`](demo/) tem as mesmas telas do sistema, com a API respondida no
navegador. Cada push nela publica no GitHub Pages (em *Settings → Pages*, escolha
**GitHub Actions** como origem).

## Autor

**Davy Andrade** · [GitHub](https://github.com/davyswtz) · [LinkedIn](https://linkedin.com/in/davyandrade-dev)

Publicado como portfólio. Todos os direitos reservados.
