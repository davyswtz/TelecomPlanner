(() => {
  // demo/__m0.js
  (async () => {
    let editandoId = null;
    let itens = [];
    let listaTecnicos = [];
    let tecnicosSelecionados = [];
    function token() {
      return localStorage.getItem("planner_token");
    }
    function esc(v) {
      if (v == null || v === "") return "\u2014";
      return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function fmtData(iso) {
      if (!iso) return "\u2014";
      const [y, m, d] = iso.split("-");
      if (!y || !m || !d) return esc(iso);
      return `${d}/${m}/${y}`;
    }
    function labelCategoria(cat) {
      const map = {
        "ordem-servico": "Ordem de servi\xE7o",
        "rompimentos": "Rompimentos",
        "troca-poste": "Troca de poste",
        "troca-etiqueta": "Troca de etiqueta",
        "otimizacao-rede": "Otimiza\xE7\xE3o de rede",
        "atendimento-cliente": "Atendimento",
        "correcao-atenuacao": "Corre\xE7\xE3o de sinal",
        "certificacao-postes": "Certifica\xE7\xE3o",
        "manutencao-corretiva": "Manuten\xE7\xE3o",
        "tarefas": "Tarefas"
      };
      return map[cat] || cat;
    }
    function mostrarErro(msg) {
      const el = document.getElementById("cd-erro");
      el.textContent = msg || "N\xE3o foi poss\xEDvel salvar.";
      el.style.display = "block";
    }
    function statusFinalizado() {
      const s = document.getElementById("cd-status").value.toLowerCase();
      return ["finalizada", "conclu\xEDda", "concluida"].includes(s);
    }
    window.atualizarConclusaoCorrecao = function() {
      const campo = document.getElementById("cd-campo-conclusao");
      campo.style.display = statusFinalizado() ? "" : "none";
    };
    window.atualizarFormCorrecao = function() {
      const registro = document.getElementById("cd-registro").value;
      const hint = document.getElementById("cd-registro-hint");
      const tecnicoHint = document.getElementById("cd-tecnico-hint");
      hint.textContent = registro === "os" ? "O.S. avulsa \u2014 contabilizada para cada t\xE9cnico selecionado." : "Tarefa pai da categoria selecionada.";
      tecnicoHint.textContent = registro === "os" ? "Obrigat\xF3rio na O.S. Cada t\xE9cnico recebe a contagem nos relat\xF3rios." : "Opcional na tarefa. Use apenas t\xE9cnicos j\xE1 cadastrados.";
      const status = document.getElementById("cd-status");
      if (registro === "tarefa") {
        status.innerHTML = "<option>Criada</option><option>Em andamento</option><option>Finalizada</option><option>Conclu\xEDda</option>";
      } else {
        status.innerHTML = "<option>Aberta</option><option>Em andamento</option><option>Finalizada</option><option>Conclu\xEDda</option>";
      }
      atualizarConclusaoCorrecao();
    };
    function parseTecnicos(valor) {
      if (Array.isArray(valor)) {
        return valor.map((item) => String(item).trim()).filter(Boolean).filter((item, index, lista) => lista.indexOf(item) === index);
      }
      if (!valor) return [];
      return String(valor).split(",").map((item) => item.trim()).filter(Boolean).filter((item, index, lista) => lista.indexOf(item) === index);
    }
    function renderTecnicosTags() {
      const wrap = document.getElementById("cd-tecnicos-tags");
      if (!tecnicosSelecionados.length) {
        wrap.innerHTML = '<span class="cd-tecnicos-empty">Nenhum t\xE9cnico selecionado.</span>';
        return;
      }
      wrap.innerHTML = tecnicosSelecionados.map((nome, index) => `
      <span class="cd-tecnico-tag">
        ${esc(nome)}
        <button type="button" title="Remover" onclick="removerTecnicoCorrecaoPorIndice(${index})">
          <i class="ti ti-x"></i>
        </button>
      </span>
    `).join("");
    }
    window.removerTecnicoCorrecaoPorIndice = function(index) {
      tecnicosSelecionados.splice(index, 1);
      renderTecnicosTags();
      atualizarSelectTecnicos();
    };
    function atualizarSelectTecnicos() {
      const select = document.getElementById("cd-tecnico");
      const opcoes = listaTecnicos.filter((t) => !tecnicosSelecionados.includes(t.nome)).map((t) => `<option value="${esc(t.nome)}">${esc(t.nome)}</option>`).join("");
      select.innerHTML = `<option value="">Adicionar t\xE9cnico...</option>${opcoes}`;
      select.value = "";
    }
    window.adicionarTecnicoCorrecao = function(nome) {
      if (!nome || tecnicosSelecionados.includes(nome)) return;
      tecnicosSelecionados.push(nome);
      renderTecnicosTags();
      atualizarSelectTecnicos();
    };
    async function carregarTecnicos() {
      try {
        const res = await fetch("/api/tecnicos", { headers: { Authorization: "Bearer " + token() } });
        const data = await res.json();
        listaTecnicos = Array.isArray(data) ? data : data.tecnicos || data.items || [];
        atualizarSelectTecnicos();
      } catch {
        listaTecnicos = [];
        document.getElementById("cd-tecnico").innerHTML = '<option value="">Erro ao carregar t\xE9cnicos</option>';
      }
    }
    function limparForm() {
      editandoId = null;
      document.getElementById("cd-categoria").value = "rompimentos";
      document.getElementById("cd-registro").value = "os";
      document.getElementById("cd-titulo").value = "";
      tecnicosSelecionados = [];
      renderTecnicosTags();
      atualizarSelectTecnicos();
      document.getElementById("cd-regiao").value = "";
      document.getElementById("cd-status").value = "Aberta";
      document.getElementById("cd-prioridade").value = "M\xE9dia";
      document.getElementById("cd-data-criacao").value = "";
      document.getElementById("cd-data-conclusao").value = "";
      document.getElementById("cd-descricao").value = "";
      document.getElementById("cd-erro").style.display = "none";
      document.getElementById("cd-modal-titulo").textContent = "Novo registro";
      document.getElementById("cd-modal-subtitulo").textContent = "Tarefa ou O.S. com datas personalizadas";
      document.getElementById("btn-salvar-correcao").innerHTML = '<i class="ti ti-device-floppy" style="font-size:14px"></i> Salvar';
      atualizarFormCorrecao();
    }
    window.abrirModalCorrecao = function() {
      limparForm();
      document.getElementById("modal-correcao").classList.add("open");
    };
    window.fecharModalCorrecao = function() {
      document.getElementById("modal-correcao").classList.remove("open");
    };
    window.editarCorrecao = function(id) {
      const item = itens.find((i) => i.id === id);
      if (!item) return;
      editandoId = id;
      document.getElementById("cd-categoria").value = item.categoria || "rompimentos";
      document.getElementById("cd-registro").value = item.registro || item.tipo || "os";
      atualizarFormCorrecao();
      document.getElementById("cd-titulo").value = item.titulo || "";
      tecnicosSelecionados = parseTecnicos(item.tecnicos || item.tecnico);
      renderTecnicosTags();
      atualizarSelectTecnicos();
      document.getElementById("cd-regiao").value = item.regiao || "";
      document.getElementById("cd-status").value = item.status || "Aberta";
      document.getElementById("cd-prioridade").value = item.prioridade || "M\xE9dia";
      document.getElementById("cd-data-criacao").value = item.data_criacao || "";
      document.getElementById("cd-data-conclusao").value = item.data_conclusao || "";
      document.getElementById("cd-descricao").value = item.descricao || "";
      document.getElementById("cd-modal-titulo").textContent = "Editar registro";
      document.getElementById("cd-modal-subtitulo").textContent = item.taskCode || "";
      document.getElementById("btn-salvar-correcao").innerHTML = '<i class="ti ti-device-floppy" style="font-size:14px"></i> Atualizar';
      atualizarConclusaoCorrecao();
      document.getElementById("modal-correcao").classList.add("open");
    };
    window.excluirCorrecao = async function(id) {
      const item = itens.find((i) => i.id === id);
      const titulo = item?.titulo || "este registro";
      if (!confirm(`Excluir "${titulo}" do banco de dados?

Isso remove a tarefa/O.S. e o v\xEDnculo do t\xE9cnico. N\xE3o pode ser desfeito.`)) return;
      const res = await fetch("/api/correcao-dados/" + id, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token(), Accept: "application/json" }
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.message || "N\xE3o foi poss\xEDvel excluir.");
        return;
      }
      await carregarLista();
    };
    window.salvarCorrecao = async function() {
      const registro = document.getElementById("cd-registro").value;
      const payload = {
        registro,
        categoria: document.getElementById("cd-categoria").value,
        titulo: document.getElementById("cd-titulo").value.trim(),
        tecnicos: tecnicosSelecionados,
        regiao: document.getElementById("cd-regiao").value,
        status: document.getElementById("cd-status").value,
        prioridade: document.getElementById("cd-prioridade").value,
        data_criacao: document.getElementById("cd-data-criacao").value,
        data_conclusao: document.getElementById("cd-data-conclusao").value || null,
        descricao: document.getElementById("cd-descricao").value.trim()
      };
      if (!payload.titulo) return mostrarErro("Informe o t\xEDtulo.");
      if (!payload.categoria) return mostrarErro("Selecione a categoria.");
      if (!payload.data_criacao) return mostrarErro("Informe a data de cria\xE7\xE3o.");
      if (registro === "os" && !payload.tecnicos.length) return mostrarErro("Selecione ao menos um t\xE9cnico para a O.S.");
      const url = editandoId ? "/api/correcao-dados/" + editandoId : "/api/correcao-dados";
      const method = editandoId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: "Bearer " + token(),
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return mostrarErro(err.message || "Erro ao salvar.");
      }
      fecharModalCorrecao();
      await carregarLista();
    };
    function renderTabela() {
      const wrap = document.getElementById("cd-wrap");
      document.getElementById("cd-total").textContent = itens.length;
      if (!itens.length) {
        wrap.innerHTML = '<div class="cd-empty"><i class="ti ti-database-off"></i> Nenhum registro de corre\xE7\xE3o ainda.</div>';
        return;
      }
      wrap.innerHTML = `
      <table class="cd-table">
        <thead>
          <tr>
            <th>Categoria</th>
            <th>Registro</th>
            <th>C\xF3digo</th>
            <th>T\xEDtulo</th>
            <th>T\xE9cnico(s)</th>
            <th>Status</th>
            <th>Cria\xE7\xE3o</th>
            <th>Conclus\xE3o</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${itens.map((item) => `
            <tr>
              <td>${esc(item.categoria_label || labelCategoria(item.categoria))}</td>
              <td><span class="cd-badge cd-badge--${item.registro || item.tipo}">${(item.registro || item.tipo) === "os" ? "O.S." : "Tarefa"}</span></td>
              <td class="cd-muted">${esc(item.taskCode)}</td>
              <td class="cd-titulo">${esc(item.titulo)}</td>
              <td>${esc(item.tecnicos && item.tecnicos.length ? item.tecnicos.join(", ") : item.tecnico)}</td>
              <td>${esc(item.status)}</td>
              <td>${fmtData(item.data_criacao)}</td>
              <td>${fmtData(item.data_conclusao)}</td>
              <td class="cd-acoes">
                <button type="button" class="cd-btn" onclick="editarCorrecao(${item.id})"><i class="ti ti-pencil"></i></button>
                <button type="button" class="cd-btn danger" onclick="excluirCorrecao(${item.id})"><i class="ti ti-trash"></i></button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
    }
    async function carregarLista() {
      const wrap = document.getElementById("cd-wrap");
      wrap.innerHTML = '<div class="cd-loading"><i class="ti ti-loader-2"></i> Carregando...</div>';
      const res = await fetch("/api/correcao-dados", {
        headers: { Authorization: "Bearer " + token(), Accept: "application/json" }
      });
      if (res.status === 403) {
        window.location.replace("dashboard.html");
        return;
      }
      if (!res.ok) {
        wrap.innerHTML = '<div class="cd-empty">N\xE3o foi poss\xEDvel carregar os registros.</div>';
        return;
      }
      const data = await res.json();
      itens = data.items || [];
      renderTabela();
    }
    window.abrirNovoItem = function() {
      abrirModalCorrecao();
    };
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.getElementById("modal-correcao")?.classList.contains("open")) {
        fecharModalCorrecao();
      }
    });
    await carregarTecnicos();
    await carregarLista();
  })();
})();
