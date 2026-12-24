(() => {
  // demo/js/planner-descricao-editor.js
  function lerArquivoComoDataUrl(arquivo) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("N\xE3o foi poss\xEDvel ler a imagem."));
      reader.readAsDataURL(arquivo);
    });
  }
  function redimensionarImagem(dataUrl, maxLado = 1280, qualidade = 0.82) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        const escala = Math.min(1, maxLado / Math.max(width, height));
        width = Math.max(1, Math.round(width * escala));
        height = Math.max(1, Math.round(height * escala));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", qualidade));
      };
      img.onerror = () => reject(new Error("Imagem inv\xE1lida."));
      img.src = dataUrl;
    });
  }
  async function prepararImagem(arquivo) {
    if (!arquivo?.type?.startsWith("image/")) {
      throw new Error("Selecione um arquivo de imagem.");
    }
    if (arquivo.size > 12 * 1024 * 1024) {
      throw new Error("A imagem deve ter no m\xE1ximo 12 MB.");
    }
    const dataUrl = await lerArquivoComoDataUrl(arquivo);
    return redimensionarImagem(dataUrl);
  }
  async function prepararImagemArquivo(arquivo) {
    return prepararImagem(arquivo);
  }

  // demo/js/planner-os-modal.js
  var DESCRICAO_ID = "os-input-descricao";
  var GALERIA_ID = "os-anexos-galeria";
  var osAnexoContextoId = null;
  var anexosSalvos = [];
  var anexosPendentes = [];
  function esc(str) {
    return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function textoPlano(valor) {
    const bruto = String(valor ?? "").trim();
    if (!bruto) return "";
    if (!/<[a-z][\s\S]*>/i.test(bruto)) return bruto;
    const tmp = document.createElement("div");
    tmp.innerHTML = bruto;
    return (tmp.textContent || "").replace(/\s+/g, " ").trim();
  }
  function getToken() {
    return localStorage.getItem("planner_token") || "";
  }
  function getDescricaoEl() {
    return document.getElementById(DESCRICAO_ID);
  }
  function getGaleriaEl() {
    return document.getElementById(GALERIA_ID);
  }
  window.getOsDescricaoValor = function() {
    return getDescricaoEl()?.value.trim() || "";
  };
  window.setOsDescricaoValor = function(valor = "") {
    const el = getDescricaoEl();
    if (el) el.value = textoPlano(valor);
  };
  window.resetOsDescricaoEditor = function() {
    window.setOsDescricaoValor("");
  };
  window.plannerOsModalSetContexto = function(osId = null) {
    osAnexoContextoId = osId ? Number(osId) : null;
  };
  function revogarUrlsPendentes() {
    anexosPendentes.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
  }
  window.resetOsAnexosModal = function() {
    plannerOsModalSetContexto(null);
    revogarUrlsPendentes();
    anexosPendentes = [];
    anexosSalvos = [];
    renderGaleriaAnexos();
  };
  async function fetchAutenticado(url, options = {}) {
    const headers = {
      Authorization: "Bearer " + getToken(),
      Accept: "application/json",
      ...options.headers || {}
    };
    return fetch(url, { ...options, headers, cache: "no-store" });
  }
  async function carregarBlobAutenticado(url) {
    const response = await fetch(url, {
      headers: { Authorization: "Bearer " + getToken() },
      cache: "no-store"
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }
  function renderGaleriaAnexos() {
    const galeria = getGaleriaEl();
    if (!galeria) return;
    const itens = [
      ...anexosSalvos.map((anexo) => ({ tipo: "salvo", ...anexo })),
      ...anexosPendentes.map((anexo) => ({ tipo: "pendente", ...anexo }))
    ];
    if (!itens.length) {
      galeria.innerHTML = '<div class="os-anexos-vazio">Nenhum anexo vinculado a esta OS.</div>';
      return;
    }
    galeria.innerHTML = itens.map((item) => {
      const src = item.previewUrl || item.blobUrl || "";
      const nome = esc(item.nome_arquivo || item.nome || "Imagem");
      const remover = item.tipo === "salvo" ? `onclick="removerAnexoSalvoOs(${item.id})"` : `onclick="removerAnexoPendenteOs('${item.tempId}')"`;
      return `
      <div class="os-anexo-card" data-anexo-tipo="${item.tipo}"${item.url ? ` data-anexo-url="${item.url}"` : ""}>
        <div class="os-anexo-thumb" title="Clique para ampliar">
          ${src ? `<img src="${src}" alt="${nome}">` : '<div class="os-anexo-thumb-loading"><i class="ti ti-loader-2"></i></div>'}
        </div>
        <div class="os-anexo-meta">
          <span class="os-anexo-nome" title="${nome}">${nome}</span>
          ${item.tipo === "pendente" ? '<span class="os-anexo-badge">Novo</span>' : ""}
        </div>
        <button type="button" class="os-anexo-remover" title="Remover anexo" ${remover}>
          <i class="ti ti-x"></i>
        </button>
      </div>`;
    }).join("");
  }
  async function hidratarPreviewsSalvos() {
    for (const anexo of anexosSalvos) {
      if (anexo.blobUrl || !anexo.url) continue;
      anexo.blobUrl = await carregarBlobAutenticado(anexo.url);
    }
    renderGaleriaAnexos();
  }
  window.carregarAnexosOsModal = async function(osId) {
    if (!osId) {
      anexosSalvos = [];
      renderGaleriaAnexos();
      return;
    }
    plannerOsModalSetContexto(osId);
    try {
      const response = await fetchAutenticado(`/api/op-tasks/${osId}/anexos`);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Erro ao carregar anexos.");
      anexosSalvos = (payload.anexos || []).map((anexo) => ({ ...anexo, blobUrl: null }));
      renderGaleriaAnexos();
      await hidratarPreviewsSalvos();
    } catch (error) {
      anexosSalvos = [];
      renderGaleriaAnexos();
      console.error(error);
    }
  };
  async function uploadAnexoApi(osId, arquivo, dataUrl) {
    const mimeMatch = String(dataUrl).match(/^data:(image\/[a-z0-9.+-]+);base64,/i);
    const mimeType = mimeMatch?.[1] || arquivo.type || "image/jpeg";
    const response = await fetchAutenticado(`/api/op-tasks/${osId}/anexos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome_arquivo: arquivo.name || "anexo.jpg",
        mime_type: mimeType,
        conteudo_base64: dataUrl
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.message || "N\xE3o foi poss\xEDvel salvar o anexo.");
    }
    return payload.anexo;
  }
  window.adicionarAnexosDiretoOs = async function(osId, arquivos) {
    if (!osId || !arquivos?.length) return 0;
    let enviados = 0;
    for (const arquivo of arquivos) {
      if (!arquivo?.type?.startsWith("image/")) continue;
      const dataUrl = await prepararImagemArquivo(arquivo);
      await uploadAnexoApi(Number(osId), arquivo, dataUrl);
      enviados += 1;
    }
    if (!enviados) {
      throw new Error("Selecione ao menos uma imagem v\xE1lida.");
    }
    return enviados;
  };
  function vincularBotaoAnexoDetalhe({ btnId, inputId, getOsId, onUploaded }) {
    const btn = document.getElementById(btnId);
    const input = document.getElementById(inputId);
    if (!btn || !input || btn.dataset.boundDetalhe) return;
    btn.dataset.boundDetalhe = "1";
    btn.addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      const osId = getOsId?.();
      const arquivos = [...input.files || []];
      input.value = "";
      if (!osId || !arquivos.length) return;
      btn.disabled = true;
      try {
        await window.adicionarAnexosDiretoOs(osId, arquivos);
        await onUploaded?.(osId);
      } catch (error) {
        alert(error.message || "Erro ao anexar imagem.");
      } finally {
        btn.disabled = false;
      }
    });
  }
  function vincularAnexosDetalheOs() {
    vincularBotaoAnexoDetalhe({
      btnId: "os-detalhe-btn-anexo",
      inputId: "os-detalhe-input-anexo",
      getOsId: () => window.getOsDetalheAtualId?.(),
      onUploaded: (osId) => window.atualizarAnexosDetalheOs?.(osId)
    });
    vincularBotaoAnexoDetalhe({
      btnId: "ordem-os-detalhe-btn-anexo",
      inputId: "ordem-os-detalhe-input-anexo",
      getOsId: () => window.getOrdemOsDetalheAtualId?.(),
      onUploaded: (osId) => window.atualizarAnexosOrdemOs?.(osId)
    });
  }
  async function adicionarArquivos(arquivos) {
    if (!arquivos?.length) return;
    for (const arquivo of arquivos) {
      if (!arquivo?.type?.startsWith("image/")) continue;
      try {
        const dataUrl = await prepararImagemArquivo(arquivo);
        if (osAnexoContextoId) {
          const salvo = await uploadAnexoApi(osAnexoContextoId, arquivo, dataUrl);
          anexosSalvos.unshift({ ...salvo, blobUrl: null });
          const ultimo = anexosSalvos[0];
          ultimo.blobUrl = await carregarBlobAutenticado(ultimo.url);
          renderGaleriaAnexos();
        } else {
          const previewUrl = URL.createObjectURL(arquivo);
          anexosPendentes.push({
            tempId: crypto.randomUUID(),
            nome: arquivo.name || "anexo.jpg",
            arquivo,
            dataUrl,
            previewUrl
          });
          renderGaleriaAnexos();
        }
      } catch (error) {
        alert(error.message || "Erro ao anexar imagem.");
      }
    }
  }
  window.enviarAnexosPendentesOs = async function(osId) {
    if (!osId || !anexosPendentes.length) return;
    for (const item of [...anexosPendentes]) {
      await uploadAnexoApi(osId, item.arquivo, item.dataUrl);
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    }
    anexosPendentes = [];
    await carregarAnexosOsModal(osId);
  };
  window.removerAnexoPendenteOs = function(tempId) {
    const idx = anexosPendentes.findIndex((item) => item.tempId === tempId);
    if (idx < 0) return;
    const [removido] = anexosPendentes.splice(idx, 1);
    if (removido?.previewUrl) URL.revokeObjectURL(removido.previewUrl);
    renderGaleriaAnexos();
  };
  window.excluirAnexoOs = async function(osId, anexoId) {
    if (!osId || !anexoId) return false;
    if (!confirm("Remover este anexo da ordem de servi\xE7o?")) return false;
    const response = await fetchAutenticado(`/api/op-tasks/${osId}/anexos/${anexoId}`, {
      method: "DELETE"
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.message || "N\xE3o foi poss\xEDvel remover o anexo.");
    }
    return true;
  };
  window.removerAnexoSalvoOs = async function(anexoId) {
    if (!osAnexoContextoId) return;
    try {
      const removido = anexosSalvos.find((item) => item.id === anexoId);
      const ok = await window.excluirAnexoOs(osAnexoContextoId, anexoId);
      if (!ok) return;
      if (removido?.blobUrl) URL.revokeObjectURL(removido.blobUrl);
      anexosSalvos = anexosSalvos.filter((item) => item.id !== anexoId);
      renderGaleriaAnexos();
    } catch (error) {
      alert(error.message || "Erro ao remover anexo.");
    }
  };
  function vincularExcluirAnexoDetalhe() {
    if (document.body.dataset.anexoExcluirDetalheBound) return;
    document.body.dataset.anexoExcluirDetalheBound = "1";
    document.addEventListener("click", async (event2) => {
      const btn = event2.target.closest(".os-anexo-detalhe-remover");
      if (!btn) return;
      event2.preventDefault();
      event2.stopPropagation();
      const anexoId = Number(btn.dataset.anexoId);
      const galeriaKanban = document.getElementById("os-detalhe-anexos-galeria");
      const galeriaOrdem = document.getElementById("ordem-os-detalhe-anexos-galeria");
      let osId = null;
      let atualizar = null;
      if (galeriaKanban?.contains(btn)) {
        osId = window.getOsDetalheAtualId?.();
        atualizar = () => window.atualizarAnexosDetalheOs?.(osId);
      } else if (galeriaOrdem?.contains(btn)) {
        osId = window.getOrdemOsDetalheAtualId?.();
        atualizar = () => window.atualizarAnexosOrdemOs?.(osId);
      }
      if (!osId || !anexoId) return;
      btn.disabled = true;
      try {
        const ok = await window.excluirAnexoOs(osId, anexoId);
        if (ok) await atualizar?.();
      } catch (error) {
        alert(error.message || "Erro ao remover anexo.");
      } finally {
        btn.disabled = false;
      }
    });
  }
  function vincularAnexoOsModal() {
    const btnAnexo = document.getElementById("os-btn-anexo");
    const inputAnexo = document.getElementById("os-input-anexo");
    if (!btnAnexo || !inputAnexo || btnAnexo.dataset.bound) return;
    btnAnexo.dataset.bound = "1";
    btnAnexo.addEventListener("click", () => inputAnexo.click());
    inputAnexo.addEventListener("change", () => {
      const arquivos = [...inputAnexo.files || []];
      inputAnexo.value = "";
      adicionarArquivos(arquivos);
    });
  }
  var osTecnicosCatalogo = [];
  var osTecnicosSelecionados = [];
  function getOsTecnicosTagsEl() {
    return document.getElementById("os-tecnicos-tags");
  }
  function getOsTecnicosDropdownEl() {
    return document.getElementById("os-tecnicos-dropdown");
  }
  function renderOsTecnicosTags() {
    const tags = getOsTecnicosTagsEl();
    if (!tags) return;
    if (!osTecnicosSelecionados.length) {
      tags.innerHTML = '<span id="os-tecnicos-placeholder" style="color:var(--gray-400);font-size:13px">Selecione...</span>';
      return;
    }
    tags.innerHTML = osTecnicosSelecionados.map((tec) => `
    <span style="background:#eef2ff;color:#0c447c;font-size:11px;font-weight:500;padding:3px 8px;border-radius:20px;display:inline-flex;align-items:center;gap:4px">
      ${esc(tec.nome)}
      <i class="ti ti-x" style="font-size:10px;cursor:pointer" data-os-tecnico-remover="${esc(String(tec.id))}"></i>
    </span>`).join("");
  }
  function renderOsTecnicosDropdown() {
    const dropdown = getOsTecnicosDropdownEl();
    if (!dropdown) return;
    if (!osTecnicosCatalogo.length) {
      dropdown.innerHTML = '<div style="padding:8px 12px;font-size:13px;color:var(--gray-400)">Nenhum t\xE9cnico dispon\xEDvel</div>';
      return;
    }
    dropdown.innerHTML = osTecnicosCatalogo.map((tec) => {
      const jaSelecionado = osTecnicosSelecionados.some((item) => item.id === tec.id);
      const estilo = jaSelecionado ? "padding:8px 12px;font-size:13px;color:var(--gray-400);cursor:default" : "padding:8px 12px;cursor:pointer;font-size:13px;color:var(--gray-950)";
      const acao = jaSelecionado ? "" : `data-os-tecnico-add="${tec.id}"`;
      return `<div style="${estilo}" ${acao}>${esc(tec.nome)}</div>`;
    }).join("");
  }
  async function buscarTecnicosOsModal(regiao) {
    const url = regiao ? `/api/tecnicos?regiao=${encodeURIComponent(regiao)}` : "/api/tecnicos";
    const response = await fetchAutenticado(url);
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  }
  window.resetOsTecnicosModal = function() {
    osTecnicosSelecionados = [];
    renderOsTecnicosTags();
    const dropdown = getOsTecnicosDropdownEl();
    if (dropdown) dropdown.style.display = "none";
  };
  window.getOsTecnicosValor = function() {
    return osTecnicosSelecionados.map((tec) => tec.nome).join(", ");
  };
  window.setOsTecnicosValor = function(valor = "") {
    const nomes = String(valor || "").split(",").map((nome) => nome.trim()).filter(Boolean);
    osTecnicosSelecionados = nomes.map((nome) => {
      const cadastrado = osTecnicosCatalogo.find((tec) => tec.nome === nome);
      return cadastrado ? { id: cadastrado.id, nome: cadastrado.nome } : { id: `legacy-${nome}`, nome };
    });
    renderOsTecnicosTags();
  };
  window.carregarTecnicosOsModal = async function(regiao = null) {
    let tecnicos = await buscarTecnicosOsModal(regiao);
    if (regiao && tecnicos.length === 0) {
      tecnicos = await buscarTecnicosOsModal(null);
    }
    osTecnicosCatalogo = tecnicos;
    renderOsTecnicosDropdown();
    renderOsTecnicosTags();
  };
  window.toggleOsTecnicosDropdown = function() {
    const dropdown = getOsTecnicosDropdownEl();
    if (!dropdown) return;
    dropdown.style.display = dropdown.style.display === "none" ? "block" : "none";
  };
  function vincularOsTecnicosModal() {
    const wrap = document.getElementById("os-tecnicos-wrap");
    if (!wrap || wrap.dataset.bound) return;
    wrap.dataset.bound = "1";
    wrap.addEventListener("click", (event2) => {
      const addBtn = event2.target.closest("[data-os-tecnico-add]");
      if (addBtn) {
        event2.stopPropagation();
        const id = Number(addBtn.dataset.osTecnicoAdd);
        const cadastro = osTecnicosCatalogo.find((tec) => tec.id === id);
        const nome = cadastro?.nome || "";
        if (!nome || osTecnicosSelecionados.some((tec) => tec.id === id)) return;
        osTecnicosSelecionados.push({ id, nome });
        renderOsTecnicosTags();
        renderOsTecnicosDropdown();
        getOsTecnicosDropdownEl().style.display = "none";
        return;
      }
      const removerBtn = event2.target.closest("[data-os-tecnico-remover]");
      if (removerBtn) {
        event2.stopPropagation();
        const id = removerBtn.dataset.osTecnicoRemover;
        osTecnicosSelecionados = osTecnicosSelecionados.filter((tec) => String(tec.id) !== String(id));
        renderOsTecnicosTags();
        renderOsTecnicosDropdown();
      }
    });
    document.addEventListener("click", (event2) => {
      const dropdown = getOsTecnicosDropdownEl();
      if (!dropdown || dropdown.style.display === "none") return;
      if (wrap.contains(event2.target)) return;
      dropdown.style.display = "none";
    });
  }
  function iniciar() {
    vincularAnexoOsModal();
    vincularOsTecnicosModal();
    vincularAnexosDetalheOs();
    vincularExcluirAnexoDetalhe();
    renderGaleriaAnexos();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }

  // demo/__m1.js
  (async () => {
    let draggedId = null;
    let draggedStatus = null;
    let wasDragged = false;
    const certificacoesMap = {};
    let filtrosAtivos = {};
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    const offsetMap = { "Pendente": 0, "Em andamento": 0, "Valida\xE7\xE3o": 0, "Precisa de adequa\xE7\xE3o": 0, "Conclu\xEDdo": 0 };
    const limitMap = { "Pendente": 10, "Em andamento": 10, "Valida\xE7\xE3o": 10, "Precisa de adequa\xE7\xE3o": 10, "Conclu\xEDdo": 50 };
    const colIdMap = { "Pendente": "pendente", "Em andamento": "andamento", "Valida\xE7\xE3o": "validacao", "Precisa de adequa\xE7\xE3o": "adequacao", "Conclu\xEDdo": "concluido" };
    async function carregarMais(status) {
      const limit = limitMap[status];
      offsetMap[status] += limit;
      const novos = await buscarColuna(status, limit, offsetMap[status], filtrosAtivos);
      const colId = colIdMap[status];
      const col = document.getElementById(`col-${colId}`);
      novos.forEach((r) => {
        col.insertAdjacentHTML("beforeend", renderCard(r));
        certificacoesMap[r.id] = r;
      });
      document.getElementById(`count-${colId}`).textContent = col.querySelectorAll(".kcard").length;
      if (novos.length < limit) document.getElementById(`mais-${colId}`).style.display = "none";
      document.getElementById(`menos-${colId}`).style.display = "block";
    }
    window.carregarMais = carregarMais;
    async function verMenos(status) {
      const colId = colIdMap[status];
      const col = document.getElementById(`col-${colId}`);
      col.querySelectorAll(".kcard").forEach((card, index) => {
        if (index >= 10) card.remove();
      });
      offsetMap[status] = 0;
      document.getElementById(`count-${colId}`).textContent = col.querySelectorAll(".kcard").length;
      document.getElementById(`menos-${colId}`).style.display = "none";
      document.getElementById(`mais-${colId}`).style.display = "block";
    }
    window.verMenos = verMenos;
    function toggleColuna(btn) {
      const col = btn.closest(".kcol");
      const collapsed = col.classList.toggle("collapsed");
      btn.title = collapsed ? "Expandir coluna" : "Minimizar coluna";
      btn.setAttribute("aria-label", collapsed ? "Expandir coluna" : "Minimizar coluna");
    }
    window.toggleColuna = toggleColuna;
    function esc2(valor) {
      if (valor == null || valor === "") return "\u2014";
      return String(valor).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function formatarData(valor) {
      if (!valor) return "\u2014";
      const data = new Date(valor);
      if (isNaN(data.getTime())) return esc2(valor);
      return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    }
    function badgePrioridade(prioridade) {
      const nivel = prioridade?.toLowerCase();
      const cls = nivel === "alta" ? "b-alta" : nivel === "baixa" ? "b-baixa" : "b-media";
      return `<span class="badge ${cls}">${esc2(prioridade || "M\xE9dia")}</span>`;
    }
    function badgeStatus(status) {
      const exibicao = status === "Backlog" || status === "Criada" ? "Pendente" : status === "Conclu\xEDda" || status === "Finalizada" || status === "Finalizado" ? "Conclu\xEDdo" : status || "\u2014";
      const mapa = {
        "Pendente": "d-blue",
        "Em andamento": "d-amber",
        "Valida\xE7\xE3o": "d-purple",
        "Precisa de adequa\xE7\xE3o": "d-red",
        "Conclu\xEDdo": "d-green"
      };
      const dot = mapa[exibicao] || "d-blue";
      return `<span class="badge" style="display:inline-flex;align-items:center;gap:5px;background:var(--gray-100);color:var(--gray-700)"><span class="dot ${dot}"></span>${esc2(exibicao)}</span>`;
    }
    function formatarPrazo(valor) {
      if (!valor) return "";
      const data = new Date(valor);
      if (isNaN(data.getTime())) return valor;
      return data.toLocaleDateString("pt-BR");
    }
    function badgeRegiao(regiao) {
      const cls = regiao && regiao.toLowerCase().includes("norte") ? "b-regiao-norte" : "b-regiao-centro";
      return `<span class="badge ${cls}">${esc2(regiao || "Sem regi\xE3o")}</span>`;
    }
    function campoDetalhe(label, valor, span = 1, id = "") {
      const spanClass = span === 3 ? " span-3" : span === 2 ? " span-2" : "";
      const idAttr = id ? `id="${id}"` : "";
      return `
    <div class="detail-field${spanClass}">
      <span class="detail-label">${label}</span>
      <div class="detail-value" ${idAttr}>${valor || "\u2014"}</div>
    </div>`;
    }
    async function buscarColuna(status, limit, offset = 0, filtros = {}) {
      const token = localStorage.getItem("planner_token");
      const params = new URLSearchParams({ status, limit, offset });
      Object.entries(filtros).forEach(([chave, valor]) => {
        if (valor != null && String(valor).trim() !== "") params.set(chave, valor);
      });
      const response = await fetch(`/api/certificacao-postes?${params}`, {
        headers: { "Authorization": "Bearer " + token, "Accept": "application/json" },
        cache: "no-store"
      });
      const data = await response.json();
      if (!response.ok) {
        console.error("Erro ao carregar certifica\xE7\xF5es:", data.message || response.status);
        return [];
      }
      const lista = Array.isArray(data.certificacaoPostes) ? data.certificacaoPostes : [];
      return window.plannerFiltrarExcluidas ? window.plannerFiltrarExcluidas(lista) : lista;
    }
    async function carregarCertificacoes(filtros) {
      const gen = window.plannerBeginReload?.() ?? 0;
      const filtrosEfetivos = filtros !== void 0 ? filtros : window.obterFiltrosFormulario ? window.obterFiltrosFormulario() : {};
      filtrosAtivos = window.filtrosParaApi ? window.filtrosParaApi(filtrosEfetivos) : filtrosEfetivos;
      Object.keys(offsetMap).forEach((k) => offsetMap[k] = 0);
      const [pendentes, andamento, validacao, adequacao, concluidos] = await Promise.all([
        buscarColuna("Pendente", 10, 0, filtrosAtivos),
        buscarColuna("Em andamento", 10, 0, filtrosAtivos),
        buscarColuna("Valida\xE7\xE3o", 10, 0, filtrosAtivos),
        buscarColuna("Precisa de adequa\xE7\xE3o", 10, 0, filtrosAtivos),
        buscarColuna("Conclu\xEDdo", 50, 0, filtrosAtivos)
      ]);
      const todos = [...pendentes, ...andamento, ...validacao, ...adequacao, ...concluidos];
      if (window.plannerIsReloadCurrent && !window.plannerIsReloadCurrent(gen)) return;
      window.plannerLimparTombstonesConfirmadas?.(todos.map((r) => r.id));
      Object.keys(certificacoesMap).forEach((k) => delete certificacoesMap[k]);
      todos.forEach((r) => {
        certificacoesMap[r.id] = r;
      });
      document.getElementById("col-pendente").innerHTML = pendentes.map(renderCard).join("");
      document.getElementById("col-andamento").innerHTML = andamento.map(renderCard).join("");
      document.getElementById("col-validacao").innerHTML = validacao.map(renderCard).join("");
      document.getElementById("col-adequacao").innerHTML = adequacao.map(renderCard).join("");
      document.getElementById("col-concluido").innerHTML = concluidos.map(renderCard).join("");
      document.getElementById("count-pendente").textContent = pendentes.length;
      document.getElementById("count-andamento").textContent = andamento.length;
      document.getElementById("count-validacao").textContent = validacao.length;
      document.getElementById("count-adequacao").textContent = adequacao.length;
      document.getElementById("count-concluido").textContent = concluidos.length;
      document.getElementById("total-certificacoes").textContent = todos.length;
      ["pendente", "andamento", "validacao", "adequacao", "concluido"].forEach((colId) => {
        document.getElementById(`menos-${colId}`).style.display = "none";
      });
      document.getElementById("mais-pendente").style.display = pendentes.length === 10 ? "block" : "none";
      document.getElementById("mais-andamento").style.display = andamento.length === 10 ? "block" : "none";
      document.getElementById("mais-validacao").style.display = validacao.length === 10 ? "block" : "none";
      document.getElementById("mais-adequacao").style.display = adequacao.length === 10 ? "block" : "none";
      document.getElementById("mais-concluido").style.display = concluidos.length === 50 ? "block" : "none";
    }
    window.carregarCertificacoes = carregarCertificacoes;
    function renderCard(r) {
      const prioridadeClass = r.prioridade?.toLowerCase() === "alta" ? "b-alta" : r.prioridade?.toLowerCase() === "baixa" ? "b-baixa" : "b-media";
      const regiaoClass = r.regiao && r.regiao.toLowerCase().includes("norte") ? "b-regiao-norte" : "b-regiao-centro";
      const statusKanban = r.status_kanban || r.status;
      return `
    <div class="kcard"
      data-id="${r.id}"
      data-status="${statusKanban}"
      draggable="true"
      ondragstart="iniciarArrasto(event, ${r.id})">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span class="kcard-code" style="font-size:11px">${esc2(r.taskCode || "S/C")}</span>
        <span class="badge ${prioridadeClass}">${esc2(r.prioridade || "M\xE9dia")}</span>
      </div>
      <div class="kcard-title">${esc2(r.titulo || "Certifica\xE7\xE3o")}</div>
      <div class="kcard-foot" style="margin-top:6px">
        <span class="badge ${regiaoClass}">${esc2(r.regiao || "Sem regi\xE3o")}</span>
        ${r.prazo ? `<span style="font-size:10px;color:var(--gray-500);margin-left:auto">${formatarPrazo(r.prazo)}</span>` : ""}
      </div>
    </div>`;
    }
    function renderDetalhe(r) {
      const titulo = r.titulo || "Certifica\xE7\xE3o de Postes";
      const codigo = r.taskCode || "";
      document.getElementById("detalhe-titulo").textContent = titulo;
      document.getElementById("detalhe-subtitulo").textContent = codigo ? `C\xF3digo: ${codigo}` : "";
      document.getElementById("detalhe-conteudo").innerHTML = `
      <div style="display:flex;flex-direction:column;gap:16px" class="detail-enter">
        <div class="detail-badges">
          ${badgeStatus(r.status_exibicao || r.status)}
          ${badgePrioridade(r.prioridade)}
          ${badgeRegiao(r.regiao)}
        </div>
        <div class="detail-grid-2">
          ${campoDetalhe("T\xEDtulo / Notifica\xE7\xE3o", esc2(titulo), 1, "campo-titulo")}
          ${campoDetalhe("N\xFAmero da OS (ERP)", esc2(r.numero_os), 1, "campo-numero-os")}
        </div>
        <div class="detail-grid-2">
          ${campoDetalhe("Regi\xE3o", esc2(r.regiao), 1, "campo-regiao")}
          ${campoDetalhe("Prazo", r.prazo ? formatarPrazo(r.prazo) : "\u2014", 1, "campo-prazo")}
        </div>
        <div class="detail-grid-2">
          ${campoDetalhe("T\xE9cnico(s) respons\xE1vel(is)", esc2(r.responsavel), 1, "campo-tecnicos")}
          ${campoDetalhe("Prioridade", esc2(r.prioridade), 1, "campo-prioridade")}
        </div>
        <div class="detail-field span-2">
          <span class="detail-label">Descri\xE7\xE3o</span>
          <div class="detail-value" id="campo-descricao" style="white-space:pre-wrap;min-height:72px">${esc2(r.descricao || "\u2014")}</div>
        </div>
        <div class="detail-grid-2">
          ${campoDetalhe("Status", esc2(r.status_exibicao || r.status), 1, "campo-status")}
          ${campoDetalhe("Criado em", formatarData(r.criadaEm))}
        </div>
        <div class="detail-field">
          <span class="detail-label">C\xF3digo da tarefa</span>
          <div style="display:flex;align-items:center;gap:6px">
            <div class="detail-value" id="campo-taskcode" style="flex:1">${esc2(codigo) || "\u2014"}</div>
            <button onclick="puxarId()" title="Copiar c\xF3digo"
              style="flex-shrink:0;height:38px;padding:0 10px;border:1px solid var(--gray-200);border-radius:var(--radius-sm);background:var(--white);color:var(--gray-500);cursor:pointer;font-size:14px;display:flex;align-items:center">
              <i class="ti ti-copy"></i>
            </button>
          </div>
        </div>
      </div>`;
      document.getElementById("detalhe-conteudo").dataset.id = r.id;
      document.getElementById("detalhe-conteudo").dataset.regiao = r.regiao || "";
      document.getElementById("detalhe-conteudo").dataset.responsavel = r.responsavel || "";
      document.getElementById("detalhe-conteudo").dataset.prazo = r.prazo ? String(r.prazo).slice(0, 10) : "";
      carregarOS(r.id);
    }
    function puxarId() {
      const codigo = document.getElementById("campo-taskcode")?.textContent?.trim();
      if (!codigo || codigo === "\u2014") return;
      navigator.clipboard.writeText(codigo);
      const btn = event.currentTarget;
      btn.innerHTML = '<i class="ti ti-check"></i>';
      btn.style.color = "#16a34a";
      btn.style.borderColor = "#16a34a";
      setTimeout(() => {
        btn.innerHTML = '<i class="ti ti-copy"></i>';
        btn.style.color = "var(--gray-500)";
        btn.style.borderColor = "var(--gray-200)";
      }, 1500);
    }
    window.puxarId = puxarId;
    function renderDetalheLoading() {
      document.getElementById("detalhe-titulo").textContent = "Carregando...";
      document.getElementById("detalhe-subtitulo").textContent = "";
      document.getElementById("detalhe-conteudo").innerHTML = `
      <div class="detail-loading detail-enter">
        <i class="ti ti-loader"></i> Buscando informa\xE7\xF5es...
      </div>`;
    }
    function renderDetalheErro(mensagem) {
      document.getElementById("detalhe-titulo").textContent = "Erro ao carregar";
      document.getElementById("detalhe-subtitulo").textContent = "";
      document.getElementById("detalhe-conteudo").innerHTML = `<div class="detail-error detail-enter">${esc2(mensagem)}</div>`;
    }
    async function abrirDetalhe(id) {
      document.getElementById("detalhe-overlay").classList.add("open");
      trocarAba("detalhes");
      renderDetalheLoading();
      const token = localStorage.getItem("planner_token");
      try {
        const response = await fetch(`/api/certificacao-postes/${id}`, {
          headers: { "Authorization": "Bearer " + token, "Accept": "application/json" }
        });
        const data = await response.json();
        if (!response.ok) {
          renderDetalheErro(data.message || "N\xE3o foi poss\xEDvel carregar.");
          return;
        }
        renderDetalhe(data.certificacaoPostes || data);
      } catch {
        renderDetalheErro("Erro de conex\xE3o.");
      }
    }
    window.abrirDetalhe = abrirDetalhe;
    function atualizarContadores() {
      ["pendente", "andamento", "validacao", "adequacao", "concluido"].forEach((col) => {
        const body = document.getElementById(`col-${col}`);
        if (!body) return;
        document.getElementById(`count-${col}`).textContent = body.querySelectorAll(".kcard").length;
      });
    }
    function limparDragOver() {
      document.querySelectorAll(".kcol-body").forEach((el) => {
        el.classList.remove("drag-over", "drag-bloqueado");
      });
    }
    async function moverCertificacao(id, novoStatus, colDestino) {
      const card = document.querySelector(`.kcard[data-id="${id}"]`);
      const colOrigem = card?.closest(".kcol-body");
      const statusAnterior = card?.dataset.status;
      if (card) {
        card.dataset.status = novoStatus;
        colDestino.appendChild(card);
        atualizarContadores();
      }
      const token = localStorage.getItem("planner_token");
      const response = await fetch(`/api/certificacao-postes/${id}`, {
        method: "PUT",
        headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ status: novoStatus })
      });
      if (!response.ok) {
        if (card && colOrigem && statusAnterior) {
          card.dataset.status = statusAnterior;
          colOrigem.appendChild(card);
          atualizarContadores();
        }
        const erro = await response.json();
        if (response.status === 422) alert(erro.message || "N\xE3o foi poss\xEDvel mover o card.");
        return;
      }
      if (certificacoesMap[id]) certificacoesMap[id].status = novoStatus;
    }
    function initKanbanDragDrop() {
      const kanban = document.querySelector(".kanban-cols");
      if (!kanban || kanban.dataset.dragInit) return;
      kanban.dataset.dragInit = "1";
      kanban.addEventListener("click", (e) => {
        if (wasDragged) {
          wasDragged = false;
          return;
        }
        const card = e.target.closest(".kcard");
        if (card) abrirDetalhe(card.dataset.id);
      });
      if (isTouchDevice) return;
      kanban.addEventListener("dragstart", (e) => {
        const card = e.target.closest(".kcard");
        if (!card) return;
        draggedId = card.dataset.id;
        draggedStatus = card.dataset.status;
        wasDragged = false;
        card.classList.add("kcard-dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", draggedId);
      });
      kanban.addEventListener("drag", () => {
        wasDragged = true;
      });
      kanban.addEventListener("dragend", (e) => {
        const card = e.target.closest(".kcard");
        if (card) card.classList.remove("kcard-dragging");
        limparDragOver();
        setTimeout(() => {
          draggedId = null;
          draggedStatus = null;
        }, 0);
      });
      kanban.addEventListener("dragover", (e) => {
        const col = e.target.closest(".kcol-body");
        if (!col || !draggedId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        document.querySelectorAll(".kcol-body").forEach((el) => {
          el.classList.toggle("drag-over", el === col);
          el.classList.remove("drag-bloqueado");
        });
      });
      kanban.addEventListener("drop", async (e) => {
        e.preventDefault();
        const col = e.target.closest(".kcol-body");
        if (!col || !draggedId) return;
        limparDragOver();
        const novoStatus = col.dataset.status;
        if (novoStatus === draggedStatus) return;
        await moverCertificacao(draggedId, novoStatus, col);
      });
    }
    window.iniciarArrasto = function(event2, id) {
      draggedId = String(id);
      const card = event2.target.closest(".kcard");
      if (card) draggedStatus = card.dataset.status;
    };
    initKanbanDragDrop();
    carregarCertificacoes();
    carregarTecnicos(null, "filtro-tecnico");
    window.carregarTecnicosOsModal?.();
  })();
})();
