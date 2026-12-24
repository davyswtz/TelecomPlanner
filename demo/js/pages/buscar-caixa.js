(() => {
  // demo/__m0.js
  (async () => {
    const token = () => localStorage.getItem("planner_token");
    if (!token()) {
      window.location.replace("index.html");
    }
    const form = document.getElementById("form-buscar-caixa");
    const btn = document.getElementById("btn-buscar-caixa");
    const btnIcon = document.getElementById("btn-buscar-caixa-icon");
    const btnText = document.getElementById("btn-buscar-caixa-text");
    const wrap = document.getElementById("caixa-resultado-wrap");
    const resumo = document.getElementById("caixa-resumo");
    const statusLabel = document.getElementById("caixa-status-label");
    const cidadeSelect = document.getElementById("caixa-cidade");
    const caixaInput = document.getElementById("caixa-nome");
    const STORAGE_KEY = "planner_buscar_caixa_estado";
    let restaurandoEstado = false;
    let clientesAtuais = [];
    let caixaAtual = "";
    function detectarRecarregamentoPagina() {
      const nav = performance.getEntriesByType("navigation")[0];
      return nav?.type === "reload";
    }
    function limparEstadoBusca() {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    function persistirEstadoBusca({ clientes = null, erro = null, sinaisCompletos = true } = {}) {
      if (restaurandoEstado) return;
      const lista = clientes ?? clientesAtuais;
      const idCidade = cidadeSelect?.value || "";
      const nomeCaixa = caixaAtual || caixaInput?.value?.trim() || "";
      if (!idCidade && !nomeCaixa && !lista.length && !erro) {
        limparEstadoBusca();
        return;
      }
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        idCidade,
        nomeCaixa,
        clientes: lista,
        statusText: statusLabel.textContent,
        erro,
        sinaisCompletos: erro ? false : sinaisCompletos
      }));
    }
    function restaurarEstadoBusca() {
      if (detectarRecarregamentoPagina()) {
        limparEstadoBusca();
        return false;
      }
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      try {
        const estado = JSON.parse(raw);
        restaurandoEstado = true;
        if (estado.idCidade && cidadeSelect) {
          cidadeSelect.value = estado.idCidade;
        }
        if (estado.nomeCaixa && caixaInput) {
          caixaInput.value = estado.nomeCaixa;
        }
        caixaAtual = estado.nomeCaixa || "";
        clientesAtuais = Array.isArray(estado.clientes) ? estado.clientes : [];
        if (estado.sinaisCompletos === false && clientesAtuais.length > 0) {
          clientesAtuais = clientesAtuais.map((c) => {
            if (c.sinal_consultado || c.sinal_interrompido) return c;
            return { ...c, sinal_interrompido: true };
          });
        }
        if (estado.erro) {
          renderErro(estado.erro);
          statusLabel.textContent = estado.statusText || "Erro na busca";
        } else if (clientesAtuais.length > 0) {
          const comSinal = clientesAtuais.filter((c) => extrairRx(c.sinal) != null).length;
          const interrompidos = clientesAtuais.filter((c) => c.sinal_interrompido).length;
          renderClientes(clientesAtuais, caixaAtual, false);
          if (estado.statusText) {
            statusLabel.textContent = estado.statusText;
          } else if (estado.sinaisCompletos === false && interrompidos > 0) {
            statusLabel.textContent = `${clientesAtuais.length} cliente(s) \xB7 ${comSinal} com sinal \xB7 ${interrompidos} interrompido(s)`;
          } else {
            statusLabel.textContent = `${clientesAtuais.length} cliente(s)${comSinal ? ` \xB7 ${comSinal} com sinal` : ""}`;
          }
        } else if (estado.nomeCaixa) {
          resumo.hidden = true;
          wrap.innerHTML = '<div class="caixa-empty">Nenhum cliente encontrado nesta caixa.</div>';
          statusLabel.textContent = estado.statusText || "0 clientes";
        } else {
          restaurandoEstado = false;
          return false;
        }
        restaurandoEstado = false;
        return true;
      } catch {
        limparEstadoBusca();
        restaurandoEstado = false;
        return false;
      }
    }
    function esc(valor) {
      if (valor == null || valor === "") return "";
      return String(valor).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function extrairRx(sinal) {
      if (sinal == null) return null;
      let bruto = null;
      if (typeof sinal === "number" || typeof sinal === "string") {
        bruto = sinal;
      } else if (typeof sinal === "object") {
        if (sinal.rx != null) bruto = sinal.rx;
        else if (sinal.sinal?.rx != null) bruto = sinal.sinal.rx;
      }
      if (bruto == null || bruto === "") return null;
      const valor = Number(bruto);
      if (!Number.isNaN(valor) && valor === 0) return null;
      return bruto;
    }
    function extrairDataSinal(sinal) {
      if (!sinal || typeof sinal !== "object") return "";
      return sinal.data_atualizacao || sinal.sinal?.data_atualizacao || "";
    }
    function classeSinal(rx) {
      if (rx == null || rx === "") return "caixa-sinal";
      const valor = Number(rx);
      if (Number.isNaN(valor)) return "caixa-sinal";
      if (valor >= -24) return "caixa-sinal caixa-sinal--bom";
      if (valor >= -27) return "caixa-sinal caixa-sinal--medio";
      return "caixa-sinal caixa-sinal--ruim";
    }
    function formatarRx(rx) {
      if (rx == null || rx === "") return "\u2014";
      const valor = Number(rx);
      if (Number.isNaN(valor)) return esc(rx);
      return `${valor.toFixed(2)} dBm`;
    }
    function setLoading(ativo) {
      btn.disabled = ativo;
      btnIcon.className = ativo ? "ti ti-loader-2 spin" : "ti ti-search";
      btnText.textContent = ativo ? "Buscando..." : "Buscar";
      statusLabel.textContent = ativo ? "Consultando ERP..." : "Informe cidade e caixa";
    }
    function renderErro(mensagem) {
      resumo.hidden = true;
      wrap.innerHTML = `<div class="caixa-erro"><i class="ti ti-alert-circle"></i> ${esc(mensagem)}</div>`;
      persistirEstadoBusca({ erro: mensagem });
    }
    function sinalPrecisaCorrecao(rx) {
      const valor = Number(rx);
      if (Number.isNaN(valor)) return false;
      return valor < -24;
    }
    function renderMenuCorrecao(cliente) {
      const rx = extrairRx(cliente.sinal);
      if (!sinalPrecisaCorrecao(rx)) {
        return "";
      }
      return `
      <div class="caixa-cliente-menu">
        <button
          type="button"
          class="caixa-cliente-menu-btn"
          data-menu-toggle="${esc(cliente.id_cliente_servico)}"
          title="Op\xE7\xF5es"
          aria-label="Op\xE7\xF5es do cliente"
        >
          <i class="ti ti-dots-vertical"></i>
        </button>
        <div class="caixa-cliente-menu-drop" id="menu-cliente-${esc(cliente.id_cliente_servico)}" hidden>
          <button type="button" data-criar-correcao="${esc(cliente.id_cliente_servico)}">
            Criar tarefa de corre\xE7\xE3o de sinal
          </button>
        </div>
      </div>
    `;
    }
    function fecharMenusCliente() {
      document.querySelectorAll(".caixa-cliente-menu-drop").forEach((menu) => {
        menu.hidden = true;
      });
    }
    function renderCelulaCliente(cliente) {
      return `
      <td>
        <div class="caixa-cliente-linha">
          <div class="caixa-cliente-info">
            <div>${esc(cliente.nome)}</div>
            <div style="font-size:11px;color:var(--gray-500);margin-top:2px;">#${esc(cliente.codigo_cliente)}</div>
          </div>
          ${renderMenuCorrecao(cliente)}
        </div>
      </td>
    `;
    }
    function renderCelulaSinal(cliente, carregandoSinais = false) {
      if (carregandoSinais) {
        return `
        <td class="text-center" data-sinal-id="${esc(cliente.id_cliente_servico)}">
          <i class="ti ti-loader-2" style="animation:caixa-spin 0.9s linear infinite;font-size:16px;color:var(--gray-400);"></i>
        </td>
      `;
      }
      const rx = extrairRx(cliente.sinal);
      const dataSinal = extrairDataSinal(cliente.sinal);
      const consultado = cliente.sinal_consultado === true;
      if (cliente.sinal_interrompido && rx == null) {
        return `
        <td class="text-center" data-sinal-id="${esc(cliente.id_cliente_servico)}">
          <div class="caixa-sinal-celula">
            <i class="ti ti-alert-circle caixa-sinal-erro" title="Busca interrompida"></i>
            <span class="caixa-sinal-off">\u2014</span>
            <button
              type="button"
              class="caixa-sinal-retry"
              data-retry-sinal="${esc(cliente.id_cliente_servico)}"
              data-retry-serial="${esc(cliente.serial || "")}"
              title="Buscar sinal novamente"
              aria-label="Buscar sinal novamente"
            >
              <i class="ti ti-refresh"></i>
            </button>
          </div>
        </td>
      `;
      }
      if (rx == null && consultado) {
        return `
        <td class="text-center" data-sinal-id="${esc(cliente.id_cliente_servico)}">
          <div class="caixa-sinal-celula">
            <span class="caixa-sinal-off">\u2014</span>
            <button
              type="button"
              class="caixa-sinal-retry"
              data-retry-sinal="${esc(cliente.id_cliente_servico)}"
              data-retry-serial="${esc(cliente.serial || "")}"
              title="Atualizar sinal"
              aria-label="Atualizar sinal"
            >
              <i class="ti ti-refresh"></i>
            </button>
          </div>
        </td>
      `;
      }
      if (rx == null) {
        return `
        <td class="text-center" data-sinal-id="${esc(cliente.id_cliente_servico)}">
          <span class="caixa-sinal-off">\u2014</span>
        </td>
      `;
      }
      return `
      <td class="text-center" data-sinal-id="${esc(cliente.id_cliente_servico)}">
        <span class="${classeSinal(rx)}">${formatarRx(rx)}</span>
        ${dataSinal ? `<span class="caixa-sinal-data">${esc(dataSinal)}</span>` : ""}
      </td>
    `;
    }
    function formatarLacre(valor) {
      if (valor == null) return "\u2014";
      const texto = String(valor).trim();
      if (!texto) return "\u2014";
      const norm = texto.toLowerCase();
      if (["-", "\u2013", "\u2014", "n/a", "na", "null", "none", "0"].includes(norm)) return "\u2014";
      if (/^[\s.\-_–—]+$/.test(texto)) return "\u2014";
      return texto;
    }
    function normalizarTextoStatus(valor) {
      return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    }
    function classificarStatusServico(statusServico) {
      const t = normalizarTextoStatus(statusServico);
      if (!t || t === "-") return { key: "unknown", label: statusServico || "\u2014" };
      if (/(cancel|encerr|baixad|inativ)/.test(t)) {
        return { key: "blocked", label: statusServico };
      }
      if (/(bloque|negativ|inadimpl|cortad)/.test(t)) {
        return { key: "blocked", label: statusServico };
      }
      if (/(suspens|pausad|interromp)/.test(t)) {
        return { key: "suspended", label: statusServico };
      }
      if (/(pendente|aguard|ativac|instal|provision)/.test(t)) {
        return { key: "warning", label: statusServico };
      }
      if (/(habilit|ativ|normal|ok|liberad)/.test(t)) {
        return { key: "online", label: statusServico };
      }
      if (/(desabilit|inativ|off)/.test(t)) {
        return { key: "offline", label: statusServico };
      }
      if (/(alarm|critico|falha|erro|problema)/.test(t)) {
        return { key: "alarm", label: statusServico };
      }
      return { key: "info", label: statusServico };
    }
    function classificarConexao(cliente) {
      const conectado = cliente.conectado === true;
      const rx = extrairRx(cliente.sinal);
      const resumo2 = normalizarTextoStatus(cliente.status_conexao);
      if (!conectado) {
        return { key: "offline", label: "Offline" };
      }
      if (rx != null && Number(rx) < -27) {
        return { key: "alarm", label: "Alarme" };
      }
      if (rx != null && Number(rx) < -24) {
        return { key: "warning", label: "Aten\xE7\xE3o" };
      }
      if (/(alarm|critico|falha|erro|queda)/.test(resumo2)) {
        return { key: "alarm", label: "Alarme" };
      }
      return { key: "online", label: "Online" };
    }
    function classificarLinhaCliente(cliente) {
      const conexao = classificarConexao(cliente);
      const servico = classificarStatusServico(cliente.status_servico);
      const ordem = ["alarm", "offline", "blocked", "suspended", "warning", "online", "info", "unknown"];
      const key = [conexao.key, servico.key].sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b))[0];
      return key || "unknown";
    }
    function renderBadgeStatus(key, label) {
      const texto = label || "\u2014";
      return `<span class="caixa-badge caixa-badge--${esc(key)}"><span class="caixa-badge-dot"></span>${esc(texto)}</span>`;
    }
    function renderCelulaStatusEquipamento(cliente) {
      const uptime = cliente.ultimo_uptime || "";
      const downtime = cliente.ultimo_downtime || "";
      const resumo2 = cliente.status_conexao || "";
      if (!uptime && !downtime && !resumo2) {
        return '<span class="caixa-sinal-off">\u2014</span>';
      }
      return `
      <div class="caixa-status-ts" ${resumo2 ? `title="${esc(resumo2)}"` : ""}>
        ${uptime ? `<span class="ts-up"><span class="ts-label">Up</span>${esc(uptime)}</span>` : ""}
        ${downtime ? `<span class="ts-down"><span class="ts-label">Down</span>${esc(downtime)}</span>` : ""}
        ${resumo2 && !uptime && !downtime ? `<span class="caixa-sinal-off">${esc(resumo2)}</span>` : ""}
      </div>
    `;
    }
    function atualizarResumo(clientes, nomeCaixa) {
      const contagem = {
        online: 0,
        offline: 0,
        alarm: 0,
        warning: 0,
        suspended: 0,
        blocked: 0
      };
      clientes.forEach((c) => {
        const key = classificarLinhaCliente(c);
        if (contagem[key] != null) contagem[key] += 1;
      });
      const comSinal = clientes.filter((c) => extrairRx(c.sinal) != null).length;
      const chips = [
        contagem.online ? renderBadgeStatus("online", `Online ${contagem.online}`) : "",
        contagem.offline ? renderBadgeStatus("offline", `Offline ${contagem.offline}`) : "",
        contagem.alarm ? renderBadgeStatus("alarm", `Alarme ${contagem.alarm}`) : "",
        contagem.warning ? renderBadgeStatus("warning", `Aten\xE7\xE3o ${contagem.warning}`) : "",
        contagem.suspended ? renderBadgeStatus("suspended", `Suspenso ${contagem.suspended}`) : "",
        contagem.blocked ? renderBadgeStatus("blocked", `Bloqueado ${contagem.blocked}`) : ""
      ].filter(Boolean).join(" ");
      resumo.hidden = false;
      resumo.innerHTML = `
      <span><strong>Caixa:</strong> ${esc(clientes[0]?.caixa || nomeCaixa)}</span>
      <span><strong>Clientes:</strong> ${clientes.length}</span>
      <span><strong>Com sinal:</strong> ${comSinal}</span>
      ${chips}
    `;
      statusLabel.textContent = `${clientes.length} cliente(s)`;
    }
    function renderClientes(clientes, nomeCaixa, carregandoSinais = false) {
      if (!Array.isArray(clientes) || clientes.length === 0) {
        resumo.hidden = true;
        wrap.innerHTML = '<div class="caixa-empty">Nenhum cliente encontrado nesta caixa.</div>';
        statusLabel.textContent = "0 clientes";
        if (!restaurandoEstado) {
          clientesAtuais = [];
          persistirEstadoBusca({ clientes: [], sinaisCompletos: true });
        }
        return;
      }
      atualizarResumo(clientes, nomeCaixa);
      const linhas = clientes.map((cliente) => {
        const statusServico = classificarStatusServico(cliente.status_servico);
        const conexao = classificarConexao(cliente);
        const linhaKey = classificarLinhaCliente(cliente);
        return `
        <tr data-cliente-id="${esc(cliente.id_cliente_servico)}" class="caixa-row--${esc(linhaKey)}">
          ${renderCelulaCliente(cliente)}
          <td class="text-center">${esc(cliente.porta ?? "\u2014")}</td>
          <td class="text-center">${renderBadgeStatus(statusServico.key, statusServico.label)}</td>
          <td class="text-center">${renderBadgeStatus(conexao.key, conexao.label)}</td>
          <td class="text-center">${renderCelulaStatusEquipamento(cliente)}</td>
          <td class="text-center"><span class="caixa-lacre">${esc(formatarLacre(cliente.lacre))}</span></td>
          <td><code style="font-size:11px;">${esc(cliente.serial || "\u2014")}</code></td>
          ${renderCelulaSinal(cliente, carregandoSinais)}
        </tr>
      `;
      }).join("");
      wrap.innerHTML = `
      <div class="caixa-legenda">
        <span>Legenda:</span>
        ${renderBadgeStatus("online", "Online")}
        ${renderBadgeStatus("offline", "Offline")}
        ${renderBadgeStatus("alarm", "Alarme")}
        ${renderBadgeStatus("warning", "Aten\xE7\xE3o")}
        ${renderBadgeStatus("suspended", "Suspenso")}
        ${renderBadgeStatus("blocked", "Bloqueado")}
      </div>
      <table class="caixa-table">
        <thead>
          <tr>
            <th>Cliente</th>
            <th class="text-center">Porta</th>
            <th class="text-center">Status</th>
            <th class="text-center">Conex\xE3o</th>
            <th class="text-center">\xDAltimo status</th>
            <th class="text-center">Lacre</th>
            <th>Serial</th>
            <th class="text-center">Sinal RX</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    `;
      if (!carregandoSinais && !restaurandoEstado) {
        clientesAtuais = clientes;
        persistirEstadoBusca({ clientes, sinaisCompletos: true });
      }
    }
    function atualizarStatusBuscaSinais() {
      const total = clientesAtuais.length;
      if (!total) return;
      const comSinal = clientesAtuais.filter((c) => extrairRx(c.sinal) != null).length;
      const consultados = clientesAtuais.filter((c) => c.sinal_consultado).length;
      if (consultados < total) {
        statusLabel.textContent = `${total} cliente(s) \xB7 consultando sinal (${consultados + 1}/${total})...`;
        return;
      }
      statusLabel.textContent = `${total} cliente(s) \xB7 ${comSinal} com sinal`;
    }
    function mostrarLoadingSinal(idClienteServico) {
      const celula = document.querySelector(`[data-sinal-id="${idClienteServico}"]`);
      if (!celula) return;
      celula.innerHTML = '<i class="ti ti-loader-2" style="animation:caixa-spin 0.9s linear infinite;font-size:16px;color:var(--gray-400);"></i>';
    }
    function normalizarSinalApi(sinal) {
      if (sinal == null) return null;
      if (extrairRx(sinal) == null) return null;
      return sinal;
    }
    function atualizarLinhaCliente(idClienteServico) {
      const cliente = clientesAtuais.find(
        (item) => Number(item.id_cliente_servico) === Number(idClienteServico)
      );
      if (!cliente) return;
      const linha = document.querySelector(`tr[data-cliente-id="${idClienteServico}"]`);
      if (!linha) return;
      const conexao = classificarConexao(cliente);
      const linhaKey = classificarLinhaCliente(cliente);
      linha.className = `caixa-row--${linhaKey}`;
      const celulas = linha.querySelectorAll("td");
      if (celulas[3]) {
        celulas[3].innerHTML = renderBadgeStatus(conexao.key, conexao.label);
      }
      const temp = document.createElement("tbody");
      temp.innerHTML = `
      <tr>
        ${renderCelulaCliente(cliente)}
        <td></td><td></td><td></td><td></td><td></td><td></td>
        ${renderCelulaSinal(cliente, false)}
      </tr>
    `;
      const novaCelulaCliente = temp.querySelector("td:first-child");
      const novaCelulaSinal = temp.querySelector("[data-sinal-id]");
      const celulaCliente = linha.querySelector("td:first-child");
      const celulaSinal = linha.querySelector("[data-sinal-id]");
      if (novaCelulaCliente && celulaCliente) {
        celulaCliente.replaceWith(novaCelulaCliente);
      }
      if (novaCelulaSinal && celulaSinal) {
        celulaSinal.replaceWith(novaCelulaSinal);
      }
      atualizarResumo(clientesAtuais, caixaAtual);
    }
    function aplicarSinalNoCliente(idClienteServico, sinal, nomeCaixa, { persistir = true } = {}) {
      const indice = clientesAtuais.findIndex(
        (item) => Number(item.id_cliente_servico) === Number(idClienteServico)
      );
      if (indice === -1) return;
      clientesAtuais[indice] = {
        ...clientesAtuais[indice],
        sinal,
        sinal_consultado: true,
        sinal_interrompido: false
      };
      atualizarLinhaCliente(idClienteServico);
      atualizarResumo(clientesAtuais, nomeCaixa);
      atualizarStatusBuscaSinais();
      if (persistir && !restaurandoEstado) {
        const todosConsultados = clientesAtuais.every((c) => c.sinal_consultado);
        persistirEstadoBusca({
          clientes: clientesAtuais,
          sinaisCompletos: todosConsultados
        });
      }
    }
    async function requestSinalAtualCliente(cliente, forcarRefresh = false, signal = null) {
      const payload = {
        id_cliente_servico: Number(cliente.id_cliente_servico),
        forcar_refresh_tr069: forcarRefresh
      };
      if (cliente.serial) {
        payload.serial = cliente.serial;
      }
      const response = await fetch("/api/erp/sinal-atual-cliente", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + token(),
          "Accept": "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Falha ao buscar sinal.");
      }
      return data.sinal ?? null;
    }
    let buscaSinaisToken = 0;
    let buscaSinaisAtiva = false;
    let abortControllersSinais = [];
    function registrarAbortControllerSinais() {
      const controller = new AbortController();
      abortControllersSinais.push(controller);
      return controller;
    }
    function abortarRequisicoesSinais() {
      abortControllersSinais.forEach((controller) => {
        try {
          controller.abort();
        } catch (_) {
        }
      });
      abortControllersSinais = [];
    }
    function marcarClientesNaoConsultadosComoInterrompidos() {
      clientesAtuais = clientesAtuais.map((cliente) => {
        if (cliente.sinal_consultado) return cliente;
        return { ...cliente, sinal_interrompido: true };
      });
    }
    function cancelarBuscaSinais({ persistir = true } = {}) {
      if (!buscaSinaisAtiva) return;
      buscaSinaisToken += 1;
      buscaSinaisAtiva = false;
      abortarRequisicoesSinais();
      marcarClientesNaoConsultadosComoInterrompidos();
      const total = clientesAtuais.length;
      if (total) {
        const comSinal = clientesAtuais.filter((c) => extrairRx(c.sinal) != null).length;
        const interrompidos = clientesAtuais.filter((c) => c.sinal_interrompido).length;
        statusLabel.textContent = `${total} cliente(s) \xB7 ${comSinal} com sinal \xB7 ${interrompidos} interrompido(s)`;
      }
      if (persistir && !restaurandoEstado && clientesAtuais.length) {
        persistirEstadoBusca({ clientes: clientesAtuais, sinaisCompletos: false });
      }
    }
    async function buscarSinalClienteIndividual(cliente, signal = null) {
      let sinal = normalizarSinalApi(
        await requestSinalAtualCliente(cliente, false, signal)
      );
      if (sinal != null) return sinal;
      if (signal?.aborted) return null;
      mostrarLoadingSinal(Number(cliente.id_cliente_servico));
      sinal = normalizarSinalApi(
        await requestSinalAtualCliente(cliente, true, signal)
      );
      return sinal;
    }
    async function processarClienteSinal(cliente, nomeCaixa, tokenBusca) {
      if (tokenBusca !== buscaSinaisToken) return;
      const id = Number(cliente.id_cliente_servico);
      mostrarLoadingSinal(id);
      const controller = registrarAbortControllerSinais();
      try {
        const sinal = await buscarSinalClienteIndividual(cliente, controller.signal);
        if (tokenBusca !== buscaSinaisToken) return;
        aplicarSinalNoCliente(id, sinal, nomeCaixa);
      } catch (error) {
        if (tokenBusca !== buscaSinaisToken || error?.name === "AbortError") return;
        try {
          mostrarLoadingSinal(id);
          const sinal = normalizarSinalApi(
            await requestSinalAtualCliente(cliente, true, controller.signal)
          );
          if (tokenBusca !== buscaSinaisToken) return;
          aplicarSinalNoCliente(id, sinal, nomeCaixa);
        } catch (retryError) {
          if (tokenBusca !== buscaSinaisToken || retryError?.name === "AbortError") return;
          aplicarSinalNoCliente(id, null, nomeCaixa);
        }
      }
    }
    async function buscarSinaisClientePorCliente(clientes, nomeCaixa) {
      const tokenBusca = ++buscaSinaisToken;
      abortarRequisicoesSinais();
      buscaSinaisAtiva = true;
      atualizarStatusBuscaSinais();
      for (const cliente of clientes) {
        if (tokenBusca !== buscaSinaisToken) return;
        if (cliente.sinal_consultado) continue;
        await processarClienteSinal(cliente, nomeCaixa, tokenBusca);
      }
      if (tokenBusca !== buscaSinaisToken) return;
      buscaSinaisAtiva = false;
      abortarRequisicoesSinais();
      persistirEstadoBusca({ clientes: clientesAtuais, sinaisCompletos: true });
      atualizarStatusBuscaSinais();
    }
    async function recarregarSinalIndividual(idClienteServico, serial, nomeCaixa) {
      const cliente = clientesAtuais.find(
        (item) => Number(item.id_cliente_servico) === Number(idClienteServico)
      );
      if (!cliente) return;
      const celula = document.querySelector(`[data-sinal-id="${idClienteServico}"]`);
      const botao = celula?.querySelector("[data-retry-sinal]");
      if (botao) {
        botao.disabled = true;
        botao.querySelector("i")?.classList.add("spin");
      } else {
        mostrarLoadingSinal(idClienteServico);
      }
      try {
        const sinal = await buscarSinalClienteIndividual(
          { ...cliente, serial: serial || cliente.serial || "" }
        );
        aplicarSinalNoCliente(idClienteServico, sinal, nomeCaixa);
      } catch (error) {
        aplicarSinalNoCliente(idClienteServico, null, nomeCaixa);
        alert(error.message || "N\xE3o foi poss\xEDvel buscar o sinal deste cliente.");
      } finally {
        if (botao) {
          botao.disabled = false;
          botao.querySelector("i")?.classList.remove("spin");
        }
      }
    }
    async function criarTarefaCorrecao(idClienteServico) {
      const cliente = clientesAtuais.find(
        (item) => Number(item.id_cliente_servico) === Number(idClienteServico)
      );
      if (!cliente) {
        alert("Cliente n\xE3o encontrado na listagem atual.");
        return;
      }
      const regiao = cidadeSelect?.options[cidadeSelect.selectedIndex]?.text || "Cidade Centro";
      const botao = document.querySelector(`[data-criar-correcao="${idClienteServico}"]`);
      if (botao) {
        botao.disabled = true;
        botao.textContent = "Criando tarefa...";
      }
      try {
        const response = await fetch("/api/correcao-sinal/from-caixa", {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + token(),
            "Accept": "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            nome_cliente: cliente.nome,
            caixa: cliente.caixa || caixaAtual,
            porta: cliente.porta,
            serial: cliente.serial,
            sinal_rx: extrairRx(cliente.sinal),
            codigo_cliente: cliente.codigo_cliente,
            id_cliente_servico: cliente.id_cliente_servico,
            regiao
          })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.message || "N\xE3o foi poss\xEDvel criar a tarefa.");
        }
        fecharMenusCliente();
        const codigo = data.correcaoDeSinal?.taskCode || "";
        const ir = confirm(
          `Tarefa criada com sucesso${codigo ? ` (${codigo})` : ""}.

Abrir o kanban de Corre\xE7\xE3o de sinal?`
        );
        if (ir) {
          window.location.href = "correcao-de-sinal.html";
        }
      } catch (error) {
        alert(error.message || "Falha ao criar tarefa de corre\xE7\xE3o de sinal.");
      } finally {
        if (botao) {
          botao.disabled = false;
          botao.textContent = "Criar tarefa de corre\xE7\xE3o de sinal";
        }
      }
    }
    async function requestErp(payload, signal = null) {
      const response = await fetch("/api/erp/sinal-caixa", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + token(),
          "Accept": "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Erro HTTP ${response.status}`);
      }
      return data;
    }
    async function buscarCaixa(event) {
      event.preventDefault();
      const idCidade = cidadeSelect.value;
      const caixa = caixaInput.value.trim();
      if (!idCidade || !caixa) return;
      limparEstadoBusca();
      buscaSinaisToken += 1;
      abortarRequisicoesSinais();
      buscaSinaisAtiva = false;
      setLoading(true);
      wrap.innerHTML = '<div class="caixa-loading"><i class="ti ti-loader-2"></i> Buscando clientes da caixa...</div>';
      resumo.hidden = true;
      try {
        const data = await requestErp({
          id_cidade: Number(idCidade),
          caixa,
          completar_sinais: false
        });
        const clientes = data.clientes || [];
        clientesAtuais = clientes;
        caixaAtual = caixa;
        renderClientes(clientes, caixa, true);
        setLoading(false);
        if (clientes.length === 0) {
          return;
        }
        void buscarSinaisClientePorCliente(clientes, caixa);
      } catch (error) {
        renderErro(error.message || "Falha ao consultar o ERP.");
        statusLabel.textContent = "Erro na busca";
      } finally {
        setLoading(false);
      }
    }
    form.addEventListener("submit", buscarCaixa);
    wrap.addEventListener("click", async (event) => {
      const botaoRetry = event.target.closest("[data-retry-sinal]");
      if (botaoRetry) {
        const id = Number(botaoRetry.dataset.retrySinal);
        const serial = botaoRetry.dataset.retrySerial || "";
        if (!id || !clientesAtuais.length) return;
        await recarregarSinalIndividual(id, serial, caixaAtual);
        return;
      }
      const botaoMenu = event.target.closest("[data-menu-toggle]");
      if (botaoMenu) {
        event.stopPropagation();
        const id = botaoMenu.dataset.menuToggle;
        const menu = document.getElementById(`menu-cliente-${id}`);
        if (!menu) return;
        const abrir = menu.hidden;
        fecharMenusCliente();
        menu.hidden = !abrir;
        return;
      }
      const botaoCorrecao = event.target.closest("[data-criar-correcao]");
      if (botaoCorrecao) {
        event.stopPropagation();
        await criarTarefaCorrecao(botaoCorrecao.dataset.criarCorrecao);
      }
    });
    document.addEventListener("click", () => fecharMenusCliente());
    window.addEventListener("pagehide", () => {
      cancelarBuscaSinais({ persistir: true });
    });
    window.addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      buscaSinaisToken += 1;
      abortarRequisicoesSinais();
      buscaSinaisAtiva = false;
      restaurarEstadoBusca();
    });
    const estadoRestaurado = restaurarEstadoBusca();
    if (estadoRestaurado) {
    } else {
    }
  })();
})();
