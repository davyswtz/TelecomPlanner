<h1 align="center">TelecomPlanner</h1>

<p align="center">Sistema web para organizar o trabalho de campo de um provedor de internet:<br>
chamados, ordens de serviço e agenda dos técnicos em um só painel.</p>

<p align="center">
  <a href="https://telecomplanner-davy.netlify.app/"><img src="https://img.shields.io/badge/Abrir_demonstra%C3%A7%C3%A3o-4F46E5?style=for-the-badge" alt="Abrir demonstração"></a>
</p>

<p align="center">Login já preenchido (<code>demo</code> / <code>demo123</code>). Dados fictícios, sem instalação.</p>

<p align="center">
  <img src="https://img.shields.io/badge/PHP-8.3-777BB4?logo=php&logoColor=white" alt="PHP 8.3">
  <img src="https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white" alt="Laravel 13">
  <img src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white" alt="MySQL 8">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white" alt="Docker">
</p>

![Kanban de rompimentos](docs/prints/kanban.png)

## O problema e a solução

O status do trabalho de campo ficava espalhado entre planilhas, grupos de mensagem e
sistemas que não conversavam. O TelecomPlanner reúne o ciclo inteiro, da abertura do
chamado à finalização em campo.

## Telas

<table>
  <tr>
    <td width="50%"><img src="docs/prints/ordens-de-servico.png" alt="Painel de ordens de serviço"><br><b>Ordens de serviço</b>: indicadores, filtros e exportação para Excel</td>
    <td width="50%"><img src="docs/prints/detalhe.png" alt="Detalhe de um rompimento"><br><b>Detalhe da demanda</b>: dados do chamado e OS vinculadas</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/prints/agenda.png" alt="Agenda dos técnicos"><br><b>Agenda</b>: OS distribuídas por técnico e horário</td>
    <td width="50%"><img src="docs/prints/mensagens.png" alt="Editor de mensagens"><br><b>Mensagens</b>: modelos editáveis para Google Chat e Telegram</td>
  </tr>
</table>

## Destaques técnicos

- **API REST em Laravel** com autenticação por token (Sanctum) e permissões por usuário
- **Regras de negócio em camada de serviços**, separadas dos controllers
- **Quadro em tempo real** com long polling e broadcast (Reverb/Pusher)
- **Notificações automáticas** por região no Google Chat e no Telegram
- **Mapas** com Leaflet e **planilhas** com PhpSpreadsheet
- **Docker** para subir o ambiente e testes com PHPUnit no GitHub Actions

```
Navegador (Blade + JS) ─► API REST ─► Controllers ─► Services ─► Models ─► MySQL
                                                        │
                                                        └─► Google Chat, Telegram, ERP e mapa de rede
```

Nesta versão pública, as integrações com ERP e mapa de rede são **simuladas**, e a
demonstração responde a API direto no navegador. Detalhes em
[`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

<details>
<summary><b>Como rodar localmente</b></summary>

Requer PHP 8.3, Composer e MySQL 8.

```bash
composer install
cp .env.example .env
php artisan key:generate
# configure DB_* no .env e use BROADCAST_CONNECTION=log
php artisan migrate --seed   # usuário demo e técnicos fictícios (só para teste local)
php artisan serve
```

Com Docker: `cp deploy/env/docker.env.example .env && docker compose up -d --build`

Testes: `composer run test`

</details>

## Autor

**Davy Andrade** · [GitHub](https://github.com/davyswtz) · [LinkedIn](https://linkedin.com/in/davyandrade-dev)
