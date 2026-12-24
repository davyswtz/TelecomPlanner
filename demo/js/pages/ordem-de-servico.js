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
    document.addEventListener("click", async (event) => {
      const btn = event.target.closest(".os-anexo-detalhe-remover");
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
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
    wrap.addEventListener("click", (event) => {
      const addBtn = event.target.closest("[data-os-tecnico-add]");
      if (addBtn) {
        event.stopPropagation();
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
      const removerBtn = event.target.closest("[data-os-tecnico-remover]");
      if (removerBtn) {
        event.stopPropagation();
        const id = removerBtn.dataset.osTecnicoRemover;
        osTecnicosSelecionados = osTecnicosSelecionados.filter((tec) => String(tec.id) !== String(id));
        renderOsTecnicosTags();
        renderOsTecnicosDropdown();
      }
    });
    document.addEventListener("click", (event) => {
      const dropdown = getOsTecnicosDropdownEl();
      if (!dropdown || dropdown.style.display === "none") return;
      if (wrap.contains(event.target)) return;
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

  // demo/js/api/client.js
  function getToken2() {
    return localStorage.getItem("planner_token");
  }
  async function parseJsonResponse(response) {
    return response.json().catch(() => ({}));
  }
  function extrairErro(payload, fallback = "Erro na requisi\xE7\xE3o.") {
    if (payload?.message) return payload.message;
    if (payload?.errors) return Object.values(payload.errors).flat().join(" ");
    return fallback;
  }
  async function getUrl(url) {
    const token = getToken2();
    const response = await fetch("/api/" + url, {
      method: "GET",
      headers: {
        "Authorization": "Bearer " + token,
        "Accept": "application/json"
      },
      cache: "no-store"
    });
    const payload = await parseJsonResponse(response);
    if (!response.ok) {
      throw new Error(extrairErro(payload));
    }
    return payload;
  }

  // demo/__m1.js
  (async () => {
    const PAGE_SIZE = 50;
    const HEATMAP_MONTH = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
    const DIA_SIGLAS = ["D", "S", "T", "Q", "Q", "S", "S"];
    const DIA_ROTULOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "S\xE1b"];
    let offsetAtual = 0;
    let totalLista = 0;
    let debounceTimer = null;
    let filtrosExtraAbertos = false;
    let heatmapTipoAtual = "mensal";
    function esc2(str) {
      if (str == null) return "";
      return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function criarDataLocal(iso) {
      if (!iso) return null;
      const [ano, mes, dia] = String(iso).slice(0, 10).split("-").map(Number);
      if (!ano || !mes || !dia) return null;
      return new Date(ano, mes - 1, dia);
    }
    function hojeIso() {
      const hoje = /* @__PURE__ */ new Date();
      const ano = hoje.getFullYear();
      const mes = String(hoje.getMonth() + 1).padStart(2, "0");
      const dia = String(hoje.getDate()).padStart(2, "0");
      return `${ano}-${mes}-${dia}`;
    }
    function formatarData(valor) {
      if (!valor) return "\u2014";
      const d = criarDataLocal(valor);
      if (!d) return esc2(String(valor).slice(0, 10));
      return d.toLocaleDateString("pt-BR");
    }
    function formatarMesAno(valor) {
      const d = criarDataLocal(`${valor}-01`);
      if (!d) return valor;
      return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    }
    function statusDot(status) {
      const cls = status === "Finalizada" ? "status-dot--finalizada" : status === "Em andamento" ? "status-dot--andamento" : "status-dot--aberta";
      return `<span class="status-dot ${cls}">${esc2(status)}</span>`;
    }
    function obterFiltros() {
      return {
        busca: document.getElementById("filtro-busca").value.trim(),
        regiao: document.getElementById("filtro-regiao").value,
        tecnico: document.getElementById("filtro-tecnico").value,
        status: document.getElementById("filtro-status").value,
        categoriaPai: document.getElementById("filtro-categoria-pai").value,
        prioridade: document.getElementById("filtro-prioridade").value,
        tipoData: document.getElementById("filtro-tipo-data").value,
        dataInicio: document.getElementById("filtro-data-inicio").value,
        dataFim: document.getElementById("filtro-data-fim").value
      };
    }
    function validarPeriodoFiltros(filtros) {
      if (filtros.dataInicio && filtros.dataFim && filtros.dataInicio > filtros.dataFim) {
        document.getElementById("filtro-data-fim").value = filtros.dataInicio;
        filtros.dataFim = filtros.dataInicio;
      }
      return filtros;
    }
    function obterFiltrosParaApi() {
      return validarPeriodoFiltros(obterFiltros());
    }
    function filtrosParaQuery(filtros) {
      const params = new URLSearchParams();
      const ativos = { ...filtros };
      if (!ativos.dataInicio && !ativos.dataFim) {
        delete ativos.tipoData;
      }
      Object.entries(ativos).forEach(([chave, valor]) => {
        if (valor != null && String(valor).trim() !== "") {
          params.set(chave, valor);
        }
      });
      return params.toString();
    }
    function atualizarIndicadorPeriodo(filtros) {
      const el = document.getElementById("filtro-periodo-ativo");
      if (!el) return;
      if (!filtros.dataInicio && !filtros.dataFim) {
        el.classList.remove("visible");
        el.textContent = "";
        return;
      }
      const tipo = filtros.tipoData === "conclusao" ? "conclus\xE3o" : "cria\xE7\xE3o";
      const de = filtros.dataInicio ? formatarData(filtros.dataInicio) : "\u2026";
      const ate = filtros.dataFim ? formatarData(filtros.dataFim) : "\u2026";
      el.textContent = `Per\xEDodo (${tipo}): ${de} \u2013 ${ate}`;
      el.classList.add("visible");
    }
    function percentual(parte, total) {
      if (!total) return 0;
      return parte / total * 100;
    }
    function corHeatmapPorEficiencia(eficiencia) {
      if (eficiencia >= 91) return "os-heatmap-cell--success";
      if (eficiencia >= 71) return "os-heatmap-cell--good";
      if (eficiencia >= 51) return "os-heatmap-cell--alert";
      if (eficiencia >= 31) return "os-heatmap-cell--critical";
      return "os-heatmap-cell--danger";
    }
    function obterEstadoCelulaHeatmap(dataIso, info) {
      const hoje = hojeIso();
      if (!dataIso) {
        return {
          classe: "os-heatmap-cell-empty",
          dia: "",
          valor: "",
          title: ""
        };
      }
      const dia = Number(dataIso.slice(-2));
      if (dataIso >= hoje) {
        return {
          classe: "os-heatmap-cell os-heatmap-cell--future",
          dia,
          valor: "\u2014",
          title: `${formatarData(dataIso)} \xB7 sem dado`
        };
      }
      if (!info || !info.total) {
        return {
          classe: "os-heatmap-cell os-heatmap-cell--nodata",
          dia,
          valor: "0",
          title: `${formatarData(dataIso)} \xB7 sem registros`
        };
      }
      return {
        classe: `os-heatmap-cell ${corHeatmapPorEficiencia(info.eficiencia || 0)}`,
        dia,
        valor: `${Math.round(info.eficiencia || 0)}`,
        title: `${formatarData(dataIso)} \xB7 ${info.finalizadas} finalizadas, ${info.em_andamento} em andamento, ${info.abertas} abertas \xB7 efici\xEAncia ${Number(info.eficiencia || 0).toFixed(1)}`
      };
    }
    function renderHeatmapMensal(payload) {
      const diasPorData = Object.fromEntries((payload.dias || []).map((item) => [item.dia, item]));
      const dataBase = criarDataLocal(`${payload.mes}-01`);
      const ano = dataBase.getFullYear();
      const mes = dataBase.getMonth();
      const totalDias = new Date(ano, mes + 1, 0).getDate();
      const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
      const cabecalho = DIA_ROTULOS.map((dia) => `<div class="os-heatmap-header">${dia}</div>`).join("");
      const celulas = [];
      for (let i = 0; i < primeiroDiaSemana; i += 1) {
        celulas.push('<div class="os-heatmap-cell-empty"></div>');
      }
      for (let dia = 1; dia <= totalDias; dia += 1) {
        const iso = `${payload.mes}-${String(dia).padStart(2, "0")}`;
        const estado = obterEstadoCelulaHeatmap(iso, diasPorData[iso]);
        celulas.push(`
        <div class="${estado.classe}" title="${esc2(estado.title)}">
          <span class="os-heatmap-day">${estado.dia}</span>
          <span class="os-heatmap-score">${estado.valor}</span>
        </div>
      `);
      }
      while (celulas.length % 7 !== 0) {
        celulas.push('<div class="os-heatmap-cell-empty"></div>');
      }
      return `<div class="os-heatmap-grid">${cabecalho}${celulas.join("")}</div>`;
    }
    function obterSemanaReferencia(mesIso) {
      const agora = /* @__PURE__ */ new Date();
      const mesAtual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
      const referencia = mesIso === mesAtual ? new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()) : criarDataLocal(`${mesIso}-01`);
      const inicio = new Date(referencia);
      inicio.setDate(referencia.getDate() - referencia.getDay());
      return inicio;
    }
    function adicionarDias(data, quantidade) {
      const d = new Date(data);
      d.setDate(d.getDate() + quantidade);
      return d;
    }
    function dataParaIso(data) {
      const ano = data.getFullYear();
      const mes = String(data.getMonth() + 1).padStart(2, "0");
      const dia = String(data.getDate()).padStart(2, "0");
      return `${ano}-${mes}-${dia}`;
    }
    function renderHeatmapSemanal(payload) {
      const inicioSemana = obterSemanaReferencia(payload.mes);
      const headers = DIA_SIGLAS.map((sigla) => `<div class="os-heatmap-week-head">${sigla}</div>`).join("");
      const regioes = Array.isArray(payload.regioes) ? payload.regioes : [];
      if (!regioes.length) {
        return '<div class="os-empty">Nenhum registro na semana atual.</div>';
      }
      return `
      <div class="os-heatmap-week">
        <div></div>
        ${headers}
        ${regioes.map((regiao) => {
        const mapaDias = Object.fromEntries((regiao.dias || []).map((item) => [item.dia, item]));
        const blocos = Array.from({ length: 7 }, (_, indice) => {
          const data = adicionarDias(inicioSemana, indice);
          const iso = dataParaIso(data);
          const estado = obterEstadoCelulaHeatmap(iso, mapaDias[iso]);
          return `
              <div class="${estado.classe}" title="${esc2(`${regiao.regiao} \xB7 ${estado.title}`)}">
                <span class="os-heatmap-day">${DIA_SIGLAS[indice]}</span>
                <span class="os-heatmap-score">${estado.valor}</span>
              </div>
            `;
        }).join("");
        return `
            <div class="os-heatmap-week-label" title="${esc2(regiao.regiao)}">${esc2(regiao.regiao)}</div>
            <div class="os-heatmap-week-row">${blocos}</div>
          `;
      }).join("")}
      </div>
    `;
    }
    function atualizarHeatmap(payload) {
      const label = document.getElementById("heatmap-month-label");
      const wrap = document.getElementById("heatmap-content");
      label.innerHTML = `Vis\xE3o de <strong>${formatarMesAno(payload.mes)}</strong>`;
      wrap.innerHTML = payload.tipo === "semanal" ? renderHeatmapSemanal(payload) : renderHeatmapMensal(payload);
    }
    function renderDonut(porPrioridade) {
      const wrap = document.getElementById("donut-wrap");
      const prioridades = {
        Alta: { total: 0, cor: "#ef4444" },
        "M\xE9dia": { total: 0, cor: "#f97316" },
        Baixa: { total: 0, cor: "#22c55e" }
      };
      (porPrioridade || []).forEach((item) => {
        if (prioridades[item.prioridade]) {
          prioridades[item.prioridade].total = Number(item.total || 0);
        }
      });
      const total = Object.values(prioridades).reduce((sum, item) => sum + item.total, 0);
      if (!total) {
        wrap.innerHTML = '<div class="os-donut-empty">Nenhuma OS aberta ou em andamento no per\xEDodo.</div>';
        return;
      }
      let acumulado = 0;
      const gradiente = Object.entries(prioridades).map(([, item]) => {
        const inicio = acumulado;
        acumulado += item.total / total * 360;
        return `${item.cor} ${inicio}deg ${acumulado}deg`;
      }).join(", ");
      wrap.innerHTML = `
      <div class="os-donut-chart" style="background: conic-gradient(${gradiente});">
        <div class="os-donut-center">
          <div class="os-donut-total">${total}</div>
          <div class="os-donut-caption">ativas</div>
        </div>
      </div>
      <div class="os-donut-legend">
        ${Object.entries(prioridades).map(([label, item]) => `
          <div class="os-donut-legend-item">
            <span class="os-donut-legend-dot" style="background:${item.cor}"></span>
            <span>${esc2(label)} <strong>${item.total}</strong></span>
          </div>
        `).join("")}
      </div>
    `;
    }
    function renderTabelaTecnicos(porTecnico) {
      const wrap = document.getElementById("tabela-tecnicos-wrap");
      if (!porTecnico.length) {
        wrap.innerHTML = '<div class="os-empty">Nenhuma OS com os filtros atuais</div>';
        return;
      }
      wrap.innerHTML = `
      <div class="os-tech-list">
        <div class="os-tech-row" style="cursor:default;">
          <div class="os-tech-legend">
            <span><i style="background:#3b82f6"></i>Ab</span>
            <span><i style="background:#eab308"></i>And</span>
            <span><i style="background:#22c55e"></i>Fin</span>
          </div>
          <div></div>
          <div></div>
        </div>
        ${porTecnico.map((row) => `
          <div class="os-tech-row row-tecnico-filter" data-tecnico="${esc2(row.tecnico)}">
            <div>
              <div class="os-tech-name">${esc2(row.tecnico)}</div>
              ${row.regiao ? `<div class="os-tech-reg">${esc2(row.regiao)}</div>` : ""}
            </div>
            <div class="os-tech-bar-wrap">
              <div class="os-tech-bar">
                <span class="os-tech-bar-segment--aberta" style="width:${percentual(row.aberta, row.total)}%"></span>
                <span class="os-tech-bar-segment--andamento" style="width:${percentual(row.em_andamento, row.total)}%"></span>
                <span class="os-tech-bar-segment--finalizada" style="width:${percentual(row.finalizada, row.total)}%"></span>
              </div>
            </div>
            <div class="os-tech-total">${row.total}</div>
          </div>
        `).join("")}
      </div>
    `;
    }
    function renderListaRegioes(porRegiao) {
      const el = document.getElementById("lista-regioes");
      if (!porRegiao.length) {
        el.innerHTML = '<div class="os-empty">\u2014</div>';
        return;
      }
      el.innerHTML = porRegiao.map((r) => `
      <div class="os-mini-item os-mini-item--clickable row-regiao-filter" data-regiao="${esc2(r.regiao)}">
        <span class="os-mini-label">${esc2(r.regiao)}</span>
        <span class="os-mini-count">${r.total}</span>
      </div>
    `).join("");
    }
    function renderListaCategorias(porCategoria) {
      const el = document.getElementById("lista-categorias");
      if (!porCategoria.length) {
        el.innerHTML = '<div class="os-empty">\u2014</div>';
        return;
      }
      el.innerHTML = porCategoria.map((c) => `
      <div class="os-mini-item">
        <span class="os-mini-label">${esc2(c.categoria)}</span>
        <span class="os-mini-count">${c.total}</span>
      </div>
    `).join("");
    }
    function renderTabelaOs(items) {
      const wrap = document.getElementById("tabela-os-wrap");
      if (!items.length) {
        wrap.innerHTML = '<div class="os-empty">Nenhuma ordem de servi\xE7o encontrada</div>';
        return;
      }
      wrap.innerHTML = `
      <table class="os-table">
        <thead>
          <tr>
            <th>OS</th>
            <th>T\xE9cnico</th>
            <th>Status</th>
            <th>Origem</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((os) => `
            <tr data-id="${os.id}" class="os-row-detalhe">
              <td>
                <div class="os-cell-main">${esc2(os.numero_os || os.taskCode || "\u2014")}</div>
                ${os.titulo ? `<div class="os-cell-sub">${esc2(String(os.titulo).replace(/^OS\s*[—\-]\s*/i, ""))}</div>` : ""}
              </td>
              <td>
                <div>${esc2(os.tecnico)}</div>
                ${os.regiao ? `<div class="os-cell-sub">${esc2(os.regiao)}</div>` : ""}
              </td>
              <td>${statusDot(os.status)}</td>
              <td class="os-cell-muted">${esc2(os.categoria_pai_label || "\u2014")}</td>
              <td class="os-cell-muted">${formatarData(os.data_criacao || os.criadaEm)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
    }
    function formatarDataHora(valor) {
      if (!valor) return "\u2014";
      const d = new Date(valor);
      if (isNaN(d)) return esc2(String(valor));
      return d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    }
    function preenchido(valor) {
      if (valor == null || valor === void 0) return false;
      if (typeof valor === "number" && !Number.isNaN(valor)) return true;
      const texto = String(valor).trim();
      return texto !== "" && texto !== "\u2014" && texto !== "-";
    }
    function dataValida(valor) {
      if (!preenchido(valor)) return false;
      const d = new Date(valor);
      return !Number.isNaN(d.getTime());
    }
    function campoDetalhe(label, valor, span = 1) {
      if (!preenchido(valor)) return "";
      const spanClass = span === 3 ? " span-3" : span === 2 ? " span-2" : "";
      return `
      <div class="detail-field${spanClass}">
        <span class="detail-label">${label}</span>
        <div class="detail-value">${valor}</div>
      </div>`;
    }
    function renderDescricaoDetalhe(descricao) {
      const bruto = String(descricao || "").trim();
      if (!bruto) return "";
      const texto = /<[a-z][\s\S]*>/i.test(bruto) ? bruto.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : bruto;
      if (!texto) return "";
      return esc2(texto).replace(/\r?\n/g, "<br>");
    }
    async function carregarBlobAutenticado2(url) {
      const token = localStorage.getItem("planner_token");
      const response = await fetch(url, {
        headers: { Authorization: "Bearer " + token },
        cache: "no-store"
      });
      if (!response.ok) return null;
      const blob = await response.blob();
      return URL.createObjectURL(blob);
    }
    async function montarGaleriaAnexosDetalhe(osId) {
      const token = localStorage.getItem("planner_token");
      const response = await fetch(`/api/op-tasks/${osId}/anexos`, {
        headers: { Authorization: "Bearer " + token, Accept: "application/json" },
        cache: "no-store"
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(payload.anexos) || !payload.anexos.length) {
        return '<div class="os-anexos-vazio">Nenhum anexo vinculado a esta OS.</div>';
      }
      const cards = await Promise.all(payload.anexos.map(async (anexo) => {
        const blobUrl = await carregarBlobAutenticado2(anexo.url);
        if (!blobUrl) return "";
        const nome = esc2(anexo.nome_arquivo || "Imagem");
        return `
        <div class="os-anexo-detalhe-item">
          <button type="button" class="os-anexo-detalhe-card"
            data-anexo-src="${blobUrl}"
            data-anexo-nome="${nome}"
            data-anexo-download="${anexo.url}"
            title="Clique para ampliar">
            <img src="${blobUrl}" alt="${nome}">
          </button>
          <button type="button" class="os-anexo-detalhe-remover" data-anexo-id="${anexo.id}" title="Excluir anexo">
            <i class="ti ti-trash"></i>
          </button>
        </div>`;
      }));
      const conteudo = cards.filter(Boolean).join("");
      return conteudo || '<div class="os-anexos-vazio">Nenhum anexo vinculado a esta OS.</div>';
    }
    async function montarAnexosDetalhe(osId) {
      const galeria = await montarGaleriaAnexosDetalhe(osId);
      return `
      <div class="detail-field span-3" id="ordem-os-detalhe-anexos-wrap" style="margin-top:16px">
        <span class="detail-label">Anexos</span>
        <div class="detail-value" style="min-height:auto;padding:10px">
          <div class="os-anexos-detalhe" id="ordem-os-detalhe-anexos-galeria">${galeria}</div>
        </div>
      </div>`;
    }
    async function atualizarAnexosOrdemOs(osId) {
      const galeria = document.getElementById("ordem-os-detalhe-anexos-galeria");
      if (!galeria) return;
      galeria.innerHTML = '<div class="os-anexos-vazio"><i class="ti ti-loader-2"></i> Atualizando anexos\u2026</div>';
      galeria.innerHTML = await montarGaleriaAnexosDetalhe(osId);
    }
    function renderDetalheLoading() {
      document.getElementById("detalhe-titulo").textContent = "Ordem de servi\xE7o";
      document.getElementById("detalhe-subtitulo").textContent = "Carregando\u2026";
      document.getElementById("detalhe-conteudo").innerHTML = '<div class="os-loading"><i class="ti ti-loader-2"></i> Carregando detalhes\u2026</div>';
    }
    function renderDetalheErro(mensagem) {
      document.getElementById("detalhe-titulo").textContent = "Ordem de servi\xE7o";
      document.getElementById("detalhe-subtitulo").textContent = "Erro";
      document.getElementById("detalhe-conteudo").innerHTML = `<div class="detail-error">${esc2(mensagem)}</div>`;
    }
    async function renderDetalheOs(os) {
      const tituloModal = os.numero_os || os.taskCode || `OS #${os.id}`;
      const setorCto = [os.setor, os.cto].filter((valor) => preenchido(valor)).join(" \xB7 ");
      const regiao = os.regiao || os.tecnico_regiao || "";
      const numeroOs = os.numero_os || os.ordem_servico || "";
      const origemLabel = os.categoria_pai_label || "";
      const origemCompleta = preenchido(os.task_code_pai) ? `${origemLabel} \xB7 ${os.task_code_pai}` : origemLabel;
      const tecnicos = Array.isArray(os.tecnicos) && os.tecnicos.length ? os.tecnicos.map((nome) => esc2(nome)).join(", ") : preenchido(os.tecnico) ? esc2(os.tecnico) : "";
      const dataCriacao = os.criadaEm || os.data_criacao;
      const dataConclusao = os.data_conclusao || os.assinada_em;
      const descricaoHtml = renderDescricaoDetalhe(os.descricao);
      const campos = [
        campoDetalhe("T\xE9cnico(s)", tecnicos),
        campoDetalhe("Status", preenchido(os.status) ? statusDot(os.status) : ""),
        campoDetalhe("Regi\xE3o", preenchido(regiao) ? esc2(regiao) : ""),
        campoDetalhe("N\xFAmero da OS", preenchido(numeroOs) ? esc2(numeroOs) : ""),
        campoDetalhe("C\xF3digo", preenchido(os.taskCode) ? esc2(os.taskCode) : ""),
        campoDetalhe("Prioridade", preenchido(os.prioridade) ? esc2(os.prioridade) : ""),
        campoDetalhe("T\xEDtulo", preenchido(os.titulo) ? esc2(String(os.titulo).replace(/^OS\s*[—\-]\s*/i, "")) : "", 3),
        campoDetalhe("Origem", preenchido(origemCompleta) && origemCompleta !== "Sem v\xEDnculo" ? esc2(origemCompleta) : ""),
        campoDetalhe("Protocolo", preenchido(os.protocolo) ? esc2(os.protocolo) : ""),
        campoDetalhe("Cliente", preenchido(os.nome_cliente) ? esc2(os.nome_cliente) : ""),
        campoDetalhe("Setor / CTO", preenchido(setorCto) ? esc2(setorCto) : "", 2),
        campoDetalhe("Localiza\xE7\xE3o", preenchido(os.localizacao_texto) ? esc2(os.localizacao_texto) : "", 2),
        campoDetalhe("Coordenadas", preenchido(os.coordenadas) ? esc2(os.coordenadas) : ""),
        campoDetalhe("Criada em", dataValida(dataCriacao) ? formatarDataHora(dataCriacao) : ""),
        campoDetalhe("Conclu\xEDda em", dataValida(dataConclusao) ? formatarData(dataConclusao) : ""),
        campoDetalhe("Assinada por", preenchido(os.assinada_por) ? esc2(os.assinada_por) : ""),
        campoDetalhe("Descri\xE7\xE3o", descricaoHtml, 3)
      ].filter(Boolean).join("");
      const anexosHtml = await montarAnexosDetalhe(os.id);
      document.getElementById("detalhe-titulo").textContent = tituloModal;
      document.getElementById("detalhe-subtitulo").textContent = (os.titulo || "").replace(/^OS\s*[—\-]\s*/i, "") || "Ordem de servi\xE7o";
      document.getElementById("detalhe-conteudo").innerHTML = campos || anexosHtml ? `<div class="detail-grid">${campos}${anexosHtml}</div>` : `<div class="detail-grid">${anexosHtml || ""}<div class="os-empty">Nenhum detalhe adicional para esta OS.</div></div>`;
    }
    window.getOrdemOsDetalheAtualId = () => osDetalheAtivaId;
    window.atualizarAnexosOrdemOs = atualizarAnexosOrdemOs;
    function atualizarMetricas(totais) {
      document.getElementById("metric-aberta").textContent = totais.aberta;
      document.getElementById("metric-andamento").textContent = totais.em_andamento;
      document.getElementById("metric-finalizada").textContent = totais.finalizada;
      document.getElementById("metric-tecnicos").textContent = totais.tecnicos;
      document.getElementById("total-tecnicos-label").textContent = `${totais.tecnicos} t\xE9cnicos`;
    }
    function atualizarPaginacao() {
      const inicio = totalLista === 0 ? 0 : offsetAtual + 1;
      const fim = Math.min(offsetAtual + PAGE_SIZE, totalLista);
      document.getElementById("lista-total").textContent = totalLista;
      document.getElementById("lista-paginacao-info").textContent = totalLista ? `${inicio}\u2013${fim} de ${totalLista}` : "Nenhum registro";
      document.getElementById("btn-pag-anterior").disabled = offsetAtual <= 0;
      document.getElementById("btn-pag-proxima").disabled = offsetAtual + PAGE_SIZE >= totalLista;
    }
    async function carregarTecnicosSelect(regiao) {
      const select = document.getElementById("filtro-tecnico");
      const valorAtual = select.value;
      const qs = regiao ? `?regiao=${encodeURIComponent(regiao)}` : "";
      try {
        const tecnicos = await getUrl("tecnicos" + qs);
        select.innerHTML = '<option value="">Todos os t\xE9cnicos</option>' + (Array.isArray(tecnicos) ? tecnicos : []).map(
          (t) => `<option value="${esc2(t.nome)}">${esc2(t.nome)}</option>`
        ).join("");
        if (valorAtual) select.value = valorAtual;
      } catch (e) {
        console.error(e);
      }
    }
    async function carregarHeatmap() {
      const payload = await getUrl(`ordem-servico/heatmap?tipo=${heatmapTipoAtual}&mes=${HEATMAP_MONTH}`);
      atualizarHeatmap(payload);
    }
    async function carregarOrdemServicoDashboard(resetPagina = true) {
      const gen = window.plannerBeginReload?.() ?? 0;
      if (resetPagina) offsetAtual = 0;
      const filtros = obterFiltrosParaApi();
      const qs = filtrosParaQuery(filtros);
      atualizarIndicadorPeriodo(filtros);
      try {
        const [dashboard, lista, heatmap] = await Promise.all([
          getUrl("ordem-servico/dashboard" + (qs ? "?" + qs : "")),
          getUrl(`ordem-servico?limit=${PAGE_SIZE}&offset=${offsetAtual}` + (qs ? "&" + qs : "")),
          getUrl(`ordem-servico/heatmap?tipo=${heatmapTipoAtual}&mes=${HEATMAP_MONTH}`)
        ]);
        if (window.plannerIsReloadCurrent && !window.plannerIsReloadCurrent(gen)) return;
        atualizarMetricas(dashboard.totais);
        renderDonut(dashboard.por_prioridade || []);
        atualizarHeatmap(heatmap);
        renderTabelaTecnicos(dashboard.por_tecnico || []);
        renderListaRegioes(dashboard.por_regiao || []);
        renderListaCategorias(dashboard.por_categoria_pai || []);
        totalLista = lista.total || 0;
        renderTabelaOs(lista.items || []);
        atualizarPaginacao();
      } catch (err) {
        console.error(err);
        document.getElementById("tabela-tecnicos-wrap").innerHTML = '<div class="os-empty" style="color:#dc2626;">Erro ao carregar. Verifique o login.</div>';
        document.getElementById("heatmap-content").innerHTML = '<div class="os-empty" style="color:#dc2626;">N\xE3o foi poss\xEDvel carregar o heatmap.</div>';
        document.getElementById("donut-wrap").innerHTML = '<div class="os-empty" style="color:#dc2626;">N\xE3o foi poss\xEDvel carregar o gr\xE1fico.</div>';
      }
    }
    window.carregarOrdemServicoDashboard = carregarOrdemServicoDashboard;
    window.abrirNovoItem = function() {
      carregarOrdemServicoDashboard(true);
    };
    window.toggleFiltrosExtra = function() {
      filtrosExtraAbertos = !filtrosExtraAbertos;
      document.getElementById("filtros-extra").classList.toggle("open", filtrosExtraAbertos);
      document.getElementById("btn-filtros-extra-label").textContent = filtrosExtraAbertos ? "Menos filtros" : "Mais filtros";
    };
    window.exportarPlanilha = async function() {
      const btn = document.getElementById("btn-exportar-planilha");
      const filtros = obterFiltrosParaApi();
      const qs = filtrosParaQuery(filtros);
      const token = localStorage.getItem("planner_token");
      if (btn) btn.disabled = true;
      try {
        const response = await fetch("/api/ordem-servico/exportar" + (qs ? "?" + qs : ""), {
          headers: { Authorization: "Bearer " + token }
        });
        if (!response.ok) {
          const erro = await response.json().catch(() => ({}));
          throw new Error(erro.message || "N\xE3o foi poss\xEDvel gerar a planilha.");
        }
        const blob = await response.blob();
        const disposition = response.headers.get("Content-Disposition") || "";
        const match = disposition.match(/filename=\"?([^\";]+)\"?/i);
        const nomeArquivo = match?.[1] || `ordens-servico-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx`;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = nomeArquivo;
        link.click();
        URL.revokeObjectURL(link.href);
      } catch (err) {
        console.error(err);
        alert(err.message || "Erro ao exportar planilha.");
      } finally {
        if (btn) btn.disabled = false;
      }
    };
    window.aplicarFiltros = function() {
      const regiao = document.getElementById("filtro-regiao").value;
      carregarTecnicosSelect(regiao).then(() => carregarOrdemServicoDashboard(true));
    };
    window.aplicarFiltrosDebounce = function() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => carregarOrdemServicoDashboard(true), 400);
    };
    window.limparFiltros = function() {
      ["filtro-busca", "filtro-regiao", "filtro-tecnico", "filtro-status", "filtro-categoria-pai", "filtro-prioridade", "filtro-data-inicio", "filtro-data-fim"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });
      document.getElementById("filtro-tipo-data").value = "criacao";
      atualizarIndicadorPeriodo(obterFiltros());
      carregarTecnicosSelect("").then(() => carregarOrdemServicoDashboard(true));
    };
    window.filtrarPorTecnico = function(nome) {
      document.getElementById("filtro-tecnico").value = nome;
      carregarOrdemServicoDashboard(true);
    };
    window.filtrarPorRegiao = function(regiao) {
      if (regiao === "Sem regi\xE3o") return;
      document.getElementById("filtro-regiao").value = regiao;
      aplicarFiltros();
    };
    window.paginaAnterior = function() {
      offsetAtual = Math.max(0, offsetAtual - PAGE_SIZE);
      carregarOrdemServicoDashboard(false);
    };
    window.paginaProxima = function() {
      if (offsetAtual + PAGE_SIZE < totalLista) {
        offsetAtual += PAGE_SIZE;
        carregarOrdemServicoDashboard(false);
      }
    };
    window.abrirDetalhe = async function(id) {
      const overlay = document.getElementById("detalhe-overlay");
      if (!overlay || !id) return;
      osDetalheAtivaId = String(id);
      document.querySelectorAll(".os-table tbody tr.is-active").forEach((row) => {
        row.classList.toggle("is-active", row.dataset.id === osDetalheAtivaId);
      });
      overlay.classList.add("open");
      renderDetalheLoading();
      try {
        const resp = await getUrl("ordem-servico/" + id);
        if (osDetalheAtivaId !== String(id)) return;
        await renderDetalheOs(resp.os || {});
      } catch (e) {
        if (osDetalheAtivaId !== String(id)) return;
        renderDetalheErro(e.message || "N\xE3o foi poss\xEDvel carregar os detalhes.");
      }
    };
    document.getElementById("tabela-os-wrap").addEventListener("click", (e) => {
      const row = e.target.closest(".os-row-detalhe");
      if (!row?.dataset.id) return;
      window.abrirDetalhe(row.dataset.id);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.getElementById("detalhe-overlay")?.classList.contains("open")) {
        window.fecharDetalhe();
      }
    });
    document.getElementById("filtro-regiao").addEventListener("change", () => {
      carregarTecnicosSelect(document.getElementById("filtro-regiao").value);
    });
    document.getElementById("filtro-data-inicio").addEventListener("change", () => {
      atualizarIndicadorPeriodo(obterFiltrosParaApi());
    });
    document.getElementById("filtro-data-fim").addEventListener("change", () => {
      atualizarIndicadorPeriodo(obterFiltrosParaApi());
    });
    document.getElementById("filtro-tipo-data").addEventListener("change", () => {
      atualizarIndicadorPeriodo(obterFiltrosParaApi());
    });
    document.querySelectorAll("[data-heatmap-tipo]").forEach((button) => {
      button.addEventListener("click", async () => {
        const novoTipo = button.dataset.heatmapTipo;
        if (!novoTipo || novoTipo === heatmapTipoAtual) return;
        heatmapTipoAtual = novoTipo;
        document.querySelectorAll("[data-heatmap-tipo]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.heatmapTipo === heatmapTipoAtual);
        });
        document.getElementById("heatmap-content").innerHTML = '<div class="os-loading">Carregando atividade\u2026</div>';
        try {
          await carregarHeatmap();
        } catch (error) {
          console.error(error);
          document.getElementById("heatmap-content").innerHTML = '<div class="os-empty" style="color:#dc2626;">N\xE3o foi poss\xEDvel carregar o heatmap.</div>';
        }
      });
    });
    document.getElementById("tabela-tecnicos-wrap").addEventListener("click", (e) => {
      const row = e.target.closest(".row-tecnico-filter");
      if (row?.dataset.tecnico) filtrarPorTecnico(row.dataset.tecnico);
    });
    document.getElementById("lista-regioes").addEventListener("click", (e) => {
      const row = e.target.closest(".row-regiao-filter");
      if (row?.dataset.regiao && row.dataset.regiao !== "Sem regi\xE3o") filtrarPorRegiao(row.dataset.regiao);
    });
    carregarTecnicosSelect("").then(() => carregarOrdemServicoDashboard(true));
  })();
})();
