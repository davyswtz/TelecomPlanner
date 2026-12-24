(() => {
  // demo/__m0.js
  (async () => {
    function token() {
      return localStorage.getItem("planner_token");
    }
    function esc(valor) {
      if (valor == null || valor === "") return "";
      return String(valor).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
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
        throw new Error(data.message || "Erro na requisi\xE7\xE3o.");
      }
      return data;
    }
    function renderWebhooks(webhooks) {
      const wrap = document.getElementById("webhooks-wrap");
      document.getElementById("total-webhooks").textContent = webhooks.length;
      if (!webhooks.length) {
        wrap.innerHTML = '<div class="config-empty"><i class="ti ti-webhook"></i> Nenhum webhook cadastrado.</div>';
        return;
      }
      wrap.innerHTML = `
      <table class="config-table">
        <thead>
          <tr>
            <th>Regi\xE3o</th>
            <th>Nome</th>
            <th>Webhook</th>
            <th>Status</th>
            <th style="text-align:right">A\xE7\xF5es</th>
          </tr>
        </thead>
        <tbody>
          ${webhooks.map((w) => `
            <tr>
              <td><code>${esc(w.regiao)}</code></td>
              <td><strong>${esc(w.nome)}</strong></td>
              <td><span class="config-code">${esc(w.url_mascarada || "\u2014")}</span></td>
              <td>
                <span class="config-status ${w.ativo ? "config-status--ativo" : "config-status--inativo"}">
                  <span class="config-status-dot"></span>
                  ${w.ativo ? "Ativo" : "Inativo"}
                </span>
              </td>
              <td>
                <div class="config-actions">
                  <button type="button" class="config-btn config-btn--test" data-id="${w.id}" ${w.ativo ? "" : "disabled"} onclick="testarWebhook(${w.id}, this)">
                    <i class="ti ti-send"></i> Testar
                  </button>
                </div>
                <div class="config-feedback" id="feedback-webhook-${w.id}"></div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>`;
    }
    async function carregarWebhooks() {
      const wrap = document.getElementById("webhooks-wrap");
      wrap.innerHTML = '<div class="config-loading"><i class="ti ti-loader-2"></i> Carregando webhooks...</div>';
      try {
        const data = await requestJson("/api/webhook-config");
        renderWebhooks(data.webhooks || []);
      } catch (err) {
        wrap.innerHTML = `<div class="config-erro"><i class="ti ti-alert-circle"></i> ${esc(err.message || "Erro ao carregar webhooks.")}</div>`;
      }
    }
    window.testarWebhook = async function(id, btn) {
      const feedback = document.getElementById(`feedback-webhook-${id}`);
      if (feedback) {
        feedback.className = "config-feedback";
        feedback.textContent = "";
      }
      btn.disabled = true;
      btn.classList.add("loading");
      btn.innerHTML = '<i class="ti ti-loader-2"></i> Enviando...';
      try {
        const response = await fetch(`/api/webhook-config/${id}/testar`, {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + token(),
            "Accept": "application/json"
          }
        });
        const data = await response.json().catch(() => ({}));
        if (feedback) {
          feedback.className = "config-feedback " + (response.ok ? "ok" : "err");
          feedback.textContent = data.message || (response.ok ? "Teste enviado." : "Falha no teste.");
        }
      } catch {
        if (feedback) {
          feedback.className = "config-feedback err";
          feedback.textContent = "Erro de conex\xE3o ao testar webhook.";
        }
      } finally {
        btn.disabled = false;
        btn.classList.remove("loading");
        btn.innerHTML = '<i class="ti ti-send"></i> Testar';
      }
    };
    carregarWebhooks();
  })();
})();
