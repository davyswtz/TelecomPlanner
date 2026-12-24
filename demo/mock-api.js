/*
 * Modo demonstração: responde as chamadas /api/* no próprio navegador,
 * com dados fictícios (demo-data.js) salvos em localStorage.
 */
(function () {
  const SEED = window.DEMO_DATA;
  const KEY = 'telecomplanner_demo_' + SEED.geradoEm;
  const realFetch = window.fetch.bind(window);
  const clone = (v) => JSON.parse(JSON.stringify(v));

  // Desloca as datas do seed para que a demo pareça sempre atual.
  const DIA = 86400000;
  const hojeIso = () => new Date().toLocaleDateString('en-CA');
  const desloc = Math.round((Date.parse(hojeIso()) - Date.parse(SEED.geradoEm)) / DIA);
  function deslocar(v) {
    if (typeof v === 'string') {
      return v.replace(/(?<!\d)(20\d\d-\d\d-\d\d)(?!\d)/g, (d) => new Date(Date.parse(d) + desloc * DIA).toISOString().slice(0, 10));
    }
    if (Array.isArray(v)) return v.map(deslocar);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deslocar(x)]));
    return v;
  }

  let memoria = null;
  function db() {
    if (memoria) return memoria;
    try { memoria = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
    if (!memoria) {
      memoria = deslocar(clone(SEED));
      memoria.notificacoes = [
        { id: 1, titulo: 'Bem-vindo à demonstração', mensagem: 'Os dados são fictícios e ficam só no seu navegador.', tipo: 'info', lida: false, created_at: new Date().toISOString() },
      ];
      salvar();
    }
    return memoria;
  }
  function salvar() {
    try { localStorage.setItem(KEY, JSON.stringify(memoria)); } catch (_) {}
  }

  // O tour fica disponível no botão "?" em vez de abrir em toda tela.
  try { localStorage.setItem('planner_tutorial_20260703_demo', '1'); } catch (_) {}

  // Sessão já iniciada: o visitante pode abrir qualquer tela direto.
  try {
    if (!localStorage.getItem('planner_token') && !/login\.html$/.test(location.pathname)) {
      localStorage.setItem('planner_token', 'demo');
      localStorage.setItem('planner_user', JSON.stringify(SEED.me.user));
    }
  } catch (_) {}

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const ok = (message, extra = {}) => json({ message, ...extra });
  const naoEncontrado = () => json({ message: 'Registro não encontrado.' }, 404);
  const indisponivel = () => json({ message: 'Recurso desativado na demonstração.' }, 422);

  const agora = () => new Date().toISOString();
  const proximoId = (lista) => lista.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
  const tarefa = (id) => db().tarefas.find((t) => t.id === Number(id));
  const ehOs = (t) => t.categoria === 'ordem-servico';
  const fechada = (s) => s === 'Finalizada' || s === 'Concluída';

  const CATEGORIA = {
    'rompimentos': 'rompimentos', 'troca-poste': 'troca-poste', 'troca-etiqueta': 'troca-etiqueta',
    'otimizacao-rede': 'otimizacao-rede', 'atendimento': 'atendimento-cliente',
    'manutencao-corretiva': 'manutencao-corretiva', 'correcao-sinal': 'correcao-atenuacao',
    'certificacao-postes': 'certificacao-postes',
  };
  const PREFIXO = {
    'tarefas': 'TAR', 'ordem-servico': 'OS', 'rompimentos': 'ROM', 'troca-poste': 'PST', 'troca-etiqueta': 'ETQ',
    'otimizacao-rede': 'OTM', 'atendimento-cliente': 'ATD', 'manutencao-corretiva': 'MNT',
    'correcao-atenuacao': 'SIG', 'certificacao-postes': 'CRT',
  };

  function exibicao(t) {
    const s = t.status || 'Criada';
    let e = fechada(s) ? 'Finalizada' : s;
    if (t.categoria === 'certificacao-postes') e = fechada(s) ? 'Concluído' : (s === 'Criada' ? 'Pendente' : s);
    t.status_exibicao = e;
    t.status_kanban = e;
    t.nome = t.nome_cliente || t.titulo;
    t.codigo_exibicao = t.taskCode;
    return t;
  }

  function registrar(t, descricao, extra = {}) {
    const h = db().historico[t.id] || (db().historico[t.id] = { eventos: [], ultima: null });
    const ev = { data: agora(), usuario: 'demo', tipo: 'alteracao', descricao, ...extra };
    h.eventos.push(ev);
    h.ultima = ev;
  }

  function criarTarefa(dados, categoria) {
    const id = proximoId(db().tarefas);
    const sigla = dados.regiao === 'Norte' ? 'NT' : 'CT';
    const vazios = Object.fromEntries(Object.keys(db().tarefas[0] || {}).map((k) => [k, '']));
    const t = exibicao({
      ...vazios, ...dados, id, categoria,
      taskCode: `${sigla}-${PREFIXO[categoria] || 'TSK'}-${String(id).padStart(3, '0')}`,
      status: dados.status || (categoria === 'ordem-servico' ? 'Aberta' : 'Criada'),
      parent_task_id: dados.parent_task_id ? Number(dados.parent_task_id) : null,
      is_parent_task: false, sequencia: 0, correcao_dados: false, active_duration_minutes: null,
      criadaEm: agora(), updated_at: agora(),
    });
    db().tarefas.push(t);
    registrar(t, 'Tarefa criada', { tipo: 'criacao' });
    salvar();
    return t;
  }

  // Mesma regra do sistema: só finaliza a tarefa com todas as OS finalizadas.
  const bloqueio = (t, dados) => !ehOs(t) && dados.status && fechada(dados.status) && filhas(t.id).some((o) => !fechada(o.status))
    ? json({ message: 'Finalize todas as OS antes de finalizar.' }, 422) : null;

  function atualizarTarefa(t, dados) {
    if (dados.status && dados.status !== t.status) {
      registrar(t, `Status: ${t.status} → ${dados.status}`, { campo: 'status', de: t.status, para: dados.status });
      t.data_conclusao = fechada(dados.status) ? agora() : '';
    } else {
      registrar(t, 'Tarefa atualizada');
    }
    Object.assign(t, dados, { id: t.id, categoria: t.categoria, updated_at: agora() });
    exibicao(t);
    salvar();
    return t;
  }

  function removerTarefa(id) {
    db().tarefas = db().tarefas.filter((t) => t.id !== Number(id) && t.parent_task_id !== Number(id));
    db().agenda = db().agenda.filter((a) => tarefa(a.task_id) || !a.task_id);
    salvar();
  }

  const filhas = (id) => db().tarefas.filter((t) => ehOs(t) && t.parent_task_id === Number(id))
    .sort((a, b) => (a.sequencia || 0) - (b.sequencia || 0) || a.id - b.id);

  // Mesmos filtros das colunas do kanban.
  const coluna = (s) => ({ Pendente: 'Criada', Aberta: 'Criada', 'Concluída': 'Finalizada', 'Concluído': 'Finalizada' })[s] || s || 'Criada';

  function filtrar(lista, q) {
    const busca = (q.get('busca') || q.get('taskCode') || '').toLowerCase();
    const { status, regiao, tecnico, dataInicio, dataFim } = Object.fromEntries(q);
    const itens = lista.filter((t) =>
      (!status || coluna(t.status) === coluna(status)) &&
      (!regiao || t.regiao === regiao) &&
      (!tecnico || t.responsavel === tecnico) &&
      (!busca || `${t.titulo} ${t.taskCode} ${t.id}`.toLowerCase().includes(busca)) &&
      (!dataInicio || String(t.criadaEm).slice(0, 10) >= dataInicio) &&
      (!dataFim || String(t.criadaEm).slice(0, 10) <= dataFim));
    const offset = Number(q.get('offset') || 0);
    return itens.slice(offset, offset + Number(q.get('limit') || itens.length || 1));
  }

  // ---- Ordens de serviço ----
  const ROTULO = {
    'rompimentos': 'Rompimentos', 'troca-poste': 'Troca de poste', 'troca-etiqueta': 'Troca de etiqueta',
    'otimizacao-rede': 'Otimização de rede', 'atendimento-cliente': 'Atendimento ao cliente',
    'manutencao-corretiva': 'Manutenção corretiva', 'correcao-atenuacao': 'Correção de sinal',
    'certificacao-postes': 'Certificação de postes',
  };

  function ordens(q) {
    let lista = db().tarefas.filter(ehOs).map((t) => {
      const pai = tarefa(t.parent_task_id) || {};
      const tec = db().tecnicos.find((x) => x.nome === t.responsavel);
      return {
        ...t, status_raw: t.status,
        data_criacao: String(t.criadaEm || '').slice(0, 10),
        data_conclusao: t.data_conclusao ? String(t.data_conclusao).slice(0, 10) : (fechada(t.status) ? String(t.updated_at || t.criadaEm).slice(0, 10) : null),
        categoria_pai: pai.categoria || '', categoria_pai_label: ROTULO[pai.categoria] || '—', task_code_pai: pai.taskCode || '',
        tecnico: t.responsavel || 'Sem técnico', tecnico_regiao: tec ? tec.regiao : t.regiao, tecnico_identificado: !!tec, tecnico_original: null,
      };
    });
    const f = (campo, param) => { const v = q.get(param); if (v) lista = lista.filter((o) => o[campo] === v); };
    f('regiao', 'regiao'); f('tecnico', 'tecnico'); f('status', 'status'); f('prioridade', 'prioridade'); f('categoria_pai', 'categoriaPai');
    const campoData = q.get('tipoData') === 'conclusao' ? 'data_conclusao' : 'data_criacao';
    if (q.get('dataInicio')) lista = lista.filter((o) => (o[campoData] || '') >= q.get('dataInicio'));
    if (q.get('dataFim')) lista = lista.filter((o) => o[campoData] && o[campoData] <= q.get('dataFim'));
    const busca = (q.get('busca') || '').toLowerCase();
    if (busca) lista = lista.filter((o) => `${o.titulo} ${o.taskCode} ${o.tecnico}`.toLowerCase().includes(busca));
    return lista;
  }

  function contar(lista, chave) {
    const grupos = {};
    for (const o of lista) {
      const g = grupos[o[chave]] || (grupos[o[chave]] = { aberta: 0, em_andamento: 0, finalizada: 0, total: 0, regiao: o.tecnico_regiao });
      if (fechada(o.status)) g.finalizada++; else if (o.status === 'Em andamento') g.em_andamento++; else g.aberta++;
      g.total++;
    }
    return grupos;
  }

  function painelOs(q) {
    const lista = ordens(q);
    const soma = contar(lista.map((o) => ({ ...o, todos: 'x' })), 'todos').x || { aberta: 0, em_andamento: 0, finalizada: 0, total: 0 };
    const porTecnico = Object.entries(contar(lista, 'tecnico')).map(([tecnico, v]) => ({ tecnico, ...v }));
    return {
      totais: { total: soma.total, aberta: soma.aberta, em_andamento: soma.em_andamento, finalizada: soma.finalizada, tecnicos: porTecnico.length },
      por_tecnico: porTecnico.sort((a, b) => b.total - a.total),
      por_regiao: Object.entries(contar(lista, 'regiao')).map(([regiao, v]) => ({ ...v, regiao })),
      por_categoria_pai: Object.entries(contar(lista, 'categoria_pai_label')).map(([categoria, v]) => ({ categoria, total: v.total })),
      por_prioridade: Object.entries(contar(lista, 'prioridade')).map(([prioridade, v]) => ({ prioridade: prioridade || 'Sem prioridade', total: v.total })),
      lista,
    };
  }

  function mapaCalor(q) {
    const tipo = q.get('tipo') || 'mensal';
    const mes = q.get('mes') || hojeIso().slice(0, 7);
    const dias = {};
    for (const o of ordens(q)) {
      if (!o.data_criacao || (tipo === 'mensal' && !o.data_criacao.startsWith(mes))) continue;
      const d = dias[o.data_criacao] || (dias[o.data_criacao] = { dia: o.data_criacao, abertas: 0, em_andamento: 0, finalizadas: 0, total: 0 });
      if (fechada(o.status)) d.finalizadas++; else if (o.status === 'Em andamento') d.em_andamento++; else d.abertas++;
      d.total++;
      d.eficiencia = Math.round((d.finalizadas / d.total) * 100);
    }
    return { tipo, mes, dias: Object.values(dias).sort((a, b) => a.dia.localeCompare(b.dia)) };
  }

  // ---- Agenda ----
  const dia = (v) => String(v || '').slice(0, 10);
  const somarDias = (iso, n) => new Date(Date.parse(iso) + n * DIA).toISOString().slice(0, 10);
  const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const hora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`;

  function agenda(q) {
    const data = q.get('data') || hojeIso();
    const regiao = q.get('regiao') || 'Norte';
    const visao = q.get('visao') || 'diaria';
    const semana = new Date(data + 'T00:00:00Z').getUTCDay();
    const inicio = visao === 'semanal' ? somarDias(data, -((semana + 6) % 7)) : data;
    const fim = visao === 'semanal' ? somarDias(inicio, 6) : data;
    const indisponiveis = db().indisponibilidades || [];
    const tecnicos = db().tecnicos.filter((t) => t.regiao === regiao).map((t) => ({
      ...t, indisponibilidades: indisponiveis.filter((i) => i.tecnico_id === t.id && dia(i.data_inicio) <= fim && dia(i.data_fim) >= inicio),
    }));
    const tecnicoId = visao === 'semanal' ? (tecnicos.find((t) => t.id === Number(q.get('tecnico_id'))) || tecnicos[0] || {}).id || null : null;
    const ids = new Set(tecnicoId ? [tecnicoId] : tecnicos.map((t) => t.id));
    const itens = db().agenda.filter((a) => ids.has(a.tecnico_id) && dia(a.data) >= inicio && dia(a.data) <= fim)
      .sort((a, b) => dia(a.data).localeCompare(dia(b.data)) || a.hora_inicio.localeCompare(b.hora_inicio));
    return { agenda: itens, tecnicos, regiao, visao, tecnicoId, tecnicos_regiao: tecnicos, data, inicio_semana: inicio, fim_semana: fim };
  }

  function agendaItem(dados, atual) {
    const base = atual || { id: proximoId(db().agenda), ordem: 0, observacao: null };
    const tecnicoId = Number(dados.tecnico_id ?? base.tecnico_id);
    const inicio = (dados.hora_inicio || base.hora_inicio).slice(0, 5);
    const duracao = atual ? minutos(base.hora_fim) - minutos(base.hora_inicio) : 90;
    const fim = dados.hora_fim ? dados.hora_fim.slice(0, 5) + ':00' : hora(minutos(inicio) + duracao);
    Object.assign(base, {
      tecnico_id: tecnicoId, data: dados.data || base.data, hora_inicio: inicio + ':00', hora_fim: fim,
      tecnico: db().tecnicos.find((t) => t.id === tecnicoId),
    });
    if (!atual) {
      const os = db().ordensDisponiveis.ordens.find((o) => o.id === Number(dados.os_tecnico_id));
      if (os) {
        base.os_tecnico_id = os.id;
        base.task_id = os.task_id;
        base.os_tecnico = { id: os.id, ordem_servico: os.ordem_servico, titulo: os.titulo, status: os.status, regiao: os.regiao };
        db().ordensDisponiveis.ordens = db().ordensDisponiveis.ordens.filter((o) => o !== os);
      }
      db().agenda.push(base);
    }
    salvar();
    return base;
  }

  // ---- Rotas ----
  function rota(metodo, caminho, q, corpo) {
    const p = caminho.split('/').filter(Boolean);
    const [a, b, c, d] = p;
    const GET = metodo === 'GET';

    if (a === 'login') {
      if (corpo.username === 'demo' && corpo.password === 'demo123') return json({ token: 'demo', user: db().me.user });
      return json({ message: 'Na demonstração use demo / demo123.' }, 401);
    }
    if (a === 'logout') return ok('Sessão encerrada.');
    if (a === 'me') return json(db().me);

    if (a === 'notificacoes') {
      const n = db().notificacoes;
      if (!GET) { n.forEach((x) => { if (b === 'ler-todas' || x.id === Number(b)) x.lida = true; }); salvar(); return ok('Notificações atualizadas.'); }
      return json({ notificacoes: n, nao_lidas: n.filter((x) => !x.lida).length });
    }

    if (a === 'planner') return json({ version: '1', total: db().tarefas.length, fingerprint: 'demo', changed: false });

    if (a === 'op-tasks' || a === 'os') {
      if (!b) {
        if (metodo === 'POST') return json(criarTarefa(corpo, corpo.categoria || 'tarefas'), 201);
        const categoria = q.get('minhas') === '1' ? 'tarefas' : q.get('categoria');
        let lista = db().tarefas;
        if (categoria) lista = lista.filter((t) => t.categoria === categoria);
        if (q.get('minhas') === '1') lista = lista.filter((t) => t.responsavel === 'demo' && !fechada(t.status));
        return json([...lista].sort((x, y) => String(y.updated_at).localeCompare(String(x.updated_at))));
      }
      const t = tarefa(b);
      if (!t) return naoEncontrado();
      if (c === 'historico') return ok('Histórico carregado.', { historico: db().historico[t.id] || { eventos: [], ultima: null } });
      if (c === 'anexos') return GET ? json({ anexos: [] }) : indisponivel();
      if (c === 'os') {
        (corpo.ordem || corpo.os_ids || corpo.ids || []).forEach((id, i) => { const o = tarefa(id); if (o) o.sequencia = i + 1; });
        salvar();
        return ok('Sequência atualizada.', { os: filhas(t.id) });
      }
      if (metodo === 'DELETE') { removerTarefa(t.id); return ok('Tarefa removida.'); }
      if (!GET) return bloqueio(t, corpo) || json(atualizarTarefa(t, corpo));
      return json(t);
    }

    if (CATEGORIA[a]) {
      const info = db().modulos[a];
      const categoria = CATEGORIA[a];
      if (b === 'coordenada') return ok('Endereço encontrado com sucesso', { endereco: 'Rua Exemplo, 100 — Bairro Modelo' });
      if (b === 'from-caixa') {
        const t = criarTarefa({ ...corpo, titulo: corpo.titulo || `Correção de sinal — ${corpo.caixa || 'CTO'}`, setor: corpo.caixa || '', regiao: 'Centro' }, categoria);
        return json({ message: 'Tarefa criada.', correcaoDeSinal: t }, 201);
      }
      if (!b) {
        if (metodo === 'POST') return json({ message: 'Criado com sucesso.', [info.item]: criarTarefa(corpo, categoria) }, 201);
        return json({ message: info.mensagem, [info.lista]: filtrar(db().tarefas.filter((t) => t.categoria === categoria), q).map(exibicao) });
      }
      const t = tarefa(b);
      if (!t) return naoEncontrado();
      if (c === 'os') return json({ os: filhas(t.id) });
      if (metodo === 'DELETE') { removerTarefa(t.id); return ok('Removido com sucesso.'); }
      if (!GET) {
        const erro = bloqueio(t, corpo);
        if (erro) return erro;
        atualizarTarefa(t, corpo);
      }
      return ok('Sucesso.', { [info.item]: t });
    }

    if (a === 'ordem-servico') {
      if (b === 'dashboard') return json(painelOs(q));
      if (b === 'heatmap') return json(mapaCalor(q));
      if (b === 'exportar') {
        const linhas = [['Código', 'Título', 'Técnico', 'Status', 'Criada em'], ...ordens(q).map((o) => [o.taskCode, o.titulo, o.tecnico, o.status, o.data_criacao])];
        return new Response('\ufeff' + linhas.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n'), { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="ordens-servico.csv"' } });
      }
      const lista = ordens(q);
      if (b) return json(lista.find((o) => o.id === Number(b)) || {});
      const offset = Number(q.get('offset') || 0);
      return json({ total: lista.length, items: lista.slice(offset, offset + Number(q.get('limit') || 50)) });
    }

    if (a === 'agenda') {
      if (GET) return json(agenda(q));
      const item = b ? db().agenda.find((x) => x.id === Number(b)) : null;
      if (b && !item) return naoEncontrado();
      return json({ message: 'Agenda atualizada.', agenda: agendaItem(corpo, item) }, b ? 200 : 201);
    }
    if (a === 'agenda-ordens-disponiveis') return json(db().ordensDisponiveis);
    if (a === 'agenda-indisponibilidades') {
      const lista = db().indisponibilidades || (db().indisponibilidades = []);
      if (metodo === 'DELETE') db().indisponibilidades = lista.filter((i) => i.id !== Number(b));
      else lista.push({ ...corpo, id: proximoId(lista), tecnico_id: Number(corpo.tecnico_id) });
      salvar();
      return ok('Indisponibilidade atualizada.');
    }

    if (a === 'tecnicos') {
      if (GET) return json(b ? db().tecnicos.find((t) => t.id === Number(b)) || {} : db().tecnicos);
      return indisponivel();
    }
    if (a === 'usuarios') {
      if (b === 'opcoes') return json({ usuarios: db().usuarios.usuarios.map((u) => ({ username: u.username, funcao: u.funcao })) });
      if (GET) return json(db().usuarios);
      return indisponivel();
    }

    if (a === 'erp') {
      if (b === 'caixas') return json(db().erpCaixas);
      if (b === 'sinal-atual-cliente') {
        const sinal = db().amostraSinalAtual.sinal;
        return ok('Sinal atual obtido com sucesso.', { sinal: { ...sinal, data_atualizacao: new Date().toLocaleString('pt-BR').replace(',', '').slice(0, 16) } });
      }
      const nome = String(corpo.caixa || q.get('caixa') || '').trim().toUpperCase();
      const clientes = db().sinais[nome] || [];
      if (b === 'caixa') return json({ message: 'Caixa resolvida.', caixa: nome, clientes });
      if (!clientes.length && corpo.caixa) return json({ message: `Caixa não encontrada na demo. Tente CTO-CT-001 a CTO-CT-020.` }, 502);
      return ok('Consulta realizada com sucesso.', { clientes });
    }

    if (a === 'mapa-rede') {
      if (b === 'caixas') return json(db().mapaCaixas);
      const termo = String(corpo.termo || corpo.sigla || corpo.caixa || '').toUpperCase();
      const caixa = (db().mapaCaixas.caixas || []).find((x) => x.sigla === termo);
      return caixa ? json({ message: 'Caixa encontrada.', caixa }) : naoEncontrado();
    }

    if (a === 'correcao-dados') {
      if (GET) {
        const items = db().tarefas.filter((t) => t.correcao_dados);
        return json({ total: items.length, items, categorias: db().correcaoDados.categorias });
      }
      return indisponivel();
    }

    if (a === 'webhook-config') return GET ? json(db().webhook) : indisponivel();

    if (a === 'mensagens-templates') {
      if (GET) return json(db().templates);
      if (b === 'preview') return json({ texto: String(corpo.template || db().templates.catalogo.find((x) => x.key === corpo.categoria)?.padroes?.[corpo.status] || '').replace(/\{(\w+)\}/g, (_, k) => ({ cto: 'CTO-CT-001', setor: 'CTO-CT-001', regiao: 'Centro', numero_os: '1001', task_code: 'CT-ROM-001', prioridade: 'Alta', clientes_afetados: '12', coordenadas: '-23.5505, -46.6333', localizacao: 'Rua Exemplo, 100', status_anterior: 'Criada', status_novo: corpo.status }[k] ?? `[${k}]`)) });
      return indisponivel();
    }

    return indisponivel();
  }

  window.fetch = async function (entrada, opcoes = {}) {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada.url, location.href);

    // Vale para site publicado e para o arquivo aberto direto no navegador.
    const local = url.protocol === 'file:' || url.origin === location.origin;
    const caixas = local && url.pathname.match(/\/json\/([\w-]+)\.json$/);
    if (caixas) return json(SEED.ctos[caixas[1]] || []);

    const i = url.pathname.indexOf('/api/');
    if (!local || i < 0) return realFetch(entrada, opcoes);

    const caminho = url.pathname.slice(i + 5);
    const metodo = String(opcoes.method || 'GET').toUpperCase();
    let corpo = {};
    try { corpo = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : Object.fromEntries(opcoes.body || []); } catch (_) {}

    // Long polling: segura a resposta para não virar um loop.
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, caminho.endsWith('changes/wait') ? 25000 : 80);
      opcoes.signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); });
    });

    try {
      return rota(metodo, caminho, url.searchParams, corpo);
    } catch (erro) {
      console.error('[demo]', metodo, caminho, erro);
      return json({ message: 'Erro na demonstração.' }, 500);
    }
  };

  window.DEMO_RESET = function () {
    try { localStorage.removeItem(KEY); } catch (_) {}
    location.reload();
  };

  document.addEventListener('DOMContentLoaded', () => {
    const aviso = document.createElement('div');
    aviso.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99999;background:#1f2330;color:#fff;font:12px/1.4 system-ui,sans-serif;padding:6px 12px;border-radius:999px;display:flex;gap:10px;align-items:center;box-shadow:0 4px 14px rgba(0,0,0,.25);white-space:nowrap';
    aviso.innerHTML = 'Demonstração com dados fictícios <button type="button" style="all:unset;cursor:pointer;text-decoration:underline">Reiniciar</button>';
    aviso.querySelector('button').onclick = window.DEMO_RESET;
    document.body.appendChild(aviso);
  });
})();
