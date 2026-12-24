<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>TelecomPlanner — Login</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Barlow+Condensed:wght@700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: 'DM Sans', sans-serif;
    height: 100vh;
    display: flex;
    overflow: hidden;
  }

  /* ── COLUNA ESQUERDA ── */
  .left {
    width: 52%;
    background: #3730a3;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48px;
    position: relative;
    overflow: hidden;
  }

  .left-pattern {
    position: absolute;
    inset: 0;
    background-image:
      radial-gradient(circle at 20% 80%, rgba(255,255,255,0.04) 0%, transparent 50%),
      radial-gradient(circle at 80% 20%, rgba(255,255,255,0.06) 0%, transparent 50%);
  }

  .left-grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px);
    background-size: 40px 40px;
  }

  .left-content {
    position: relative;
    z-index: 1;
    text-align: center;
    max-width: 420px;
  }

  .planner-text {
    font-family: 'Barlow Condensed', sans-serif;
    font-size: 64px;
    font-weight: 700;
    color: #ffffff;
    letter-spacing: 0.06em;
    line-height: 1;
    margin-bottom: 12px;
  }

  .logo-wrap {
    width: 200px;
    margin: 0 auto;
    opacity: 0.95;
  }

  .logo-wrap svg .fil0, .logo-wrap svg .fil1 { fill: #ffffff !important; }
  .logo-wrap svg .fil2 { fill: rgba(255,255,255,0.7) !important; }
  .logo-wrap svg .fil3 { fill: rgba(255,255,255,0.85) !important; }

  /* ── COLUNA DIREITA ── */
  .right {
    flex: 1;
    background: #f8fafc;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 48px;
  }

  .form-box {
    width: 100%;
    max-width: 380px;
  }

  .form-header {
    margin-bottom: 32px;
  }

  .form-title {
    font-size: 24px;
    font-weight: 700;
    color: #0f172a;
    letter-spacing: -0.02em;
    margin-bottom: 6px;
  }

  .form-sub {
    font-size: 14px;
    color: #64748b;
  }

  .form-group {
    margin-bottom: 16px;
  }

  label {
    display: block;
    font-size: 13px;
    font-weight: 500;
    color: #334155;
    margin-bottom: 6px;
  }

  .input-wrap {
    position: relative;
  }

  .input-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    font-size: 16px;
    pointer-events: none;
  }

  input[type="text"],
  input[type="password"] {
    width: 100%;
    height: 42px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 0 40px 0 38px;
    font-size: 14px;
    font-family: 'DM Sans', sans-serif;
    color: #0f172a;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
  }

  input[type="text"]:focus,
  input[type="password"]:focus {
    border-color: #4f46e5;
    box-shadow: 0 0 0 3px rgba(79,70,229,0.12);
  }

  input::placeholder { color: #cbd5e1; }

  .input-toggle {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    font-size: 16px;
    cursor: pointer;
    background: none;
    border: none;
    padding: 0;
    display: flex;
    align-items: center;
    transition: color 0.15s;
  }
  .input-toggle:hover { color: #64748b; }

  .form-options {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24px;
    margin-top: 4px;
  }

  .checkbox-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
  }

  .checkbox-wrap input[type="checkbox"] {
    width: 16px;
    height: 16px;
    accent-color: #4f46e5;
    cursor: pointer;
  }

  .checkbox-label {
    font-size: 13px;
    color: #64748b;
    cursor: pointer;
  }

  .forgot-link {
    font-size: 13px;
    color: #4f46e5;
    font-weight: 500;
    text-decoration: none;
    transition: color 0.15s;
  }
  .forgot-link:hover { color: #3730a3; }

  .btn-login {
    width: 100%;
    height: 44px;
    background: #4f46e5;
    color: #fff;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    font-family: 'DM Sans', sans-serif;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: background 0.15s, transform 0.1s;
    letter-spacing: 0.01em;
  }
  .btn-login:hover { background: #3730a3; }
  .btn-login:active { transform: scale(0.99); }
  .btn-login i { font-size: 16px; }

  .btn-login.loading { opacity: 0.8; pointer-events: none; }

  .error-msg {
    display: none;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 13px;
    color: #991b1b;
    margin-top: 12px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .error-msg.hidden { display: none; }

  .form-footer {
    margin-top: 32px;
    padding-top: 24px;
    border-top: 1px solid #e2e8f0;
    text-align: center;
    font-size: 12px;
    color: #94a3b8;
  }

  /* responsive */
  @media (max-width: 768px) {
    .left { display: none; }
    .right { padding: 32px 24px; }
  }
</style>
</head>
<body>

<div class="left">
  <div class="left-pattern"></div>
  <div class="left-grid"></div>
  <div class="left-content">
      <div class="logo-wrap">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 44" width="100%" height="100%" role="img" aria-label="TelecomPlanner"><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M10 32 22 12 34 32Z"/></g><g fill="#fff"><circle cx="10" cy="32" r="5"/><circle cx="22" cy="12" r="5"/><circle cx="34" cy="32" r="5"/></g><text x="48" y="29" fill="#fff" font-family="DM Sans, Inter, Arial, sans-serif" font-size="22" font-weight="600">TelecomPlanner</text></svg>
      </div>
  </div>
</div>

<div class="right">
  <div class="form-box">
    <div class="form-header">
      <div class="form-title">Bem-vindo de volta</div>
      <div class="form-sub">Entre com suas credenciais para acessar o painel</div>
    </div>

    <div class="form-group">
      <label for="username">Usuário</label>
      <div class="input-wrap">
        <i class="ti ti-user input-icon"></i>
        <input type="text" id="username" placeholder="seu.usuario" autocomplete="username">
      </div>
    </div>

    <div class="form-group">
      <label for="password">Senha</label>
      <div class="input-wrap">
        <i class="ti ti-lock input-icon"></i>
        <input type="password" id="password" placeholder="••••••••" autocomplete="current-password">
        <button class="input-toggle" onclick="togglePassword()" type="button" id="toggle-btn">
          <i class="ti ti-eye" id="toggle-icon"></i>
        </button>
      </div>
    </div>

    <div class="form-options">
      <label class="checkbox-wrap">
        <input type="checkbox" id="remember">
        <span class="checkbox-label">Lembrar de mim</span>
      </label>
      <a href="#" class="forgot-link">Esqueci a senha</a>
    </div>

    <button class="btn-login" onclick="handleLogin()" id="login-btn">
      <i class="ti ti-login"></i>
      Entrar
    </button>

    <div class="error-msg hidden" id="error-msg">
      <i class="ti ti-alert-circle"></i>
      <span id="error-text">Usuário ou senha incorretos.</span>
    </div>

    <div class="form-footer">
      TelecomPlanner &copy; 2025 &middot; Portfólio de Davy Andrade
    </div>
  </div>
</div>

<script>
  function togglePassword() {
    const input = document.getElementById('password');
    const icon = document.getElementById('toggle-icon');
    if (input.type === 'password') {
      input.type = 'text';
      icon.className = 'ti ti-eye-off';
    } else {
      input.type = 'password';
      icon.className = 'ti ti-eye';
    }
  }

  async function handleLogin() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const btn = document.getElementById('login-btn');
    const errorMsg = document.getElementById('error-msg');
    const errorText = document.getElementById('error-text');

    errorMsg.classList.add('hidden');

    if (!username || !password) {
      errorText.textContent = 'Preencha usuário e senha.';
      errorMsg.classList.remove('hidden');
      return;
    }

    btn.classList.add('loading');
    btn.innerHTML = '<i class="ti ti-loader"></i> Entrando...';

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ username, password }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const data = await response.json();

      if (response.ok && data.token) {
        localStorage.setItem('planner_token', data.token);
        localStorage.setItem('planner_user', JSON.stringify(data.user));
        if (document.getElementById('remember').checked) {
          localStorage.setItem('planner_remember', '1');
        }
        window.location.href = '/dashboard';
      } else {
        errorText.textContent = data.message || 'Usuário ou senha incorretos.';
        errorMsg.classList.remove('hidden');
        btn.classList.remove('loading');
        btn.innerHTML = '<i class="ti ti-login"></i> Entrar';
      }
    } catch (err) {
      errorText.textContent = err.name === 'AbortError'
        ? 'Servidor demorou para responder. Verifique o .env e o banco na Hostinger.'
        : 'Erro de conexão. Tente novamente.';
      errorMsg.classList.remove('hidden');
      btn.classList.remove('loading');
      btn.innerHTML = '<i class="ti ti-login"></i> Entrar';
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleLogin();
  });
</script>
</body>
</html>
