<div align="center">

# TelecomPlanner

**Gestão operacional para equipes de campo de telecom**

Kanban por tipo de demanda, ordens de serviço, agenda de técnicos e notificações automáticas no Google Chat, Telegram e Nicon.

![PHP](https://img.shields.io/badge/PHP-8.3-777BB4?logo=php&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)

</div>

---

## Sumário

- [Visão geral](#visão-geral)
- [Funcionalidades](#funcionalidades)
- [Stack](#stack)
- [Arquitetura](#arquitetura)
- [Começando](#começando)
- [Configuração](#configuração)
- [Testes](#testes)
- [Deploy](#deploy)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Documentação](#documentação)

---

## Visão geral

Em operações de rede, o status do trabalho de campo costuma ficar espalhado em planilhas, grupos de mensagem e sistemas que não conversam entre si. O **TelecomPlanner** centraliza o ciclo inteiro — do chamado à finalização em campo — em um único painel.

| Problema | Como o TelecomPlanner resolve |
|----------|-------------------------------|
| Status de campo perdido em conversas e planilhas | Kanban com colunas de status e filtros por região e técnico |
| Equipe não sabe quando uma OS avançou | Notificação automática no chat da região a cada mudança de status |
| Falta de rastreio entre demanda e OS | Hierarquia tarefa pai → OS filhas, com sequência, anexos e histórico |
| Endereços e coordenadas difíceis de comunicar | Coordenadas clicáveis e geocodificação reversa |
| Escala de técnicos desorganizada | Agenda operacional com duração das OS e indisponibilidades |
| Consulta de caixa/sinal em outro sistema | Integração com Nicon e GeoGrid dentro do fluxo |

---

## Funcionalidades

**Operação**
- Kanban por tipo de demanda: rompimento, troca de poste, troca de etiqueta, otimização de rede, atendimento, correção de sinal, manutenção corretiva e certificação CEMIG
- Ordens de serviço vinculadas à tarefa pai, com sequência, anexos (fotos) e histórico
- Agenda operacional para encaixar OS na escala dos técnicos
- Dashboard com métricas e mapa de calor das OS
- Exportação de OS para Excel

**Comunicação**
- Notificações em paralelo no **Google Chat** (webhooks), **Telegram** (canal + grupo de discussão) e **Nicon Chat** — a falha de um canal não bloqueia os outros
- Uma thread/tópico por tarefa, com OS e anexos publicados como respostas
- Canais e webhooks separados **por região**
- Templates de mensagem editáveis pela interface

**Plataforma**
- Atualização quase em tempo real do board (long polling + broadcast via Reverb ou Pusher)
- Autenticação por token (Laravel Sanctum) e permissões por usuário
- Deploy local, em Docker ou em hospedagem compartilhada/VPS

---

## Stack

| Camada | Tecnologia |
|--------|------------|
| Backend | PHP 8.3, Laravel 13 |
| API | REST + Laravel Sanctum (Bearer token) |
| Frontend | Blade + módulos JavaScript (`public/js`) |
| Estilos / build | Tailwind CSS 4, Vite |
| Banco de dados | MySQL 8 |
| Tempo real | Laravel Reverb (VPS) ou Pusher (hospedagem compartilhada) + long polling |
| Mapas | Leaflet |
| Planilhas | PhpSpreadsheet |
| Infra | Docker (PHP-FPM + nginx) |
| Qualidade | PHPUnit, Laravel Pint |

---

## Arquitetura

```
┌──────────────────────────────────────────────────────────────┐
│  Navegador (Blade + public/js)                               │
│  Kanban · Agenda · OS · Anexos · Long polling                │
└────────────────────────────┬─────────────────────────────────┘
                             │ Authorization: Bearer <token>
                             ▼
┌──────────────────────────────────────────────────────────────┐
│  Laravel API (/api/*) — auth:sanctum                         │
│  Controllers → Services → Models (Eloquent)                  │
└───────────────┬──────────────────────────────┬───────────────┘
                │                              │
                ▼                              ▼
         MySQL                          Google Chat (webhooks)
         op_tasks, tecnicos,            Telegram Bot API
         agenda, anexos…                Nicon API + Chat · GeoGrid
```

As regras de negócio ficam em `app/Services`; os controllers apenas validam e delegam.
A entidade central é `OpTask`: toda demanda — tarefa pai ou OS filha — vive na mesma tabela, diferenciada por `categoria` e `parent_task_id`.

Detalhes de domínio, endpoints e banco em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

---

## Começando

### Pré-requisitos

- PHP 8.3+ com as extensões `pdo_mysql`, `mbstring`, `openssl`, `xml`, `bcmath`, `gd` e `zip`
- Composer 2
- Node.js 20+
- MySQL 8 (ou MariaDB compatível)

### Instalação local

```bash
git clone https://github.com/davyswtz/TelecomPlanner.git
cd TelecomPlanner

composer install
npm install

cp .env.example .env
php artisan key:generate
```

Configure o banco no `.env` (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) e rode as migrations:

```bash
php artisan migrate
```

Suba tudo de uma vez (servidor, Reverb, fila, logs e Vite):

```bash
composer run dev
```

Acesse **http://127.0.0.1:8000**.

### Com Docker

```bash
cp deploy/env/docker.env.example .env   # ajuste APP_KEY, DB_* e integrações
docker compose up -d --build
```

A aplicação sobe em **http://localhost:8080** (`APP_PORT`).

---

## Configuração

Todas as variáveis estão documentadas em [`.env.example`](.env.example). As integrações são opcionais e ficam desligadas por padrão.

| Grupo | Variáveis principais |
|-------|----------------------|
| Aplicação | `APP_KEY`, `APP_URL`, `PLANNER_PUBLIC_URL` |
| Banco | `DB_*` |
| Tempo real | `BROADCAST_CONNECTION` (`reverb`, `pusher` ou `log`), `REVERB_*`, `PUSHER_*` |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ENABLED`, `TELEGRAM_CHAT_IDS`, `TELEGRAM_DISCUSSION_CHAT_IDS` |
| Nicon | `NICON_BASE_URL`, `NICON_EMAIL`, `NICON_PASSWORD`, `NICON_CHAT_ENABLED`, `NICON_CHAT_CONVERSAS` |
| GeoGrid | `GEOGRID_BASE_URL`, `GEOGRID_USER`, `GEOGRID_PASSWORD` |
| Técnicos | `TECNICO_ALIASES` |

Os IDs de chat são definidos **por região**, em JSON:

```env
TELEGRAM_CHAT_IDS='{"Goval":-100…,"Vale do Aço":-100…,"Teste":-100…}'
```

Os webhooks do Google Chat são cadastrados pela tela **Configurações**.

### Dados operacionais

Dados específicos da operação **não ficam no repositório**:

| Dado | Onde fica |
|------|-----------|
| Vínculo técnico ↔ IDs de Google Chat, Nicon e Telegram | `database/seeders/data/tecnicos.json` — modelo em [`tecnicos.example.json`](database/seeders/data/tecnicos.example.json). Importe com `php artisan db:seed --class=TecnicoIntegracoesSeeder` |
| Base de CTOs para viabilidade | `public/json/*.json` |

---

## Testes

```bash
composer run test
```

Para testar as integrações de chat com o `.env` configurado (use sempre a região **Teste**):

```bash
php artisan telegram:testar-chat "olá" --regiao=Teste
php artisan telegram:testar-chat --simular-drag --regiao=Teste
php artisan nicon:testar-chat
```

Scripts de diagnóstico que consultam APIs reais (Nicon, GeoGrid) ficam em [`scripts/probes`](scripts/probes).

---

## Deploy

| Destino | Guia |
|---------|------|
| Hostinger (compartilhada) — rápido | [`docs/INSTALACAO-RAPIDA-HOSTINGER.md`](docs/INSTALACAO-RAPIDA-HOSTINGER.md) |
| Hostinger — detalhado | [`docs/DEPLOY-HOSTINGER.md`](docs/DEPLOY-HOSTINGER.md) |
| Docker | `docker compose up -d --build` |

Modelos de `.env` por ambiente em [`deploy/env/`](deploy/env/). Em hospedagem compartilhada use `BROADCAST_CONNECTION=pusher` ou `log`: o Reverb precisa de um processo persistente (VPS).

---

## Estrutura do projeto

```
TelecomPlanner/
├── app/
│   ├── Console/Commands/      # telegram:*, nicon:*, hostinger:setup, db:schema-check
│   ├── Http/Controllers/Api/  # Endpoints REST
│   ├── Models/                # OpTask, Tecnico, AgendaOs, anexos…
│   └── Services/              # Regras de negócio e integrações (Nicon, Telegram, GeoGrid)
├── config/                    # services.php (integrações), planner.php (app)
├── database/
│   ├── migrations/
│   └── seeders/
├── deploy/                    # Pacote Hostinger, modelos de .env, nginx, supervisor
├── docker/                    # Imagens PHP-FPM e nginx
├── docs/                      # Arquitetura e guias de deploy
├── public/js/                 # Kanban, modais de OS, polling, realtime
├── resources/views/           # Páginas Blade por módulo
├── routes/                    # api.php, web.php, channels.php
├── scripts/                   # Utilitários e probes de integração
└── tests/                     # Testes PHPUnit
```

---

## Documentação

| Documento | Conteúdo |
|-----------|----------|
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Domínio, regras de negócio, API e banco |
| [`docs/DEPLOY-HOSTINGER.md`](docs/DEPLOY-HOSTINGER.md) | Deploy detalhado na Hostinger |
| [`docs/INSTALACAO-RAPIDA-HOSTINGER.md`](docs/INSTALACAO-RAPIDA-HOSTINGER.md) | Deploy rápido (pacote ZIP + setup) |

---

## Autor

Desenvolvido por **Davy Andrade** — [@davyswtz](https://github.com/davyswtz)

Código publicado para fins de portfólio. Todos os direitos reservados.
