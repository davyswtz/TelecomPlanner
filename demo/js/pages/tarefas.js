(() => {
  // demo/js/planner-descricao-editor.js
  var ALLOWED_TAGS = /* @__PURE__ */ new Set(["P", "BR", "DIV", "IMG"]);
  function escHtml(texto) {
    return String(texto ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function pareceHtml(valor) {
    return /<img[\s>]/i.test(valor) || /<\/(p|div|br)\s*>/i.test(valor) || /<br\s*\/?>/i.test(valor);
  }
  function sanitizeDescricaoHtml(html) {
    if (!html) return "";
    const doc = new DOMParser().parseFromString(String(html), "text/html");
    function limparNo(no) {
      const filhos = [...no.childNodes];
      for (const filho of filhos) {
        if (filho.nodeType !== Node.ELEMENT_NODE) continue;
        if (!ALLOWED_TAGS.has(filho.tagName)) {
          while (filho.firstChild) no.insertBefore(filho.firstChild, filho);
          no.removeChild(filho);
          continue;
        }
        if (filho.tagName === "IMG") {
          const src = filho.getAttribute("src") || "";
          if (!/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src)) {
            no.removeChild(filho);
            continue;
          }
          [...filho.attributes].forEach((attr) => {
            if (attr.name !== "src") filho.removeAttribute(attr.name);
          });
          filho.setAttribute("alt", "Imagem");
        } else {
          [...filho.attributes].forEach((attr) => filho.removeAttribute(attr.name));
        }
        limparNo(filho);
      }
    }
    limparNo(doc.body);
    return doc.body.innerHTML.trim();
  }
  function renderDescricaoView(valor) {
    if (valor == null || String(valor).trim() === "") return "\u2014";
    const bruto = String(valor).trim();
    const html = pareceHtml(bruto) ? sanitizeDescricaoHtml(bruto) : escHtml(bruto).replace(/\r?\n/g, "<br>");
    const soTexto = html.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ").trim();
    if (!soTexto && !html.includes("<img")) return "\u2014";
    return `<div class="descricao-view-shell"><div class="descricao-view">${html}</div></div>`;
  }
  function createDescricaoEditorMarkup(placeholder = "Detalhes da tarefa (opcional)", { compact = false } = {}) {
    const toolbar = compact ? "" : `
        <div class="descricao-editor-toolbar">
          <div class="descricao-toolbar-left">
            <button type="button" class="descricao-btn-anexo" title="Selecionar imagem do computador">
              <i class="ti ti-photo-plus"></i>
              <span>Anexar imagem</span>
            </button>
            <input type="file" class="descricao-input-anexo" accept="image/*" hidden />
          </div>
        </div>`;
    return `
    <div class="descricao-editor-wrap${compact ? " descricao-editor-wrap--compact" : ""}" data-descricao-editor>
      <div class="descricao-editor-shell">
        ${toolbar}
        <div class="descricao-editor-body">
          <div
            class="descricao-editor"
            contenteditable="true"
            role="textbox"
            aria-multiline="true"
            data-placeholder="${escHtml(placeholder)}"
          ></div>
        </div>
      </div>
    </div>`;
  }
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
  function inserirImagemNoEditor(editor, dataUrl) {
    editor.focus();
    const img = document.createElement("img");
    img.src = dataUrl;
    img.alt = "Imagem";
    img.className = "descricao-img-inline";
    const sel = window.getSelection();
    if (sel?.rangeCount) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(img);
      range.setStartAfter(img);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      editor.appendChild(img);
    }
    editor.appendChild(document.createElement("br"));
  }
  function vincularEditor(wrap) {
    if (!wrap || wrap.dataset.bound) return wrap;
    wrap.dataset.bound = "1";
    const shell = wrap.querySelector(".descricao-editor-shell");
    const editor = wrap.querySelector(".descricao-editor");
    const btnAnexo = wrap.querySelector(".descricao-btn-anexo");
    const inputAnexo = wrap.querySelector(".descricao-input-anexo");
    if (!editor) return wrap;
    async function adicionarImagem(arquivo) {
      try {
        const dataUrl = await prepararImagem(arquivo);
        inserirImagemNoEditor(editor, dataUrl);
      } catch (err) {
        alert(err.message || "Erro ao adicionar imagem.");
      }
    }
    btnAnexo?.addEventListener("click", () => inputAnexo?.click());
    inputAnexo?.addEventListener("change", () => {
      const arquivo = inputAnexo.files?.[0];
      inputAnexo.value = "";
      if (arquivo) adicionarImagem(arquivo);
    });
    editor.addEventListener("focus", () => shell?.classList.add("is-focused"));
    editor.addEventListener("blur", () => shell?.classList.remove("is-focused"));
    editor.addEventListener("paste", (event) => {
      const itens = event.clipboardData?.items;
      if (!itens) return;
      for (const item of itens) {
        if (!item.type.startsWith("image/")) continue;
        event.preventDefault();
        const arquivo = item.getAsFile();
        if (arquivo) adicionarImagem(arquivo);
        return;
      }
    });
    shell?.addEventListener("dragenter", (event) => {
      if (![...event.dataTransfer?.types || []].includes("Files")) return;
      event.preventDefault();
    });
    shell?.addEventListener("dragleave", (event) => {
      if (![...event.dataTransfer?.types || []].includes("Files")) return;
    });
    shell?.addEventListener("dragover", (event) => {
      if ([...event.dataTransfer?.types || []].includes("Files")) {
        event.preventDefault();
      }
    });
    shell?.addEventListener("drop", (event) => {
      const arquivo = [...event.dataTransfer?.files || []].find((f) => f.type.startsWith("image/"));
      if (!arquivo) return;
      event.preventDefault();
      adicionarImagem(arquivo);
    });
    return wrap;
  }
  function mountDescricaoEditor(container, { html = "", placeholder, compact = false } = {}) {
    if (!container) return null;
    container.innerHTML = createDescricaoEditorMarkup(placeholder, { compact });
    const wrap = container.querySelector("[data-descricao-editor]");
    vincularEditor(wrap);
    const editor = wrap?.querySelector(".descricao-editor");
    if (editor) {
      const conteudo = html ? pareceHtml(html) ? sanitizeDescricaoHtml(html) : escHtml(html).replace(/\r?\n/g, "<br>") : "";
      editor.innerHTML = conteudo;
    }
    return wrap;
  }
  function getDescricaoEditorValue(wrapOrContainer) {
    const wrap = wrapOrContainer?.matches?.("[data-descricao-editor]") ? wrapOrContainer : wrapOrContainer?.querySelector?.("[data-descricao-editor]");
    const editor = wrap?.querySelector(".descricao-editor");
    if (!editor) return "";
    const html = sanitizeDescricaoHtml(editor.innerHTML);
    const texto = html.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ").trim();
    if (!texto && !html.includes("<img")) return "";
    return html;
  }
  async function prepararImagemArquivo(arquivo) {
    return prepararImagem(arquivo);
  }
  function resetDescricaoEditor(container) {
    mountDescricaoEditor(container, { html: "", compact: container?.dataset?.compact === "1" });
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
  async function postUrl(url, data) {
    const token = getToken2();
    const response = await fetch("/api/" + url, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Accept": "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });
    const payload = await parseJsonResponse(response);
    if (!response.ok) {
      throw new Error(extrairErro(payload));
    }
    return payload;
  }
  async function putUrl(url, data) {
    const token = getToken2();
    const response = await fetch("/api/" + url, {
      method: "PUT",
      headers: {
        "Authorization": "Bearer " + token,
        "Accept": "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });
    const payload = await parseJsonResponse(response);
    if (!response.ok) {
      throw new Error(extrairErro(payload));
    }
    return payload;
  }
  async function destroyUrl(url) {
    const token = getToken2();
    const response = await fetch("/api/" + url, {
      method: "DELETE",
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

  // demo/js/modules/opTask.js
  async function listarTarefas(opts = {}) {
    const params = new URLSearchParams();
    if (opts.limit) params.set("limit", String(opts.limit));
    if (opts.categoria) params.set("categoria", opts.categoria);
    if (opts.minhas) params.set("minhas", "1");
    const qs = params.toString();
    return getUrl("op-tasks" + (qs ? "?" + qs : ""));
  }
  async function criarTarefa(dados) {
    return postUrl("op-tasks", dados);
  }
  async function atualizarTarefa(id, dados) {
    return putUrl("op-tasks/" + id, dados);
  }
  async function deletarTarefa(id) {
    return destroyUrl("op-tasks/" + id);
  }

  // demo/__m1.js
  (async () => {
    let tarefasMap = {};
    let usuariosSistema = [];
    let responsaveisCriar = [];
    let prioridadeSelecionada = "M\xE9dia";
    let prioridadeEdicao = "M\xE9dia";
    const NIVEIS_PRIORIDADE = ["Baixa", "M\xE9dia", "Alta"];
    const colunasPorStatus = {
      "Criada": "col-criada",
      "Em andamento": "col-andamento",
      "Conclu\xEDda": "col-concluida",
      "Finalizar": "col-finalizar",
      "Finalizada": "col-finalizar"
    };
    const colunasKanban = ["col-criada", "col-andamento", "col-concluida", "col-finalizar"];
    let draggedId = null;
    let draggedStatus = null;
    let wasDragged = false;
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    function normalizarStatus(status) {
      if (status === "Finalizada") return "Finalizar";
      if (status === "Impedimento") return "Em andamento";
      return status || "Criada";
    }
    function esc2(valor) {
      if (valor == null || valor === "") return "";
      return String(valor).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    function formatarPrazo(valor) {
      if (!valor) return "";
      const data = new Date(valor);
      if (isNaN(data.getTime())) return valor;
      return data.toLocaleDateString("pt-BR");
    }
    function formatarData(valor) {
      if (!valor) return "\u2014";
      const data = new Date(valor);
      if (isNaN(data.getTime())) return valor;
      return data.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }
    function prazoParaInput(valor) {
      if (!valor) return "";
      const data = new Date(valor);
      if (isNaN(data.getTime())) return "";
      return data.toISOString().slice(0, 10);
    }
    function badgePrioridade(prioridade) {
      const nivel = prioridade?.toLowerCase();
      const cls = nivel === "alta" ? "b-alta" : nivel === "baixa" ? "b-baixa" : "b-media";
      return `<span class="badge ${cls}">${esc2(prioridade || "M\xE9dia")}</span>`;
    }
    function atualizarBotoesPrioridade(container, nivelAtivo) {
      window.plannerAtualizarBotoesPrioridade?.(container, nivelAtivo);
    }
    function htmlBotoesPrioridade(nivelAtivo, onclickFn) {
      return window.plannerHtmlBotoesPrioridade?.(nivelAtivo, onclickFn) || "";
    }
    window.selecionarPrioridadeCriar = function(btn, nivel) {
      prioridadeSelecionada = nivel;
      atualizarBotoesPrioridade(document.getElementById("prioridade-criar-wrap"), nivel);
    };
    window.selecionarPrioridadeEdicao = function(btn, nivel) {
      prioridadeEdicao = nivel;
      atualizarBotoesPrioridade(document.getElementById("campo-prioridade"), nivel);
    };
    function badgeStatus(status) {
      const normalizado = normalizarStatus(status);
      const mapa = {
        "Criada": "b-aberta",
        "Em andamento": "b-media",
        "Conclu\xEDda": "b-media",
        "Finalizar": "b-baixa"
      };
      return `<span class="badge ${mapa[normalizado] || "b-cat-gen"}">${esc2(normalizado) || "\u2014"}</span>`;
    }
    function campoDescricaoDetalhe(label, valor, id = "campo-descricao") {
      return `
      <div class="detail-field span-3">
        <span class="detail-label">${label}</span>
        <div class="detail-value descricao-field" id="${id}">${renderDescricaoView(valor)}</div>
      </div>`;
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
    function parseResponsaveis(valor) {
      if (!valor) return [];
      return String(valor).split(",").map((item) => item.trim()).filter(Boolean).filter((item, index, lista) => lista.indexOf(item) === index);
    }
    function serializarResponsaveis(lista) {
      return parseResponsaveis(lista.join(", ")).join(", ");
    }
    function renderResponsaveisTags(containerId, selecionados, onRemove) {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      if (!selecionados.length) {
        wrap.innerHTML = '<span class="responsaveis-empty">Nenhum respons\xE1vel selecionado.</span>';
        return;
      }
      wrap.innerHTML = selecionados.map((username) => `
      <span class="responsavel-tag" data-username="${esc2(username)}">
        ${esc2(username)}
        <button type="button" title="Remover" onclick="${onRemove}('${esc2(username)}')">
          <i class="ti ti-x"></i>
        </button>
      </span>
    `).join("");
    }
    function atualizarSelectResponsaveisDisponiveis(selectId, selecionados) {
      const select = document.getElementById(selectId);
      if (!select) return;
      const opcoes = usuariosSistema.filter((u) => !selecionados.includes(u.username)).map((u) => `<option value="${esc2(u.username)}">${esc2(u.username)}</option>`).join("");
      select.innerHTML = `<option value="">Adicionar respons\xE1vel...</option>${opcoes}`;
      select.value = "";
    }
    window.adicionarResponsavelCriar = function(username) {
      if (!username || responsaveisCriar.includes(username)) return;
      responsaveisCriar.push(username);
      renderResponsaveisTags("responsaveis-tags-criar", responsaveisCriar, "removerResponsavelCriar");
      atualizarSelectResponsaveisDisponiveis("input-responsavel", responsaveisCriar);
    };
    window.removerResponsavelCriar = function(username) {
      responsaveisCriar = responsaveisCriar.filter((item) => item !== username);
      renderResponsaveisTags("responsaveis-tags-criar", responsaveisCriar, "removerResponsavelCriar");
      atualizarSelectResponsaveisDisponiveis("input-responsavel", responsaveisCriar);
    };
    window.adicionarResponsavelEdicao = function(username) {
      if (!username) return;
      const wrap = document.getElementById("responsaveis-tags-edicao");
      if (!wrap) return;
      const atuais = Array.from(wrap.querySelectorAll(".responsavel-tag")).map((el) => el.dataset.username || "").filter(Boolean);
      if (atuais.includes(username)) return;
      atuais.push(username);
      renderResponsaveisTags("responsaveis-tags-edicao", atuais, "removerResponsavelEdicao");
      atualizarSelectResponsaveisDisponiveis("select-responsavel-edicao", atuais);
    };
    window.removerResponsavelEdicao = function(username) {
      const wrap = document.getElementById("responsaveis-tags-edicao");
      if (!wrap) return;
      const atuais = Array.from(wrap.querySelectorAll(".responsavel-tag")).map((el) => el.dataset.username || "").filter((item) => item && item !== username);
      renderResponsaveisTags("responsaveis-tags-edicao", atuais, "removerResponsavelEdicao");
      atualizarSelectResponsaveisDisponiveis("select-responsavel-edicao", atuais);
    };
    function obterResponsaveisEdicao() {
      const wrap = document.getElementById("responsaveis-tags-edicao");
      if (!wrap) return [];
      return Array.from(wrap.querySelectorAll(".responsavel-tag")).map((el) => el.dataset.username || "").filter(Boolean);
    }
    function montarCampoResponsaveisEdicao(valorAtual) {
      const selecionados = parseResponsaveis(valorAtual);
      const opcoes = usuariosSistema.filter((u) => !selecionados.includes(u.username)).map((u) => `<option value="${esc2(u.username)}">${esc2(u.username)}</option>`).join("");
      return `
      <div class="responsaveis-wrap">
        <div class="responsaveis-tags" id="responsaveis-tags-edicao"></div>
        <select id="select-responsavel-edicao" class="tarefa-input" style="height:38px"
          onchange="adicionarResponsavelEdicao(this.value)">
          <option value="">Adicionar respons\xE1vel...</option>
          ${opcoes}
        </select>
      </div>`;
    }
    function textoResponsavel(responsavel) {
      const lista = parseResponsaveis(responsavel);
      if (!lista.length) return "N\xE3o tem respons\xE1vel pela tarefa";
      return esc2(lista.join(", "));
    }
    function badgeResponsaveis(responsavel) {
      const lista = parseResponsaveis(responsavel);
      if (!lista.length) {
        return '<span style="font-size:10px;color:var(--gray-400)">Sem respons\xE1vel</span>';
      }
      if (lista.length <= 2) {
        return lista.map((item) => `<span class="badge b-regiao-centro">${esc2(item)}</span>`).join("");
      }
      return `<span class="badge b-regiao-centro">${esc2(lista[0])}</span><span class="badge b-regiao-centro">+${lista.length - 1}</span>`;
    }
    function renderCard(t) {
      return `
      <div class="kcard" data-id="${t.id}" data-status="${esc2(normalizarStatus(t.status))}" draggable="true">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <span class="kcard-code">${esc2(t.taskCode || "S/C")}</span>
          ${t.prazo ? `<span style="font-size:10px;color:var(--gray-500)">${formatarPrazo(t.prazo)}</span>` : ""}
        </div>
        <div class="kcard-title">${esc2(t.titulo)}</div>
        <div class="kcard-foot" style="margin-top:6px">
          <span class="badge b-cat-gen">Tarefa</span>
          ${badgePrioridade(t.prioridade)}
          ${badgeResponsaveis(t.responsavel)}
        </div>
      </div>`;
    }
    function limparDragOver() {
      document.querySelectorAll(".kcol-body").forEach((el) => {
        el.classList.remove("drag-over", "drag-bloqueado");
      });
    }
    function podeMoverParaStatus() {
      return true;
    }
    async function moverTarefa(id, novoStatus, colDestino) {
      const alvo = String(id);
      const card = document.querySelector(`.kcard[data-id="${CSS.escape(alvo)}"]`);
      const colOrigem = card?.closest(".kcol-body");
      const statusAnterior = card?.dataset.status;
      if (card) {
        card.dataset.status = novoStatus;
        colDestino.appendChild(card);
        atualizarContadores();
      }
      try {
        const resultado = await atualizarTarefa(alvo, { status: novoStatus, categoria: "tarefas" });
        const tarefa = resultado.opTask || resultado.tarefa || resultado;
        if (window.plannerEstaExcluida?.(alvo)) return;
        tarefasMap[alvo] = tarefa;
        if (card) {
          card.dataset.status = normalizarStatus(tarefa.status);
        }
        window.plannerSyncTarefa?.(tarefa);
        await window.plannerAposMutacaoLocal?.();
      } catch (err) {
        if (card && colOrigem && statusAnterior) {
          card.dataset.status = statusAnterior;
          colOrigem.appendChild(card);
          atualizarContadores();
        }
        alert(err.message || "Erro ao mover tarefa.");
      }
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
        if (card?.dataset.id) abrirDetalhe(card.dataset.id);
      });
      if (isTouchDevice) return;
      kanban.addEventListener("dragstart", (e) => {
        const card = e.target.closest(".kcard");
        if (!card) return;
        draggedId = card.dataset.id;
        draggedStatus = normalizarStatus(card.dataset.status);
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
        const novoStatus = col.dataset.status;
        const permitido = podeMoverParaStatus(draggedId, novoStatus);
        e.preventDefault();
        e.dataTransfer.dropEffect = permitido ? "move" : "none";
        document.querySelectorAll(".kcol-body").forEach((el) => {
          const alvo = el === col;
          el.classList.toggle("drag-over", alvo && permitido);
          el.classList.toggle("drag-bloqueado", alvo && !permitido);
        });
      });
      kanban.addEventListener("drop", async (e) => {
        e.preventDefault();
        const col = e.target.closest(".kcol-body");
        if (!col || !draggedId) return;
        limparDragOver();
        const novoStatus = col.dataset.status;
        if (normalizarStatus(novoStatus) === normalizarStatus(draggedStatus)) return;
        if (!podeMoverParaStatus(draggedId, novoStatus)) return;
        await moverTarefa(draggedId, novoStatus, col);
      });
    }
    function atualizarContadores() {
      const statuses = ["Criada", "Em andamento", "Conclu\xEDda", "Finalizar"];
      let total = 0;
      statuses.forEach((status) => {
        const colId = colunasPorStatus[status];
        const qtd = document.getElementById(colId).querySelectorAll(".kcard").length;
        document.getElementById(colId.replace("col-", "count-")).textContent = qtd;
        total += qtd;
      });
      document.getElementById("total-tarefas").textContent = total;
    }
    function renderKanban(tarefas) {
      Object.keys(tarefasMap).forEach((k) => delete tarefasMap[k]);
      colunasKanban.forEach((id) => {
        document.getElementById(id).innerHTML = "";
      });
      tarefas.forEach(adicionarCardTarefa);
    }
    function adicionarCardTarefa(tarefa) {
      if (!tarefa?.id) return;
      if (tarefa.categoria && tarefa.categoria !== "tarefas") return;
      if (window.plannerEstaExcluida?.(tarefa.id)) return;
      tarefasMap[tarefa.id] = tarefa;
      document.querySelectorAll(`.kcard[data-id="${CSS.escape(String(tarefa.id))}"]`).forEach((card) => card.remove());
      const status = normalizarStatus(tarefa.status);
      const colId = colunasPorStatus[status] || colunasPorStatus["Criada"];
      const col = document.getElementById(colId);
      if (!col) return;
      col.insertAdjacentHTML("afterbegin", renderCard(tarefa));
      atualizarContadores();
    }
    async function carregarTarefas() {
      const gen = window.plannerBeginReload?.() ?? 0;
      try {
        const tarefas = await listarTarefas({ categoria: "tarefas", limit: 500 });
        if (window.plannerIsReloadCurrent && !window.plannerIsReloadCurrent(gen)) return;
        const lista = Array.isArray(tarefas) ? tarefas : [];
        const filtradas = window.plannerFiltrarExcluidas ? window.plannerFiltrarExcluidas(lista) : lista;
        renderKanban(filtradas);
        window.plannerPurgarCardsExcluidos?.();
      } catch (err) {
        console.error(err);
      }
    }
    window.carregarTarefas = carregarTarefas;
    window.adicionarCardTarefa = adicionarCardTarefa;
    async function carregarUsuariosSistema() {
      const token = localStorage.getItem("planner_token");
      const response = await fetch("/api/usuarios/opcoes", {
        headers: { "Authorization": "Bearer " + token, "Accept": "application/json" },
        cache: "no-store"
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Erro ao carregar usu\xE1rios.");
      usuariosSistema = (data.usuarios || []).filter((u) => u.funcao !== "tecnico");
      atualizarSelectResponsavelCriar();
    }
    function atualizarSelectResponsavel(selectId = "input-responsavel") {
      if (selectId === "input-responsavel") {
        atualizarSelectResponsaveisDisponiveis(selectId, responsaveisCriar);
        return;
      }
      const select = document.getElementById(selectId);
      if (!select) return;
      const valorAtual = select.value;
      select.innerHTML = '<option value="">Adicionar respons\xE1vel...</option>' + usuariosSistema.map((u) => `<option value="${esc2(u.username)}">${esc2(u.username)}</option>`).join("");
      if (usuariosSistema.some((u) => u.username === valorAtual)) {
        select.value = valorAtual;
      }
    }
    function resetBotoesDetalhe() {
      document.getElementById("btn-excluir").style.display = "";
      document.getElementById("btn-editar").style.display = "";
      document.getElementById("btn-salvar").style.display = "none";
      document.getElementById("btn-cancelar").style.display = "none";
    }
    function renderDetalhe(t) {
      document.getElementById("detalhe-titulo").textContent = t.titulo || "Tarefa";
      document.getElementById("detalhe-subtitulo").textContent = t.taskCode ? `C\xF3digo: ${t.taskCode}` : "";
      document.getElementById("detalhe-conteudo").innerHTML = `
      <div style="display:flex;flex-direction:column;gap:16px" class="detail-enter">
        <div class="detail-badges">
          ${badgeStatus(t.status)}
          <span class="badge b-cat-gen">Tarefa</span>
          ${badgePrioridade(t.prioridade)}
        </div>
        <div class="detail-grid-2">
          ${campoDetalhe("T\xEDtulo", esc2(t.titulo), 1, "campo-titulo")}
          ${campoDetalhe("Respons\xE1veis", textoResponsavel(t.responsavel), 1, "campo-responsavel")}
        </div>
        <div class="detail-grid">
          ${campoDescricaoDetalhe("Descri\xE7\xE3o", t.descricao)}
        </div>
        <div class="detail-grid-2">
          ${campoDetalhe("Prazo", t.prazo ? formatarPrazo(t.prazo) : "\u2014", 1, "campo-prazo")}
          ${campoDetalhe("Criado em", formatarData(t.criadaEm))}
        </div>
        <div class="detail-grid-2">
          ${campoDetalhe("Prioridade", esc2(t.prioridade || "M\xE9dia"), 1, "campo-prioridade")}
          <div class="detail-field">
            <span class="detail-label">Atualizado em</span>
            <div class="detail-value">${formatarData(t.updated_at)}</div>
          </div>
        </div>
        <div class="detail-grid-2">
          <div class="detail-field">
            <span class="detail-label">C\xF3digo da tarefa</span>
            <div class="detail-value">${esc2(t.taskCode) || "\u2014"}</div>
          </div>
        </div>
      </div>`;
      document.getElementById("detalhe-conteudo").dataset.id = t.id;
    }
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
      resetBotoesDetalhe();
      renderDetalheLoading();
      const token = localStorage.getItem("planner_token");
      try {
        const response = await fetch(`/api/op-tasks/${id}`, {
          headers: { "Authorization": "Bearer " + token, "Accept": "application/json" },
          cache: "no-store"
        });
        const data = await response.json();
        if (!response.ok) {
          renderDetalheErro(data.message || "N\xE3o foi poss\xEDvel carregar.");
          return;
        }
        const tarefa = data.opTask || data.tarefa || data;
        if (tarefa.categoria && tarefa.categoria !== "tarefas") {
          renderDetalheErro("Tarefa n\xE3o encontrada.");
          return;
        }
        tarefasMap[tarefa.id] = tarefa;
        renderDetalhe(tarefa);
      } catch {
        renderDetalheErro("Erro de conex\xE3o.");
      }
    }
    function fecharDetalhe() {
      fecharConfirmacaoExclusao();
      document.getElementById("detalhe-overlay").classList.remove("open");
      resetBotoesDetalhe();
    }
    async function ativarEdicao() {
      if (!usuariosSistema.length) {
        try {
          await carregarUsuariosSistema();
        } catch (err) {
          alert(err.message || "N\xE3o foi poss\xEDvel carregar os usu\xE1rios.");
          return;
        }
      }
      window.plannerDetalheEdicao?.mostrarBotoesEdicao?.();
      document.getElementById("btn-excluir").style.display = "none";
      document.getElementById("btn-editar").style.display = "none";
      document.getElementById("btn-salvar").style.display = "flex";
      document.getElementById("btn-cancelar").style.display = "flex";
      const id = document.getElementById("detalhe-conteudo")?.dataset?.id;
      const tarefa = id ? tarefasMap[id] : null;
      const tituloEl = document.getElementById("campo-titulo");
      if (tituloEl) {
        const valor = tarefa?.titulo ?? tituloEl.textContent.trim();
        tituloEl.textContent = valor === "\u2014" ? "" : valor;
        window.plannerDetalheEdicao.ativarCampos([{ id: "campo-titulo", tipo: "text" }]);
      }
      const descEl = document.getElementById("campo-descricao");
      if (descEl) {
        const html = tarefa?.descricao || "";
        descEl.className = "detail-value descricao-field";
        mountDescricaoEditor(descEl, { html, placeholder: "Detalhes da tarefa (opcional)" });
      }
      const respEl = document.getElementById("campo-responsavel");
      if (respEl) {
        const bruto = tarefa?.responsavel || "";
        respEl.innerHTML = montarCampoResponsaveisEdicao(bruto);
        renderResponsaveisTags(
          "responsaveis-tags-edicao",
          parseResponsaveis(bruto),
          "removerResponsavelEdicao"
        );
      }
      const prazoEl = document.getElementById("campo-prazo");
      if (prazoEl) {
        const valor = prazoParaInput(tarefa?.prazo) || "";
        prazoEl.textContent = valor || "\u2014";
        window.plannerDetalheEdicao.ativarCampos([{ id: "campo-prazo", tipo: "date" }]);
      }
      const prioEl = document.getElementById("campo-prioridade");
      if (prioEl) {
        prioridadeEdicao = tarefa?.prioridade || "M\xE9dia";
        prioEl.innerHTML = `<div class="prioridade-wrap">${htmlBotoesPrioridade(prioridadeEdicao, "selecionarPrioridadeEdicao")}</div>`;
      }
    }
    async function salvarEdicao() {
      const id = document.getElementById("detalhe-conteudo")?.dataset?.id;
      if (!id) return;
      const titulo = document.querySelector("#campo-titulo input")?.value?.trim() || "";
      const responsavel = serializarResponsaveis(obterResponsaveisEdicao());
      const descricao = getDescricaoEditorValue(document.getElementById("campo-descricao")) || "";
      const prazo = document.querySelector("#campo-prazo input")?.value || "";
      if (!titulo) {
        alert("Informe o t\xEDtulo da tarefa.");
        return;
      }
      const btn = document.getElementById("btn-salvar");
      if (btn) btn.disabled = true;
      const dados = { titulo, descricao, responsavel, prioridade: prioridadeEdicao };
      if (prazo) dados.prazo = prazo;
      else dados.prazo = null;
      try {
        const resultado = await atualizarTarefa(id, dados);
        const tarefa = resultado.opTask || resultado.tarefa || resultado;
        tarefasMap[tarefa.id] = tarefa;
        fecharDetalhe();
        if (!window.plannerEstaExcluida?.(id)) {
          adicionarCardTarefa(tarefa);
          window.plannerSyncTarefa?.(tarefa);
        }
        await window.plannerAposMutacaoLocal?.();
      } catch (err) {
        console.error("Erro ao salvar tarefa:", err);
        alert(err.message || "Erro ao salvar altera\xE7\xF5es.");
      } finally {
        if (btn) btn.disabled = false;
      }
    }
    function cancelarEdicao() {
      const id = document.getElementById("detalhe-conteudo")?.dataset?.id;
      resetBotoesDetalhe();
      if (id) abrirDetalhe(id);
    }
    function abrirConfirmacaoExclusao() {
      const titulo = document.getElementById("detalhe-titulo")?.textContent?.trim() || "esta tarefa";
      document.getElementById("confirm-excluir-text").textContent = `Tem certeza que deseja excluir "${titulo}"? Esta a\xE7\xE3o n\xE3o pode ser desfeita.`;
      document.getElementById("confirm-excluir-overlay").classList.add("open");
    }
    function fecharConfirmacaoExclusao() {
      document.getElementById("confirm-excluir-overlay")?.classList.remove("open");
    }
    async function confirmarExclusaoTarefa() {
      const id = document.getElementById("detalhe-conteudo")?.dataset?.id;
      if (!id) return;
      const btn = document.getElementById("btn-confirmar-excluir");
      btn.disabled = true;
      window.plannerPausarPolling?.(3e4);
      window.plannerMarcarExcluida?.(id);
      window.plannerRemoverCardKanban?.(id);
      window.plannerInvalidateReloads?.();
      try {
        await deletarTarefa(id);
        window.plannerConfirmarExclusaoServidor?.(id);
        fecharConfirmacaoExclusao();
        fecharDetalhe();
        delete tarefasMap[id];
        window.plannerSyncExclusaoTarefa?.(id);
        window.plannerPausarPolling?.(12e4);
        await window.plannerNotifyLocalMutation?.();
      } catch (err) {
        window.plannerDesmarcarExcluida?.(id);
        await carregarTarefas();
        alert(err.message || "Erro ao excluir tarefa.");
      } finally {
        btn.disabled = false;
      }
    }
    window.abrirDetalhe = abrirDetalhe;
    window.fecharDetalhe = fecharDetalhe;
    window.ativarEdicao = ativarEdicao;
    window.salvarEdicao = salvarEdicao;
    window.cancelarEdicao = cancelarEdicao;
    window.abrirConfirmacaoExclusao = abrirConfirmacaoExclusao;
    window.fecharConfirmacaoExclusao = fecharConfirmacaoExclusao;
    window.confirmarExclusaoTarefa = confirmarExclusaoTarefa;
    function atualizarSelectResponsavelCriar() {
      atualizarSelectResponsavel("input-responsavel");
    }
    function limparFormulario() {
      document.getElementById("input-titulo").value = "";
      resetDescricaoEditor(document.getElementById("input-descricao-wrap"));
      responsaveisCriar = [];
      renderResponsaveisTags("responsaveis-tags-criar", responsaveisCriar, "removerResponsavelCriar");
      atualizarSelectResponsaveisDisponiveis("input-responsavel", responsaveisCriar);
      document.getElementById("input-prazo").value = "";
      prioridadeSelecionada = "M\xE9dia";
      atualizarBotoesPrioridade(document.getElementById("prioridade-criar-wrap"), "M\xE9dia");
    }
    window.abrirModal = async function() {
      limparFormulario();
      try {
        await carregarUsuariosSistema();
      } catch (err) {
        alert(err.message || "N\xE3o foi poss\xEDvel carregar os usu\xE1rios.");
        return;
      }
      document.getElementById("modal-overlay").classList.add("open");
      setTimeout(() => document.getElementById("input-titulo").focus(), 0);
    };
    window.fecharModal = function() {
      document.getElementById("modal-overlay").classList.remove("open");
    };
    window.criarTarefa = async function() {
      const titulo = document.getElementById("input-titulo").value.trim();
      const responsavel = serializarResponsaveis(responsaveisCriar);
      const prazo = document.getElementById("input-prazo").value;
      if (!titulo) {
        alert("Informe o t\xEDtulo da tarefa.");
        return;
      }
      const btn = document.getElementById("btn-criar-tarefa");
      btn.disabled = true;
      const dados = {
        titulo,
        descricao: getDescricaoEditorValue(document.getElementById("input-descricao-wrap")),
        responsavel,
        prioridade: prioridadeSelecionada,
        categoria: "tarefas",
        status: "Criada"
      };
      if (prazo) {
        dados.prazo = prazo;
      }
      try {
        const tarefa = await criarTarefa(dados);
        fecharModal();
        adicionarCardTarefa(tarefa);
        window.plannerSyncTarefa?.(tarefa);
      } catch (err) {
        alert(err.message || "Erro ao criar tarefa.");
      } finally {
        btn.disabled = false;
      }
    };
    function toggleColuna(btn) {
      const col = btn.closest(".kcol");
      const collapsed = col.classList.toggle("collapsed");
      btn.title = collapsed ? "Expandir coluna" : "Minimizar coluna";
      btn.setAttribute("aria-label", collapsed ? "Expandir coluna" : "Minimizar coluna");
    }
    window.toggleColuna = toggleColuna;
    window.carregarMais = function() {
    };
    window.verMenos = function() {
    };
    document.addEventListener("keydown", function(e) {
      if (e.key !== "Escape") return;
      if (document.getElementById("confirm-excluir-overlay")?.classList.contains("open")) {
        fecharConfirmacaoExclusao();
        return;
      }
      if (document.getElementById("detalhe-overlay")?.classList.contains("open")) {
        fecharDetalhe();
        return;
      }
      if (document.getElementById("modal-overlay")?.classList.contains("open")) {
        fecharModal();
      }
    });
    initKanbanDragDrop();
    mountDescricaoEditor(document.getElementById("input-descricao-wrap"), {
      placeholder: "Detalhes da tarefa (opcional)"
    });
    carregarTarefas();
  })();
})();
