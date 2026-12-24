(() => {
  // demo/__m0.js
  (async () => {
    let usuarioEditando = null;
    let todosUsuarios = [];
    let permissoesDisponiveis = [];
    let cargosDisponiveis = [
      { key: "desenvolvedor", label: "Desenvolvedor" },
      { key: "projetista_jr", label: "Projetista Jr" },
      { key: "projetista_pl", label: "Projetista Pl" },
      { key: "projetista_sr", label: "Projetista Sr" },
      { key: "supervisor", label: "Supervisor" },
      { key: "gestor", label: "Gestor" }
    ];
    let permissoesSelecionadas = [];
    function token() {
      return localStorage.getItem("planner_token");
    }
    function esc(valor) {
      if (valor == null || valor === "") return "\u2014";
      return String(valor).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function formatarData(valor) {
      if (!valor) return "\u2014";
      const data = new Date(valor);
      if (isNaN(data.getTime())) return esc(valor);
      return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    }
    function mostrarErro(mensagem) {
      const el = document.getElementById("usuario-erro");
      el.textContent = mensagem || "N\xE3o foi poss\xEDvel criar o usu\xE1rio.";
      el.style.display = "block";
    }
    function limparFormularioUsuario() {
      usuarioEditando = null;
      document.getElementById("usuario-username").value = "";
      document.getElementById("usuario-funcao").value = "projetista";
      document.getElementById("usuario-password").value = "";
      document.getElementById("usuario-password-confirmation").value = "";
      document.getElementById("usuario-regiao").value = "";
      document.getElementById("usuario-cargo").value = "";
      document.getElementById("usuario-erro").style.display = "none";
      document.getElementById("usuario-campo-permissoes").style.display = "none";
      permissoesSelecionadas = [];
      renderPermissoesTags();
      atualizarSelectPermissoes();
      atualizarSelectCargos();
      document.getElementById("usuario-modal-titulo").textContent = "Novo usu\xE1rio";
      document.getElementById("usuario-modal-subtitulo").textContent = "Crie um acesso para o Planner";
      document.getElementById("usuario-password").placeholder = "M\xEDnimo de 4 caracteres";
      document.getElementById("usuario-password-help").textContent = "Informe a senha do novo usu\xE1rio.";
      document.getElementById("btn-salvar-usuario").innerHTML = '<i class="ti ti-user-plus" style="font-size:14px"></i> Criar usu\xE1rio';
      atualizarCamposFuncao();
    }
    function labelCargo(key) {
      const item = cargosDisponiveis.find((c) => c.key === key);
      return item ? item.label : key;
    }
    function labelPermissao(key) {
      const item = permissoesDisponiveis.find((p) => p.key === key);
      return item ? item.label : key;
    }
    function atualizarSelectCargos(valorSelecionado = "") {
      const select = document.getElementById("usuario-cargo");
      if (!select) return;
      const opcoes = cargosDisponiveis.map((item) => `<option value="${item.key}">${esc(item.label)}</option>`).join("");
      select.innerHTML = `<option value="">Selecione o cargo</option>${opcoes}`;
      select.value = valorSelecionado || "";
    }
    function renderPermissoesTags() {
      const wrap = document.getElementById("permissoes-tags");
      if (!permissoesSelecionadas.length) {
        wrap.innerHTML = '<span class="permissoes-empty">Nenhuma permiss\xE3o selecionada.</span>';
        return;
      }
      wrap.innerHTML = permissoesSelecionadas.map((key) => `
      <span class="permissao-tag">
        ${esc(labelPermissao(key))}
        <button type="button" title="Remover" onclick="removerPermissaoUsuario('${esc(key)}')">
          <i class="ti ti-x"></i>
        </button>
      </span>
    `).join("");
    }
    function todasPermissoesSelecionadas() {
      return permissoesDisponiveis.length > 0 && permissoesDisponiveis.every((item) => permissoesSelecionadas.includes(item.key));
    }
    function selecionarTodasPermissoes() {
      permissoesSelecionadas = permissoesDisponiveis.map((item) => item.key);
      renderPermissoesTags();
      atualizarSelectPermissoes();
    }
    function atualizarSelectPermissoes() {
      const select = document.getElementById("usuario-permissoes-select");
      const opcoes = permissoesDisponiveis.filter((item) => !permissoesSelecionadas.includes(item.key)).map((item) => `<option value="${esc(item.key)}">${esc(item.label)}</option>`).join("");
      const opcaoTodas = !todasPermissoesSelecionadas() ? '<option value="__todas__">Todas permiss\xF5es</option>' : "";
      select.innerHTML = `<option value="">Adicionar permiss\xE3o...</option>${opcaoTodas}${opcoes}`;
      select.value = "";
    }
    window.adicionarPermissaoUsuario = function(key) {
      if (!key) return;
      if (key === "__todas__") {
        selecionarTodasPermissoes();
        return;
      }
      if (permissoesSelecionadas.includes(key)) return;
      permissoesSelecionadas.push(key);
      renderPermissoesTags();
      atualizarSelectPermissoes();
    };
    window.removerPermissaoUsuario = function(key) {
      permissoesSelecionadas = permissoesSelecionadas.filter((item) => item !== key);
      renderPermissoesTags();
      atualizarSelectPermissoes();
    };
    function definirPermissoesSelecionadas(permissoes) {
      permissoesSelecionadas = Array.isArray(permissoes) ? [...permissoes] : [];
      renderPermissoesTags();
      atualizarSelectPermissoes();
    }
    function atualizarCamposFuncao() {
      const funcao = document.getElementById("usuario-funcao").value;
      const ehTecnico = funcao === "tecnico";
      document.getElementById("usuario-campos-senha").style.display = ehTecnico ? "none" : "flex";
      document.getElementById("usuario-campo-confirmar-senha").style.display = ehTecnico ? "none" : "flex";
      document.getElementById("usuario-campo-regiao").style.display = ehTecnico ? "flex" : "none";
      document.getElementById("usuario-campo-cargo").style.display = ehTecnico ? "none" : "flex";
      if (ehTecnico) {
        document.getElementById("usuario-cargo").value = "";
      }
      const password = document.getElementById("usuario-password");
      const help = document.getElementById("usuario-password-help");
      if (ehTecnico) {
        password.value = "";
        document.getElementById("usuario-password-confirmation").value = "";
        return;
      }
      if (usuarioEditando) {
        password.placeholder = "Deixe em branco para manter a senha atual";
        help.textContent = "Preencha apenas se quiser trocar a senha.";
        return;
      }
      password.placeholder = "M\xEDnimo de 4 caracteres";
      help.textContent = "Informe a senha do novo usu\xE1rio.";
    }
    window.abrirModalUsuario = function() {
      limparFormularioUsuario();
      document.getElementById("usuario-campo-permissoes").style.display = "flex";
      document.getElementById("modal-usuario").classList.add("open");
      setTimeout(() => document.getElementById("usuario-username").focus(), 0);
    };
    window.abrirEditarUsuario = function(username) {
      const usuario = todosUsuarios.find((item) => item.username === username);
      if (!usuario) return;
      limparFormularioUsuario();
      usuarioEditando = username;
      document.getElementById("usuario-modal-titulo").textContent = "Editar usu\xE1rio";
      document.getElementById("usuario-modal-subtitulo").textContent = username;
      document.getElementById("usuario-username").value = username;
      document.getElementById("usuario-funcao").value = usuario.funcao === "tecnico" ? "tecnico" : "projetista";
      document.getElementById("usuario-regiao").value = usuario.regiao || "";
      atualizarSelectCargos(usuario.cargo || "");
      document.getElementById("usuario-campo-permissoes").style.display = "flex";
      definirPermissoesSelecionadas(usuario.permissoes || []);
      document.getElementById("btn-salvar-usuario").innerHTML = '<i class="ti ti-device-floppy" style="font-size:14px"></i> Salvar altera\xE7\xF5es';
      atualizarCamposFuncao();
      document.getElementById("modal-usuario").classList.add("open");
      setTimeout(() => document.getElementById("usuario-username").focus(), 0);
    };
    window.fecharModalUsuario = function() {
      document.getElementById("modal-usuario").classList.remove("open");
    };
    async function requestJson(url, options = {}) {
      const response = await fetch(url, {
        ...options,
        headers: {
          "Authorization": "Bearer " + token(),
          "Accept": "application/json",
          ...options.body ? { "Content-Type": "application/json" } : {},
          ...options.headers || {}
        }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const errors = data.errors ? Object.values(data.errors).flat().join(" ") : "";
        throw new Error(errors || data.message || "Erro na requisi\xE7\xE3o.");
      }
      return data;
    }
    function renderUsuarios(usuarios) {
      const wrap = document.getElementById("usuarios-wrap");
      document.getElementById("total-usuarios").textContent = usuarios.length;
      if (!usuarios.length) {
        const filtro = document.getElementById("filtro-funcao").value;
        const msg = filtro ? "Nenhum usu\xE1rio encontrado para este filtro." : "Nenhum usu\xE1rio cadastrado.";
        wrap.innerHTML = `<div class="usuario-empty">${msg}</div>`;
        return;
      }
      wrap.innerHTML = `
      <table class="usuarios-table">
        <thead>
          <tr>
            <th>Usu\xE1rio</th>
            <th>Fun\xE7\xE3o</th>
            <th>Cargo</th>
            <th>Regi\xE3o</th>
            <th>Permiss\xF5es</th>
            <th>Criado em</th>
            <th style="text-align:right">A\xE7\xF5es</th>
          </tr>
        </thead>
        <tbody>
          ${usuarios.map((usuario) => `
            <tr>
              <td>
                <div class="usuario-name">${esc(usuario.username)}</div>
                <div class="usuario-muted">Acesso ao Planner</div>
              </td>
              <td>${usuario.funcao === "tecnico" ? "T\xE9cnico" : "Projetista"}</td>
              <td>${usuario.funcao === "tecnico" ? "\u2014" : esc(labelCargo(usuario.cargo) || "\u2014")}</td>
              <td>${usuario.funcao === "tecnico" ? esc(usuario.regiao) : "\u2014"}</td>
              <td>${(usuario.permissoes || []).length ? (usuario.permissoes || []).map((key) => esc(labelPermissao(key))).join(", ") : "\u2014"}</td>
              <td>${formatarData(usuario.created_at)}</td>
              <td>
                <div class="usuario-acoes">
                  <button type="button" class="usuario-action-btn" onclick="abrirEditarUsuario('${esc(usuario.username)}')">
                    <i class="ti ti-pencil"></i> Editar
                  </button>
                  <button type="button" class="usuario-action-btn danger" onclick="excluirUsuario('${esc(usuario.username)}')">
                    <i class="ti ti-trash"></i> Excluir
                  </button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>`;
    }
    function filtrarUsuarios() {
      const funcao = document.getElementById("filtro-funcao").value;
      if (!funcao) return todosUsuarios;
      return todosUsuarios.filter((usuario) => usuario.funcao === funcao);
    }
    window.aplicarFiltroFuncao = function() {
      renderUsuarios(filtrarUsuarios());
    };
    async function carregarUsuarios() {
      const wrap = document.getElementById("usuarios-wrap");
      wrap.innerHTML = '<div class="usuario-loading"><i class="ti ti-loader-2"></i> Carregando usu\xE1rios...</div>';
      try {
        const data = await requestJson("/api/usuarios");
        todosUsuarios = data.usuarios || [];
        permissoesDisponiveis = data.permissoes_disponiveis || [];
        cargosDisponiveis = data.cargos_disponiveis?.length ? data.cargos_disponiveis : cargosDisponiveis;
        atualizarSelectPermissoes();
        atualizarSelectCargos();
        renderUsuarios(filtrarUsuarios());
      } catch (err) {
        wrap.innerHTML = `<div class="usuario-empty" style="color:#dc2626">${esc(err.message)}</div>`;
      }
    }
    window.salvarUsuario = async function() {
      const btn = document.getElementById("btn-salvar-usuario");
      const username = document.getElementById("usuario-username").value.trim();
      const funcao = document.getElementById("usuario-funcao").value;
      const regiao = document.getElementById("usuario-regiao").value;
      const cargo = document.getElementById("usuario-cargo").value;
      const password = document.getElementById("usuario-password").value;
      const passwordConfirmation = document.getElementById("usuario-password-confirmation").value;
      document.getElementById("usuario-erro").style.display = "none";
      const senhaObrigatoria = !usuarioEditando && funcao === "projetista";
      if (!username || senhaObrigatoria && (!password || !passwordConfirmation)) {
        mostrarErro("Preencha usu\xE1rio, senha e confirma\xE7\xE3o.");
        return;
      }
      if (funcao === "tecnico" && !regiao) {
        mostrarErro("Selecione a regi\xE3o do t\xE9cnico.");
        return;
      }
      if (funcao !== "tecnico" && !cargo) {
        mostrarErro("Selecione o cargo do usu\xE1rio.");
        return;
      }
      if (funcao !== "tecnico" && (password || passwordConfirmation)) {
        if (!password || !passwordConfirmation) {
          mostrarErro("Preencha senha e confirma\xE7\xE3o.");
          return;
        }
        if (password.length < 4) {
          mostrarErro("A senha precisa ter pelo menos 4 caracteres.");
          return;
        }
        if (password !== passwordConfirmation) {
          mostrarErro("A confirma\xE7\xE3o da senha n\xE3o confere.");
          return;
        }
      }
      btn.disabled = true;
      btn.innerHTML = '<i class="ti ti-loader-2" style="font-size:14px"></i> Salvando...';
      const payload = { username, funcao };
      if (funcao === "tecnico") {
        payload.regiao = regiao;
      } else {
        payload.cargo = cargo;
        if (password || passwordConfirmation) {
          payload.password = password;
          payload.password_confirmation = passwordConfirmation;
        }
      }
      payload.permissoes = [...permissoesSelecionadas];
      try {
        await requestJson(usuarioEditando ? `/api/usuarios/${encodeURIComponent(usuarioEditando)}` : "/api/usuarios", {
          method: usuarioEditando ? "PUT" : "POST",
          body: JSON.stringify(payload)
        });
        fecharModalUsuario();
        await carregarUsuarios();
      } catch (err) {
        mostrarErro(err.message);
      } finally {
        btn.disabled = false;
        btn.innerHTML = usuarioEditando ? '<i class="ti ti-device-floppy" style="font-size:14px"></i> Salvar altera\xE7\xF5es' : '<i class="ti ti-user-plus" style="font-size:14px"></i> Criar usu\xE1rio';
      }
    };
    window.excluirUsuario = async function(username) {
      if (!confirm(`Excluir o usu\xE1rio "${username}"? Esta a\xE7\xE3o n\xE3o pode ser desfeita.`)) return;
      try {
        await requestJson(`/api/usuarios/${encodeURIComponent(username)}`, { method: "DELETE" });
        await carregarUsuarios();
      } catch (err) {
        alert(err.message || "N\xE3o foi poss\xEDvel excluir o usu\xE1rio.");
      }
    };
    window.abrirNovoItem = window.abrirModalUsuario;
    document.getElementById("usuario-funcao")?.addEventListener("change", atualizarCamposFuncao);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.getElementById("modal-usuario")?.classList.contains("open")) {
        fecharModalUsuario();
      }
    });
    atualizarSelectCargos();
    carregarUsuarios();
  })();
})();
