/* Estrategista Digital: cérebro do E-commerce Million que roda no navegador, sem API paga.
   Entende a pergunta por palavras-chave, calcula a resposta com os números ao vivo do painel
   (DATA e EX), aplica as regras do cérebro (tabela em_cerebro) e aprende com as correções. */
(function () {
  'use strict';
  var BR = [], TOTAL = 0, HIST = [], corrigindo = null, ultimaPergunta = '';
  var STOP = {};
  'que qual quais como esta estao esse essa isso aqui para pra por com sem uma uns umas dos das nos nas mais menos muito pouco sobre minha meu meus minhas voce vc ele ela tem ter ser foi vai vou seu sua tudo todo toda qualquer algum alguma quando onde porque porq pq entao agora hoje'.split(' ').forEach(function (w) { STOP[w] = 1; });
  var KEEP_HOJE = { hoje: 1, ontem: 1, agora: 1, onde: 1, porque: 1, quando: 1 };

  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9#%$ ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function stems(s, keep) { return norm(s).split(' ').filter(function (w) { return w.length > 2 && (!STOP[w] || (keep && KEEP_HOJE[w])); }).map(function (w) { return w.slice(0, 5); }); }
  function sim(a, b) { var A = stems(a), B = stems(b); if (!A.length || !B.length) return 0; var s = {}, i = 0; B.forEach(function (w) { s[w] = 1; }); A.forEach(function (w) { if (s[w]) i++; }); return i / Math.max(A.length, B.length); }
  function has(q, list) { for (var i = 0; i < list.length; i++) if (q.indexOf(list[i]) >= 0) return true; return false; }
  function f1(v) { return v == null || isNaN(v) ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'; }
  function num(v) { return (v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
  function R(v) { return brl(v); }
  function up(s) { return !s ? '(sem)' : /_/.test(s) ? s : s.toUpperCase(); }

  /* ---------- Contexto: tudo calculado dos números ao vivo ---------- */
  function ctx() {
    var c = { ok: !!DATA };
    if (!DATA) return c;
    var k = DATA.kpi, E = EX || {};
    c.dias = D <= 1 ? 1 : D;
    c.per = D === 0 ? 'hoje' : D === 1 ? 'nas últimas 24h' : 'nos últimos ' + D + ' dias';
    c.k = k; c.vis = k.visitas || 0; c.visit = k.visitantes || 0;
    var L = (DATA.leads_lista || []).filter(function (l) { return !isTest(l); });
    c.parciais = L.filter(function (l) { return /parcial/.test(l.page || ''); });
    c.L = L.filter(function (l) { return !/parcial/.test(l.page || ''); });
    c.leads = c.L.length; c.nq = c.L.filter(isQ).length;
    c.conv = c.visit ? c.leads / c.visit * 100 : null;
    var S = DATA.scroll || {}; c.S = S;
    c.sc50 = c.vis ? (S['50'] || 0) / c.vis * 100 : null;
    c.cta = c.vis ? Math.min(k.cliques_cta || 0, c.vis) / c.vis * 100 : null;
    c.fs = c.vis ? (k.form_start || 0) / c.vis * 100 : null;
    c.fl = k.form_start ? c.leads / k.form_start * 100 : null;
    var DD = E.dias || [], sp = 0, im = 0, lk = 0;
    DD.forEach(function (d) { sp += +d.spend; im += +d.impr; lk += +d.link_clicks; });
    c.sp = sp; c.im = im; c.lk = lk; c.DD = DD;
    c.cpm = im ? sp / im * 1000 : null; c.ctr = im ? lk / im * 100 : null; c.cpc = lk ? sp / lk : null;
    c.cpl = c.leads && sp ? sp / c.leads : null; c.cplq = c.nq && sp ? sp / c.nq : null;
    c.metaOn = !!(E.meta && E.meta.conectado);
    // criativos: qualidade (banco) + Meta Ads
    var M = {};
    (E.qual_cri || []).forEach(function (q) { M[q.cri || '(sem)'] = { nome: up(q.cri), vis: q.vis, leads: q.leads, q: q.q, spend: null }; });
    (E.criativos || []).forEach(function (a) { var key = String(a.nome || '').toLowerCase().trim(), m = M[key] || (M[key] = { nome: a.nome, vis: a.visitas, leads: a.leads, q: a.leads_q }); m.spend = +a.spend; m.impr = +a.impr; m.lk = +a.link_clicks; m.status = a.status; });
    (DATA.origem_visitas || []).forEach(function (o) { var key = String(o.cont || '').toLowerCase().replace(/\+/g, ' ').trim(); if (!key || key === '-') return; if (!M[key]) M[key] = { nome: up(key), vis: 0, leads: 0, q: 0 }; });
    c.cri = Object.keys(M).map(function (key) { var m = M[key]; m.key = key; m.vis = m.vis || 0; m.leads = m.leads || 0; m.q = m.q || 0; return m; }).filter(function (m) { return m.key !== '(sem)' && m.key !== '-'; });
    var LD = E.leads_dia || {}, LQD = E.leads_q_dia || {}, f2 = function (x) { return String(x).padStart(2, '0'); }, kk = function (d) { return d.getFullYear() + '-' + f2(d.getMonth() + 1) + '-' + f2(d.getDate()); };
    c.hoje = LD[kk(new Date())] || 0; c.ontem = LD[kk(new Date(Date.now() - 864e5))] || 0;
    c.hojeQ = LQD[kk(new Date())] || 0; c.ontemQ = LQD[kk(new Date(Date.now() - 864e5))] || 0;
    c.plano = (E.sugestoes || []).filter(function (s) { return s.status === 'aberta'; });
    c.pend = c.plano.filter(function (s) { return s.tipo === 'pendencia'; });
    c.atras = c.pend.filter(function (s) { return /atras/i.test(s.prazo || ''); });
    var mv = META_LEADS_DIA / (META_CONV / 100);
    c.lac = [
      ['Leads por dia', num(c.leads / c.dias), c.leads / c.dias / META_LEADS_DIA, 'meta ' + META_LEADS_DIA],
      ['Leads qualificados', f1(c.leads ? c.nq / c.leads * 100 : null), c.leads ? c.nq / c.leads / .7 : null, 'meta 70%'],
      ['Visitas por dia', num(Math.round(c.vis / c.dias)), c.vis / c.dias / mv, 'meta ' + n(Math.round(mv))],
      ['Conversão da página', f1(c.conv), c.conv == null ? null : c.conv / META_CONV, 'meta ' + META_CONV + '%'],
      ['Rolagem até a metade', f1(c.sc50), c.sc50 == null ? null : c.sc50 / 40, 'meta 40%'],
      ['Clique no botão', f1(c.cta), c.cta == null ? null : c.cta / 15, 'meta 15%'],
      ['Abertura do formulário', f1(c.fs), c.fs == null ? null : c.fs / 10, 'meta 10%'],
      ['Formulário → lead', f1(c.fl), c.fl == null ? null : c.fl / 60, 'meta 60%'],
      ['CPM', c.cpm ? R(c.cpm) : '—', c.cpm ? 70 / c.cpm : null, 'meta até R$ 70'],
      ['CTR no link', f1(c.ctr), c.ctr == null ? null : c.ctr / 1, 'meta 1%'],
      ['Custo por lead', c.cpl ? R(c.cpl) : '—', c.cpl ? 30 / c.cpl : null, 'meta até R$ 30'],
      ['Custo por qualificado', c.cplq ? R(c.cplq) : '—', c.cplq ? 60 / c.cplq : null, 'meta até R$ 60']
    ].map(function (x) { return { nome: x[0], val: x[1], r: x[2], meta: x[3], st: x[2] == null ? 'n' : x[2] >= 1 ? 'g' : x[2] >= .6 ? 'y' : 'r' }; });
    c.ruins = c.lac.filter(function (x) { return x.st === 'r'; }).sort(function (a, b) { return a.r - b.r; });
    return c;
  }

  var DICA = {
    'Leads por dia': 'Volume: subir verba nos criativos que trazem qualificado e colocar mais criativos no ar.',
    'Leads qualificados': 'Falar com quem já fatura no anúncio e na headline; faixa de faturamento logo no início do formulário.',
    'Visitas por dia': 'Mais verba e criativos com gancho mais forte (CTR) para trazer clique barato.',
    'Conversão da página': 'Primeira tela do celular mais forte, prova de resultado e botão sempre visível.',
    'Rolagem até a metade': 'A primeira tela do celular não prende: headline mais curta, foto do Fabrício no encontro da headline, prova logo abaixo.',
    'Clique no botão': 'Botão acima da dobra, texto de benefício (ex.: Quero aumentar minhas vendas) e repetido após cada seção.',
    'Abertura do formulário': 'Reduzir atrito: deixar claro que é rápido (4 perguntas) e o que a pessoa ganha ao enviar.',
    'Formulário → lead': 'Menos campos, WhatsApp no fim, aceitar +55 e manter o lead parcial ligado.',
    'CPM': 'Verificar o domínio no Gerenciador de Negócios, priorizar o evento Lead, manter a URL estável e renovar criativos.',
    'CTR no link': 'Gancho nos 3 primeiros segundos falando com quem já fatura.',
    'Custo por lead': 'Pausar criativo sem lead e concentrar verba nos que convertem.',
    'Custo por qualificado': 'Julgar criativo pelo qualificado e otimizar a campanha pelo evento de lead qualificado.'
  };

  function precisaDados(c) { return c.ok ? '' : 'Ainda estou carregando os números. Tente de novo em instantes.'; }
  function semMeta(c) { return c.metaOn ? '' : '\n\n_A Meta Ads ainda não está conectada: investimento, CPM, CTR e custo por lead aparecem quando o token for colado no painel._'; }
  function criMatch(qn, c) {
    var code = (qn.match(/ad\s?0*(\d{1,3})/) || [])[1];
    for (var i = 0; i < c.cri.length; i++) {
      var m = c.cri[i], kn = norm(m.key);
      if (code && new RegExp('ad\\s?0*' + code + '\\b').test(kn)) return m;
      if (kn.length > 4 && qn.indexOf(kn) >= 0) return m;
      if (/bio/.test(qn) && /bio/.test(kn)) return m;
    }
    return null;
  }
  function veredito(m) {
    var rq = m.leads ? m.q / m.leads : 0;
    if (m.q >= 2 && rq >= .5) return '🟢 **Escalar**: traz lead qualificado com consistência.';
    if (m.q >= 1) return '🟡 **Manter e testar variações**: já trouxe qualificado, falta volume para cravar.';
    if (m.leads >= 3 && m.q === 0) return '🔴 **Não escalar**: traz lead que ainda não fatura (topo de funil).';
    if (m.vis >= 20 && m.leads === 0) return '🔴 **Pausar ou trocar a abertura**: muita visita e nenhum lead.';
    return '⚪ **Pouco dado ainda**: esperar mais 48h antes de decidir.';
  }
  function linhaCri(m) { return '• **' + m.nome + '**: ' + n(m.vis) + ' visitas · ' + n(m.leads) + ' leads · **' + n(m.q) + ' qualificados**' + (m.spend ? ' · ' + R(m.spend) + (m.q ? ' · ' + R(m.spend / m.q) + '/qualif.' : '') : ''); }
  function cerebro(area) { return BR.filter(function (b) { return b.area === area && (b.tipo === 'principio' || b.tipo === 'licao' || b.tipo === 'correcao'); }); }

  /* ---------- Intenções ---------- */
  var I = [
    { id: 'resumo', t: 'Resumo', k: ['resumo', 'como estamos', 'como esta', 'como ta', 'status', 'visao geral', 'panorama', 'situacao', 'balanco', 'relatorio'], q: ['Resumo do período', 'Como estamos hoje?', 'Me dá um panorama geral'],
      a: function (c) { var r = c.ruins.slice(0, 3); return '**Resumo ' + c.per + '**\n• ' + n(c.vis) + ' visitas · ' + n(c.leads) + ' leads · **' + n(c.nq) + ' qualificados**\n• Conversão da página: ' + f1(c.conv) + '\n• Hoje: ' + c.hoje + ' leads (' + c.hojeQ + ' qualif.) · ontem: ' + c.ontem + ' (' + c.ontemQ + ' qualif.)' + (c.sp ? '\n• Investido: ' + R(c.sp) + ' · custo por qualificado: ' + (c.cplq ? R(c.cplq) : '—') : '') + (r.length ? '\n\n**Maiores lacunas:** ' + r.map(function (x) { return x.nome + ' (' + x.val + ', ' + x.meta + ')'; }).join(' · ') : '\n\nNenhuma lacuna crítica. 🎯') + '\n\n**Primeira ação:** ' + (r.length ? DICA[r[0].nome] : 'manter o ritmo e escalar o que traz qualificado.'); } },
    { id: 'lacuna', t: 'Lacunas', k: ['lacuna', 'gargalo', 'problema', 'travando', 'onde perco', 'onde estou perdendo', 'pior indicador', 'ponto fraco', 'esta ruim', 'vermelho', 'critico'], q: ['Qual a maior lacuna hoje?', 'Onde está o gargalo?', 'O que está travando?'],
      a: function (c) { if (!c.ruins.length) return 'Nenhum indicador no vermelho ' + c.per + '. 🎯 Os amarelos estão no painel em "Onde está a lacuna".'; return '**Lacunas ' + c.per + '** (do pior para o menos ruim):\n' + c.ruins.map(function (x, i) { return (i + 1) + '. **' + x.nome + '**: ' + x.val + ' (' + x.meta + ')\n   → ' + DICA[x.nome]; }).join('\n'); } },
    { id: 'prioridade', t: 'Prioridade', k: ['primeiro', 'prioridade', 'foco', 'o que fazer', 'oque fazer', 'por onde comeco', 'proximo passo', 'acao do dia', 'faco agora', 'fazer hoje'], q: ['O que fazer primeiro?', 'Qual a prioridade de hoje?', 'Qual o próximo passo?'],
      a: function (c) { var p = c.plano.filter(function (s) { return s.tipo !== 'pendencia'; }).sort(function (a, b) { return a.prioridade - b.prioridade; }).slice(0, 3); var out = '**Ordem de ataque:**\n'; var i = 1; if (c.ruins[0]) out += (i++) + '. Atacar **' + c.ruins[0].nome + '** (' + c.ruins[0].val + '): ' + DICA[c.ruins[0].nome] + '\n'; p.forEach(function (s) { out += (i++) + '. ' + s.titulo + (s.prazo ? ' (' + s.prazo + ')' : '') + '\n'; }); if (c.atras.length) out += '\n⏱ Você tem **' + c.atras.length + ' pendência(s) atrasada(s)**: ' + c.atras.map(function (s) { return s.titulo; }).join(' · '); return out; } },
    { id: 'pausar', t: 'Pausar criativo', k: ['pausar', 'pausa', 'desligar', 'cortar', 'matar', 'parar o', 'tirar do ar', 'pior criativo', 'criativo ruim'], q: ['Qual criativo pausar?', 'Que anúncio eu corto?', 'Qual o pior criativo?'],
      a: function (c) { var ruins = c.cri.filter(function (m) { return (m.vis >= 15 && m.q === 0) || (m.spend && m.spend > 120 && m.q === 0); }).sort(function (a, b) { return (b.spend || b.vis) - (a.spend || a.vis); }); if (!ruins.length) return 'Nenhum criativo com dado suficiente para pausar ' + c.per + '. Regra: pausar quando passa de 15 visitas (ou 2x o custo por qualificado da meta) sem nenhum lead qualificado.'; return '**Candidatos a pausar** (nenhum lead qualificado):\n' + ruins.map(linhaCri).join('\n') + '\n\nRegra: julgo pelo **qualificado**, não pelo volume de leads.' + semMeta(c); } },
    { id: 'escalar', t: 'Escalar criativo', k: ['escalar', 'escala', 'subir verba', 'aumentar verba', 'melhor criativo', 'criativo bom', 'campeao', 'vencedor', 'investir mais', 'colocar mais'], q: ['Qual criativo escalar?', 'Qual o melhor criativo?', 'Onde coloco mais verba?'],
      a: function (c) { var bons = c.cri.filter(function (m) { return m.q > 0; }).sort(function (a, b) { return (b.q / Math.max(1, b.vis)) - (a.q / Math.max(1, a.vis)); }); if (!bons.length) return 'Nenhum criativo trouxe lead **qualificado** ' + c.per + '. Antes de escalar, crie criativos falando com quem já fatura (pergunte "ideias de gancho").'; return '**Melhores por lead qualificado:**\n' + bons.map(function (m) { return linhaCri(m) + '\n   ' + veredito(m); }).join('\n') + '\n\nEscalar 20% por dia enquanto o custo por qualificado segurar.' + semMeta(c); } },
    { id: 'criativos', t: 'Criativos', k: ['criativos', 'anuncios', 'ranking', 'comparar criativo', 'todos os criativos', 'performance dos criativos', 'ads'], q: ['Como estão os criativos?', 'Ranking dos anúncios'],
      a: function (c) { if (!c.cri.length) return 'Ainda não há criativos identificados ' + c.per + ' (confira se os anúncios usam utm_content={{ad.name}}).'; return '**Criativos ' + c.per + '** (ordenados por qualificado):\n' + c.cri.slice().sort(function (a, b) { return b.q - a.q || b.leads - a.leads || b.vis - a.vis; }).map(function (m) { return linhaCri(m) + '\n   ' + veredito(m); }).join('\n') + semMeta(c); } },
    { id: 'hoje', t: 'Leads hoje', k: ['leads hoje', 'quantos leads', 'leads ontem', 'chegou lead', 'entrou lead', 'lead hoje', 'hoje', 'ontem'], q: ['Quantos leads hoje?', 'Quantos leads entraram ontem?'],
      a: function (c) { return '**Hoje:** ' + c.hoje + ' leads, ' + c.hojeQ + ' qualificados\n**Ontem:** ' + c.ontem + ' leads, ' + c.ontemQ + ' qualificados\n**Meta:** ' + META_LEADS_DIA + ' por dia' + (c.hoje < c.ontem ? '\n\nHoje está abaixo de ontem. Confira se a campanha está entregando.' : ''); } },
    { id: 'qualif', t: 'Qualificados', k: ['qualificad', 'faturam', 'fatura', 'perfil do lead', 'qualidade do lead', 'lead bom', 'lead ruim', 'topo de funil', 'nao fatura'], q: ['Quantos leads qualificados?', 'Qual a qualidade dos leads?', 'Os leads faturam?'],
      a: function (c) { var r = c.leads ? c.nq / c.leads * 100 : 0; return '**' + n(c.nq) + ' de ' + n(c.leads) + ' leads já faturam** (' + f1(r) + ', meta 70%) ' + c.per + '.\n' + (r < 70 ? '\nA maior parte é topo de funil e ainda não compra. ' + DICA['Leads qualificados'] : '\nPerfil saudável.') + '\n\n📌 Regra da casa: lead bom é lead qualificado; nunca escalar pelo volume.'; } },
    { id: 'faturamento', t: 'Faturamento', k: ['faturamento', 'faixa', 'quanto faturam', 'tamanho dos sellers', 'porte'], q: ['Qual a faixa de faturamento dos leads?'],
      a: function (c) { var m = {}; c.L.forEach(function (l) { var f = l.faturamento || '(sem)'; m[f] = (m[f] || 0) + 1; }); var e = Object.entries(m).sort(function (a, b) { return b[1] - a[1]; }); return e.length ? '**Faturamento dos leads ' + c.per + ':**\n' + e.map(function (x) { return '• ' + x[0] + ': ' + x[1] + ' (' + f1(x[1] / c.leads * 100) + ')'; }).join('\n') : 'Sem leads ' + c.per + '.'; } },
    { id: 'canais', t: 'Onde vendem', k: ['onde vendem', 'canal', 'mercado livre', 'shopee', 'marketplace dos leads'], q: ['Onde os leads vendem?'],
      a: function (c) { var m = {}; c.L.forEach(function (l) { var f = l.vende || '(sem)'; m[f] = (m[f] || 0) + 1; }); var e = Object.entries(m).sort(function (a, b) { return b[1] - a[1]; }); return e.length ? '**Onde os leads vendem ' + c.per + ':**\n' + e.map(function (x) { return '• ' + x[0] + ': ' + x[1]; }).join('\n') : 'Sem leads ' + c.per + '.'; } },
    { id: 'conversao', t: 'Conversão', k: ['conversao', 'converte', 'convertendo', 'taxa de lead', 'pagina converte'], q: ['Como está a conversão da página?'],
      a: function (c) { return '**Conversão ' + c.per + ': ' + f1(c.conv) + '** (meta ' + META_CONV + '%)\n• Rolam até a metade: ' + f1(c.sc50) + '\n• Clicam no botão: ' + f1(c.cta) + '\n• Abrem o formulário: ' + f1(c.fs) + '\n• Formulário → lead: ' + f1(c.fl) + '\n\nO elo mais fraco do funil é o primeiro que estiver abaixo da meta.'; } },
    { id: 'trafego', t: 'Tráfego', k: ['visita', 'trafego', 'volume', 'acesso', 'pouca gente', 'ninguem entra', 'audiencia'], q: ['Como está o tráfego?', 'Por que tem pouca visita?'],
      a: function (c) { var mv = META_LEADS_DIA / (META_CONV / 100); return '**' + n(c.vis) + ' visitas ' + c.per + '** (' + num(c.vis / c.dias) + ' por dia, meta ' + n(Math.round(mv)) + ').\n' + (c.vis / c.dias < mv * .6 ? '\nVolume é o gargalo. Causas comuns: campanha pausada, verba baixa, anúncio em revisão ou CTR fraco. ' + DICA['Visitas por dia'] : '\nVolume dentro do esperado.') + semMeta(c); } },
    { id: 'rolagem', t: 'Primeira dobra', k: ['rolagem', 'rolam', 'rola', 'dobra', 'primeira tela', 'topo da pagina', 'saem rapido', 'abandonam a pagina', 'rejeicao', 'bounce'], q: ['Por que poucos rolam a página?', 'A primeira dobra está boa?'],
      a: function (c) { var S = c.S || {}, t = S.total || c.vis || 0; return '**Rolagem ' + c.per + ':** 25%: ' + f1(t ? (S['25'] || 0) / t * 100 : null) + ' · 50%: ' + f1(t ? (S['50'] || 0) / t * 100 : null) + ' · 75%: ' + f1(t ? (S['75'] || 0) / t * 100 : null) + ' · fim: ' + f1(t ? (S['100'] || 0) / t * 100 : null) + '\n\n' + DICA['Rolagem até a metade'] + '\n📌 Mobile primeiro: quase 80% vem do celular.'; } },
    { id: 'botao', t: 'Botão', k: ['botao', 'clique', 'cta', 'clicam', 'clicar'], q: ['As pessoas clicam no botão?', 'Onde mais clicam?'],
      a: function (c) { var tc = (DATA.top_cliques || []).slice(0, 5); return '**Clique no botão: ' + f1(c.cta) + '** (meta 15%).\n' + DICA['Clique no botão'] + (tc.length ? '\n\n**Onde mais clicam:**\n' + tc.map(function (x) { return '• ' + (x.txt || x.el) + ': ' + x.n; }).join('\n') : ''); } },
    { id: 'form', t: 'Formulário', k: ['formulario', 'form', 'abandon', 'desistem', 'nao termina', 'nao envia'], q: ['O formulário está convertendo?', 'Quantos abandonam o formulário?'],
      a: function (c) { return '**Formulário ' + c.per + ':** ' + n(c.k.form_start) + ' abriram → ' + n(c.leads) + ' enviaram (' + f1(c.fl) + ', meta 60%) · ' + c.parciais.length + ' parciais.\n' + DICA['Formulário → lead']; } },
    { id: 'parcial', t: 'Parciais', k: ['parcial', 'parciais', 'incompleto', 'nao terminou'], q: ['Quantos leads parciais?'],
      a: function (c) { return '**' + c.parciais.length + ' leads parciais ' + c.per + '** (digitaram o WhatsApp e saíram). O SDR deve chamar esses primeiro: já demonstraram interesse. Eles só vão ao CRM se a pessoa não terminar em 10 minutos.'; } },
    { id: 'mobile', t: 'Celular', k: ['celular', 'mobile', 'desktop', 'computador', 'dispositivo'], q: ['Quanto vem do celular?'],
      a: function (c) { var d = DATA.disp || {}, t = (d.mobile || 0) + (d.desktop || 0); return '**Celular: ' + f1(t ? (d.mobile || 0) / t * 100 : null) + '** · computador: ' + f1(t ? (d.desktop || 0) / t * 100 : null) + ' ' + c.per + '.\n📌 Toda decisão de página começa pela primeira tela do celular.'; } },
    { id: 'tempo', t: 'Tempo na página', k: ['tempo', 'quanto tempo', 'permanencia', 'duracao', 'ficam na pagina'], q: ['Quanto tempo ficam na página?'],
      a: function (c) { var t = c.k.tempo_medio; return '**Tempo médio por visita: ' + (t == null ? '—' : t >= 60 ? Math.floor(t / 60) + 'min ' + (t % 60) + 's' : t + 's') + '** ' + c.per + '. Média distorce com quem deixa a aba aberta; o que importa é rolagem e clique no botão.'; } },
    { id: 'cpm', t: 'CPM', k: ['cpm', 'leilao', 'impressao cara', 'anuncio caro', 'ficou caro', 'encareceu'], q: ['Por que o CPM está alto?', 'Como baixar o CPM?'],
      a: function (c) { return (c.cpm ? '**CPM ' + c.per + ': ' + R(c.cpm) + '** (meta até R$ 70).\n\n' : '') + '**Por que o CPM sobe:** troca de URL reinicia o aprendizado; página sem o evento Lead; primeira dobra fraca; domínio sem verificação; leilão de fim de ano.\n**Como baixar:** ' + DICA['CPM'] + semMeta(c); } },
    { id: 'ctr', t: 'CTR', k: ['ctr', 'taxa de clique', 'clique no anuncio'], q: ['Como está o CTR?'],
      a: function (c) { return (c.ctr != null ? '**CTR no link ' + c.per + ': ' + f1(c.ctr) + '** (meta 1%).\n' : '') + DICA['CTR no link'] + semMeta(c); } },
    { id: 'cpl', t: 'Custo por lead', k: ['cpl', 'custo por lead', 'custo do lead', 'quanto custa o lead', 'custo por qualificado', 'cac'], q: ['Quanto está o custo por lead?', 'Qual o custo por qualificado?'],
      a: function (c) { if (!c.metaOn) return 'Sem a Meta conectada não tenho o investimento para calcular custo por lead. Cole o token na seção Campanha · Meta Ads.'; return '**Custo por lead: ' + (c.cpl ? R(c.cpl) : '—') + '** (meta até R$ 30)\n**Custo por qualificado: ' + (c.cplq ? R(c.cplq) : '—') + '** (meta até R$ 60)\n\nCAC real precisa das vendas fechadas do CRM.'; } },
    { id: 'invest', t: 'Investimento', k: ['invest', 'gasto', 'gastei', 'verba', 'orcamento', 'quanto paguei', 'spend'], q: ['Quanto investimos?', 'Quanto gastei por dia?'],
      a: function (c) { if (!c.metaOn) return 'A Meta Ads ainda não está conectada. Com o token, mostro investimento total, por dia e por criativo.'; return '**Investido ' + c.per + ': ' + R(c.sp) + '** (' + R(c.sp / Math.max(1, c.DD.length)) + ' por dia).\n' + c.DD.slice(-5).reverse().map(function (d) { return '• ' + d.dia.slice(8, 10) + '/' + d.dia.slice(5, 7) + ': ' + R(d.spend); }).join('\n'); } },
    { id: 'metaads', t: 'Meta Ads', k: ['conectar meta', 'token', 'sincroniz', 'meta ads', 'gerenciador', 'pixel', 'dominio', 'evento lead'], q: ['Como conectar a Meta?', 'O Pixel está funcionando?'],
      a: function (c) { return (c.metaOn ? '✅ Meta conectada.' : '⚠️ **Meta não conectada.** Gerenciador de Negócios → Usuários do sistema → criar usuário Admin com acesso à conta de anúncios → Gerar token (ads_read) → colar na seção Campanha · Meta Ads do painel.') + '\n\nPixel 2583336585513423 dispara Lead e FormSubmit (Método DGE) a cada envio. Para baixar CPM: verificar o domínio v8.ia.br e priorizar o evento Lead.'; } },
    { id: 'sdr', t: 'Comercial', k: ['sdr', 'agendamento', 'agendar', 'reuniao', 'comercial', 'pre venda', 'vendedor', 'ligacao', 'ligar'], q: ['O SDR vai bater a meta?', 'Quantos leads o SDR precisa?'],
      a: function (c) { return '**Meta:** 8 agendamentos por SDR por dia (2 SDRs = 16/dia).\n**Precisa:** ~30 leads qualificados por dia por SDR.\n**Hoje temos:** ' + num(c.nq / c.dias) + ' qualificados por dia ' + c.per + '.\n\n' + (c.nq / c.dias < 10 ? 'O gargalo é volume de lead qualificado, não o SDR. Enquanto isso: ligar em até 5 min, começar pelos qualificados e parciais, e trabalhar a base antiga.' : 'Volume ok: foco em velocidade de contato (até 5 min).') + '\n\n_O painel ainda não recebe os agendamentos do CRM; me diga os números para registrar._'; } },
    { id: 'meta', t: 'Meta e ritmo', k: ['bater a meta', 'vai bater', 'ritmo', 'projec', 'previsao', 'fim do mes', 'meta do mes', 'estamos longe'], q: ['Vamos bater a meta?', 'Qual a projeção do mês?'],
      a: function (c) { var d = new Date(), fim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), rest = fim - d.getDate(), r = c.leads / c.dias, rq = c.nq / c.dias; return '**Ritmo ' + c.per + ':** ' + num(r) + ' leads/dia (' + num(rq) + ' qualificados) · meta ' + META_LEADS_DIA + '/dia.\n**Projeção até o fim do mês (' + rest + ' dias):** ~' + n(Math.round(r * rest)) + ' leads, ~' + n(Math.round(rq * rest)) + ' qualificados.\n**Para bater:** precisa multiplicar o volume por ' + num(META_LEADS_DIA / Math.max(.1, r)) + 'x.'; } },
    { id: 'tendencia', t: 'Tendência', k: ['tendencia', 'subindo', 'caindo', 'melhorou', 'piorou', 'comparar', 'evolucao', 'semana passada', 'crescendo'], q: ['Melhorou ou piorou?', 'Qual a tendência?'],
      a: function (c) { var s = (DATA.serie || []).slice(-6); if (s.length < 2) return 'Pouco histórico no período para ver tendência. Selecione 7 ou 30 dias.'; var h = Math.floor(s.length / 2), a = s.slice(0, h), b = s.slice(h), sum = function (x) { return x.reduce(function (t, y) { return t + (y.visitas || 0); }, 0); }, va = sum(a) / a.length, vb = sum(b) / b.length; return '**Visitas:** ' + (vb >= va ? '📈 subindo' : '📉 caindo') + ' (' + num(va) + ' → ' + num(vb) + ' por período)\n**Leads:** hoje ' + c.hoje + ' vs ontem ' + c.ontem + '\n**Qualificados:** hoje ' + c.hojeQ + ' vs ontem ' + c.ontemQ; } },
    { id: 'origem', t: 'Origem', k: ['origem', 'utm', 'de onde', 'fonte', 'bio', 'organico', 'instagram', 'direto'], q: ['De onde vêm os leads?', 'O link da bio traz lead?'],
      a: function (c) { var m = {}; c.L.forEach(function (l) { var f = l.src || '(direto)'; m[f] = m[f] || [0, 0]; m[f][0]++; if (isQ(l)) m[f][1]++; }); var e = Object.entries(m).sort(function (a, b) { return b[1][1] - a[1][1]; }); return '**Leads por origem ' + c.per + ':**\n' + (e.map(function (x) { return '• ' + x[0] + ': ' + x[1][0] + ' leads, ' + x[1][1] + ' qualificados'; }).join('\n') || 'Sem leads.') + '\n\n📌 Use utm_content={{ad.name}} em todos os anúncios para não quebrar a análise.'; } },
    { id: 'pendencias', t: 'Pendências', k: ['pendenc', 'atrasad', 'cobranc', 'depende de mim', 'o que falta eu', 'me cobra', 'tarefa'], q: ['Quais pendências estão atrasadas?', 'O que depende de mim?'],
      a: function (c) { if (!c.pend.length) return 'Nenhuma pendência sua em aberto. 👏'; return '**' + c.pend.length + ' pendência(s) suas** (' + c.atras.length + ' atrasada(s)):\n' + c.pend.map(function (s) { return '• ' + (/atras/i.test(s.prazo || '') ? '🔴 ' : '') + s.titulo + (s.prazo ? ' · ' + s.prazo : '') + ' (#' + s.id + ')'; }).join('\n') + '\n\nPara fechar: "marca #id como feito".'; } },
    { id: 'plano', t: 'Plano do dia', k: ['plano', 'sugest', 'recomend', 'o que voce sugere', 'dicas'], q: ['Quais as sugestões de hoje?', 'O que você recomenda?'],
      a: function (c) { var s = c.plano.filter(function (x) { return x.tipo === 'sugestao'; }); return s.length ? '**Sugestões em aberto:**\n' + s.map(function (x) { return '• ' + x.titulo + (x.prazo ? ' · ' + x.prazo : '') + ' (#' + x.id + ')\n   ' + (x.texto || ''); }).join('\n') : 'Sem sugestões abertas agora. O relatório das 08:13 traz as novas.'; } },
    { id: 'gancho', t: 'Ideias de criativo', k: ['gancho', 'hook', 'ideia de criativo', 'criativo novo', 'novo anuncio', 'roteiro', 'video novo', 'ideias'], q: ['Me dá ideias de gancho', 'Que criativo novo eu faço?'],
      a: function () { return '**Ganchos para quem já fatura:**\n1. Já vende no ML e travou nos R$ 30 mil? Isso aqui é pra você.\n2. O erro que faz seu anúncio sumir da primeira página.\n3. Como sellers saíram de R$ 10 mil para R$ 100 mil em 4 semanas.\n4. Pare de queimar margem com Ads no Mercado Livre.\n5. 3 ajustes que destravam vendas na Shopee hoje.\n6. Seu concorrente vende mais com o mesmo produto. Por quê?\n\nFormato: estático e vídeo curto, com o número logo no início. Julgar pelo custo por qualificado.'; } },
    { id: 'headline', t: 'Headline', k: ['headline', 'titulo da pagina', 'copy', 'promessa', 'chamada', 'frase'], q: ['Sugira headlines', 'Como melhorar a copy?'],
      a: function () { return '**Headlines (modelo validado: resultado + prazo + mecanismo):**\n1. Copie o Método DGE que faz sellers faturarem +R$ 100 mil em até 4 semanas no ML e na Shopee.\n2. Já fatura no marketplace e travou? Destrave com o Método DGE em 4 semanas.\n3. O plano de 4 semanas para sair dos R$ 30 mil e passar dos R$ 100 mil por mês.\n\n📌 Promessa forte, número específico, falando com quem **já fatura**.'; } },
    { id: 'oferta', t: 'Filtrar curioso', k: ['curioso', 'filtrar', 'qualificar', 'lead frio', 'publico errado', 'so curioso'], q: ['Como filtrar curioso?'],
      a: function () { return 'Fale com quem já fatura no anúncio e na headline, deixe a faixa de faturamento no início do formulário e mande "Ainda não faturo" para uma sequência automática no WhatsApp, sem ocupar o SDR.'; } },
    { id: 'mapa', t: 'Mapa de calor', k: ['mapa de calor', 'heatmap', 'onde clicam'], q: ['O que o mapa de calor mostra?'],
      a: function (c) { var tc = (DATA.top_cliques || []).slice(0, 6); return (tc.length ? '**Mais clicados ' + c.per + ':**\n' + tc.map(function (x) { return '• ' + (x.txt || x.el) + ': ' + x.n; }).join('\n') : 'Sem cliques no período.') + '\n\nO mapa visual está na seção "Mapa de calor dos cliques" (celular e computador).'; } },
    { id: 'regras', t: 'Nossas regras', k: ['regras', 'principios', 'como voce trabalha', 'meu jeito', 'como eu trabalho', 'como devo', 'manual', 'combinados'], q: ['Quais são as nossas regras?', 'Como você trabalha comigo?'],
      a: function () { var p = BR.filter(function (b) { return b.tipo === 'principio' || b.tipo === 'licao'; }); return '**Como trabalhamos (' + p.length + ' regras):**\n' + p.map(function (b) { return '• **' + (b.titulo || b.pergunta || 'Regra') + '**: ' + b.resposta; }).join('\n'); } },
    { id: 'aprendeu', t: 'O que aprendi', k: ['aprendeu', 'licoes', 'ensinei', 'o que voce sabe de mim', 'memoria', 'correcoes'], q: ['O que você aprendeu comigo?'],
      a: function () { var v = BR.filter(function (b) { return b.origem === 'Victor'; }); return v.length ? '**Você me ensinou ' + v.length + ' coisa(s):**\n' + v.map(function (b) { return '• ' + (b.pergunta ? '"' + b.pergunta + '" → ' : '') + b.resposta + ' (#' + b.id + ')'; }).join('\n') : 'Ainda nada direto de você aqui no chat. Para me ensinar: "aprenda: ..." ou clique em ✏️ abaixo de uma resposta minha.'; } },
    { id: 'ajuda', t: 'Ajuda', k: ['ajuda', 'help', 'o que voce faz', 'o que posso perguntar', 'comandos', 'como usar', 'menu'], q: ['O que posso te perguntar?'],
      a: function () { return '**Sou o Estrategista Digital.** Leio os números ao vivo e aplico as nossas regras.\n\n**Pergunte:** resumo · lacunas · prioridade · pausar/escalar criativo · AD05 (qualquer criativo) · qualificados · conversão · rolagem · botão · formulário · CPM · CTR · custo por lead · investimento · SDR · projeção · tendência · origem · pendências · ganchos · headlines.\n\n**Comandos:**\n• marca #12 como feito\n• cria pendência: verificar domínio\n• aprenda: nunca escalar criativo sem qualificado\n• quando eu perguntar X responda Y\n\nVeja tudo em 📚 Perguntas.'; } }
  ];

  function glossario(qn) {
    var g = BR.filter(function (b) { return b.tipo === 'qa' && b.area === 'glossario'; });
    for (var i = 0; i < g.length; i++) { var t = (g[i].gatilhos || [])[0]; if (t && new RegExp('(o que|oque|significa|que e|defin)').test(qn) && qn.indexOf(t) >= 0) return g[i]; }
    return null;
  }

  /* ---------- Roteamento ---------- */
  function responder(txt) {
    var qn = norm(txt), c = ctx();
    if (!qn) return null;
    // 1) comandos
    var m;
    if ((m = qn.match(/^(marca|marque|marcar|concluir|conclui|fecha|fechar|feito|feita)\b.*?#?(\d+)/)) || (m = qn.match(/^(descarta|descartar|apaga a sugestao)\b.*?#?(\d+)/))) {
      var st = /descart|apaga/.test(m[1]) ? 'descartada' : 'feita';
      return { acao: function () { return call('million_sugestao', { p_senha: PW, p_id: +m[2], p_status: st }).then(function () { loadEx(); return '✅ Item #' + m[2] + ' marcado como ' + st + '.'; }); } };
    }
    if ((m = txt.match(/^\s*(cria|criar|crie|adiciona|adicionar|anota|anotar|registra)\s+(uma\s+|um\s+)?(pend[eê]ncia|sugest[aã]o|alerta|tarefa)\s*[:\-–]?\s*(.+)$/i))) {
      var tipo = /pend|tarefa/i.test(m[3]) ? 'pendencia' : /alert/i.test(m[3]) ? 'alerta' : 'sugestao', tit = m[4].trim();
      return { acao: function () { return call('million_sugestao_criar', { p_senha: PW, p_tipo: tipo, p_titulo: tit.slice(0, 120), p_texto: null, p_dono: tipo === 'pendencia' ? 'Victor' : null, p_prazo: 'Hoje', p_prioridade: 2 }).then(function () { loadEx(); return '✅ Criei no Plano do dia (' + tipo + '): **' + tit + '**'; }); } };
    }
    if ((m = txt.match(/quando (eu )?(perguntar|falar|disser)\s*[:\-]?\s*["“]?(.+?)["”]?\s*,?\s*(responda|diga|fale)\s*[:\-]?\s*["“]?(.+?)["”]?\s*$/i))) {
      var pq = m[3], rs = m[5];
      return { acao: function () { return ensinar('qa', pq, rs).then(function () { return '🧠 Aprendi. Quando perguntar **"' + pq + '"**, respondo: ' + rs; }); } };
    }
    if ((m = txt.match(/^\s*(aprenda|aprende|ensinar|ensina|regra|lembre|lembra|grave|grava)\s*(que|isso|essa regra)?\s*[:\-–]?\s*(.+)$/i))) {
      var lic = m[3].trim();
      return { acao: function () { return ensinar('licao', null, lic).then(function () { return '🧠 Guardado no cérebro como regra: **' + lic + '**. Passo a aplicar nas respostas e no relatório diário.'; }); } };
    }
    var sm = qn.match(/#(\d+)/);
    if (sm) { var s = (c.plano || []).concat((EX && EX.sugestoes) || []).find(function (x) { return x.id == sm[1]; }); if (s) return { txt: '**' + s.titulo + '** (#' + s.id + ' · ' + s.tipo + (s.prazo ? ' · ' + s.prazo : '') + ')\n' + (s.texto || '') + '\n\n' + (s.tipo === 'pendencia' ? 'Depende de você. Quando terminar: "marca #' + s.id + ' como feito".' : 'Para executar: comece hoje e me diga o resultado. Quando terminar: "marca #' + s.id + ' como feito".') }; }
    // 2) o que o Victor ensinou (vence tudo)
    var best = null, bs = 0;
    BR.forEach(function (b) { if (b.origem !== 'Victor' || !b.pergunta) return; var v = sim(txt, b.pergunta); if (v > bs) { bs = v; best = b; } });
    if (best && bs >= .6) return { txt: best.resposta + '\n\n_🧠 Resposta que você me ensinou._' };
    // 3) glossário
    var g = glossario(qn); if (g) return { txt: g.resposta };
    // 4) criativo específico
    var cm = c.ok && criMatch(qn, c);
    if (cm && !has(qn, ['pausar', 'escalar', 'ranking'])) return { cri: true, txt: '**' + cm.nome + '** ' + c.per + ':\n' + linhaCri(cm) + '\n' + veredito(cm) + semMeta(c) };
    // 5) intenções
    var sc = I.map(function (it) { var s = 0; it.k.forEach(function (w) { if (qn.indexOf(w) >= 0) s += 1 + w.split(' ').length * .5; }); it.q.forEach(function (e) { s += sim(txt, e) * 1.5; }); return { it: it, s: s }; }).sort(function (a, b) { return b.s - a.s; });
    if (sc[0].s >= 1) { if (!c.ok) return { txt: precisaDados(c) }; return { txt: sc[0].it.a(c) + anexos(txt), intent: sc[0].it.id }; }
    // 6) cérebro: princípios e análises por gatilho
    var hit = BR.filter(function (b) { return (b.gatilhos || []).some(function (t) { return qn.indexOf(norm(t)) >= 0; }); });
    if (hit.length) return { fraca: false, intent: 'cerebro', txt: hit.slice(0, 3).map(function (b) { return '**' + (b.titulo || b.pergunta) + '**\n' + b.resposta; }).join('\n\n') };
    // 7) não entendi: sugere as mais próximas
    var prox = banco().map(function (q) { return [q, sim(txt, q)]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3).map(function (x) { return x[0]; });
    return { txt: 'Não tenho essa resposta ainda. Você quis dizer:', sug: prox, ensinar: true, fraca: true };
  }
  function anexos(txt) {
    var v = BR.filter(function (b) { return (b.origem === 'Victor') && sim(txt, (b.pergunta || '') + ' ' + b.resposta) >= .3; }).slice(0, 2);
    return v.length ? '\n\n' + v.map(function (b) { return '📌 Você me ensinou: ' + b.resposta; }).join('\n') : '';
  }
  function ensinar(tipo, p, r) { return call('million_cerebro_ensinar', { p_senha: PW, p_tipo: tipo, p_pergunta: p, p_resposta: r, p_area: null }).then(carregar); }
  function carregar() { call('million_cerebro_stats', { p_senha: PW }).then(function (s) { TOTAL = s.total; var e = $('ccn'); if (e) e.textContent = n(TOTAL); var b = $('cbn'); if (b) b.textContent = n(TOTAL + banco().length); }).catch(function () { }); return call('million_cerebro', { p_senha: PW }).then(function (j) { BR = j || []; renderCerebro(); renderBanco(); }).catch(function () { }); }


  /* ---------- IA local no navegador (WebLLM): conversa de verdade, sem API e sem custo ---------- */
  var WL = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.88/+esm';
  var LLM = { eng: null, st: 'off', model: null, conv: [] };
  function modeloIdeal() { var fraco = (navigator.deviceMemory && navigator.deviceMemory <= 4) || /Android|iPhone|iPad/i.test(navigator.userAgent); return fraco ? 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC' : 'Qwen2.5-3B-Instruct-q4f16_1-MLC'; }
  function iaStatus(t) { var e = $('cia'); if (e) e.innerHTML = t; }
  function iaLigar(auto) {
    if (LLM.st === 'on' || LLM.st === 'carregando') return Promise.resolve();
    if (!navigator.gpu) { iaStatus('IA local indisponível neste navegador (precisa de WebGPU: Chrome ou Edge atualizados no computador). Usando o modo rápido.'); LLM.st = 'sem'; return Promise.resolve(); }
    LLM.st = 'carregando'; LLM.model = modeloIdeal();
    iaStatus('<div class="pb"><i id="cpb" style="width:2%"></i></div><span id="cpt">Preparando a IA local…</span>');
    return import(WL).then(function (w) {
      return w.CreateMLCEngine(LLM.model, { initProgressCallback: function (r) { var b = $('cpb'), t = $('cpt'); if (b) b.style.width = Math.max(2, Math.round((r.progress || 0) * 100)) + '%'; if (t) t.textContent = (r.progress < 1 ? 'Baixando o cérebro de IA (só na primeira vez)… ' : 'Ligando… ') + Math.round((r.progress || 0) * 100) + '%'; } });
    }).then(function (eng) { LLM.eng = eng; LLM.st = 'on'; try { localStorage.setItem('em_ia', '1'); } catch (e) { } iaStatus('🟢 IA local ligada · conversa livre, sem custo'); if (!auto) add('a', md('Pronto, agora eu converso de verdade. Pode falar comigo como falaria com um sócio: eu leio os números ao vivo e lembro do que conversamos.')); })
      .catch(function (e) { LLM.st = 'erro'; iaStatus('Não consegui ligar a IA local (' + esc(String(e && e.message || e).slice(0, 80)) + '). Usando o modo rápido. <button class="lk" id="ciar">Tentar de novo</button>'); });
  }
  function contexto(c) {
    if (!c.ok) return 'Números ainda carregando.';
    var L = [];
    L.push('Período selecionado: ' + c.per + '. Visitas: ' + c.vis + '. Leads: ' + c.leads + ' (qualificados: ' + c.nq + '). Conversão da página: ' + f1(c.conv) + '. Parciais: ' + c.parciais.length + '.');
    L.push('Hoje: ' + c.hoje + ' leads (' + c.hojeQ + ' qualificados). Ontem: ' + c.ontem + ' (' + c.ontemQ + ' qualificados).');
    L.push('Funil: rolam 50% ' + f1(c.sc50) + ' (meta 40%), clicam no botão ' + f1(c.cta) + ' (meta 15%), abrem formulário ' + f1(c.fs) + ' (meta 10%), formulário→lead ' + f1(c.fl) + ' (meta 60%).');
    L.push(c.metaOn ? 'Meta Ads: investido ' + R(c.sp) + ', CPM ' + (c.cpm ? R(c.cpm) : '—') + ', CTR ' + f1(c.ctr) + ', custo por lead ' + (c.cpl ? R(c.cpl) : '—') + ', custo por qualificado ' + (c.cplq ? R(c.cplq) : '—') + '.' : 'Meta Ads NÃO conectada (sem investimento, CPM, CTR e custo por lead).');
    L.push('Lacunas (vermelho): ' + (c.ruins.map(function (x) { return x.nome + ' ' + x.val + ' (' + x.meta + ')'; }).join('; ') || 'nenhuma') + '.');
    L.push('Criativos: ' + (c.cri.slice().sort(function (a, b) { return b.q - a.q || b.leads - a.leads; }).slice(0, 8).map(function (m) { return m.nome + ': ' + m.vis + ' visitas, ' + m.leads + ' leads, ' + m.q + ' qualificados' + (m.spend ? ', ' + R(m.spend) : ''); }).join('; ') || 'nenhum') + '.');
    L.push('Plano do dia em aberto: ' + (c.plano.slice(0, 10).map(function (s) { return '#' + s.id + ' [' + s.tipo + (s.prazo ? ', ' + s.prazo : '') + '] ' + s.titulo; }).join('; ') || 'vazio') + '.');
    return L.join('\n');
  }
  function sistema(c, calc, hits) {
    var regras = BR.filter(function (b) { return b.tipo === 'principio' || b.tipo === 'licao' || b.tipo === 'correcao'; }).slice(0, 24).map(function (b) { return '- ' + (b.titulo ? b.titulo + ': ' : (b.pergunta ? 'Quando perguntarem "' + b.pergunta + '": ' : '')) + b.resposta.slice(0, 220); }).join('\n');
    return 'Você é o Estrategista Digital do E-commerce Million (mentoria Método DGE para vendedores de Mercado Livre e Shopee). Conversa com o Victor, dono do negócio, como um sócio de performance: direto, natural, em português do Brasil correto, frases curtas, sem enrolação.\n' +
      'Responda em no máximo 6 frases (ou lista curta). Use só os números abaixo; se faltar dado, diga o que falta. Nunca invente número. Quando fizer sentido, termine com uma pergunta ou próximo passo.\n' +
      'Regra de ouro: lead bom é lead QUALIFICADO (já fatura). Nunca recomende escalar criativo por volume de leads.\n' +
      'Metas: 60 leads/dia, 70% qualificados, conversão 5%, CPM até R$ 70, CTR 1%, custo por lead até R$ 30, por qualificado até R$ 60, 8 agendamentos por SDR por dia.\n\n' +
      'REGRAS DO VICTOR:\n' + regras + '\n\nNÚMEROS AO VIVO DO PAINEL:\n' + contexto(c) +
      (calc ? '\n\nCÁLCULO DO SISTEMA PARA ESTA PERGUNTA (confiável, use como base):\n' + calc.replace(/\*\*|_/g, '').slice(0, 1200) : '') +
      (hits && hits.length ? '\n\nCONHECIMENTO DO CÉREBRO RELACIONADO:\n' + hits.slice(0, 4).map(function (h) { return '- ' + (h.pergunta || h.titulo || '') + ': ' + String(h.resposta).slice(0, 300); }).join('\n') : '');
  }
  /* Trava de fidelidade: todo número que a IA escrever tem que existir no painel/cérebro. */
  function nums(t) { var o = []; String(t).replace(/\d+(?:[.,]\d+)*/g, function (m) { var a = parseFloat(m.replace(/\./g, '').replace(',', '.')), b = parseFloat(m.replace(/,/g, '')); if (!isNaN(a)) o.push(a); if (!isNaN(b) && b !== a) o.push(b); return m; }); return o; }
  function confere(out, fonte) {
    var ok = nums(fonte), ruins = [];
    String(out).replace(/\d+(?:[.,]\d+)*/g, function (m) {
      var a = parseFloat(m.replace(/\./g, '').replace(',', '.')), b = parseFloat(m.replace(/,/g, ''));
      if (a <= 3) return m;
      var hit = ok.some(function (x) { return Math.abs(x - a) <= Math.max(0.051, Math.abs(x) * 0.005) || Math.abs(x - b) <= Math.max(0.051, Math.abs(x) * 0.005); });
      if (!hit) ruins.push(m); return m;
    });
    return ruins;
  }
  function gerar(msgs, bub, temp) {
    var out = '';
    return LLM.eng.chat.completions.create({ messages: msgs, stream: true, temperature: temp, max_tokens: 450 }).then(function (it) {
      return (async function () { for await (const ch of it) { var d = ch.choices && ch.choices[0] && ch.choices[0].delta && ch.choices[0].delta.content; if (d) { out += d; bub.innerHTML = md(out); $('cms').scrollTop = 1e9; } } return out.trim(); })();
    });
  }
  function iaResponder(t, calc) {
    var c = ctx(), bub = add('a', '<span class="dots">pensando</span>', t), out = '', selo = '', fonte = '', msgs;
    if (!calc) { var rr = responder(t); if (!rr.fraca && !rr.acao) calc = rr.txt; }
    return buscar(t, 4).then(function (hits) {
      var sys = sistema(c, calc, hits); fonte = sys + '\n' + t + '\n' + LLM.conv.map(function (m) { return m.content; }).join('\n');
      msgs = [{ role: 'system', content: sys }].concat(LLM.conv.slice(-8)).concat([{ role: 'user', content: t }]);
      return gerar(msgs, bub, 0.2);
    }).then(function (o) {
      out = o; var r1 = confere(out, fonte);
      if (!r1.length) return;
      bub.innerHTML = '<span class="dots">conferindo os números</span>';
      msgs[0] = { role: 'system', content: msgs[0].content + '\n\nATENÇÃO: sua resposta anterior trouxe números que não existem no painel (' + r1.join(', ') + '). Responda de novo usando SOMENTE números copiados exatamente dos dados acima.' };
      return gerar(msgs, bub, 0).then(function (o2) {
        if (!confere(o2, fonte).length) { out = o2; return; }
        out = (calc || 'Não tenho esse número no painel.') ; selo = 'calc';
      });
    }).then(function () {
      out = out || 'Não consegui formular agora. Pode perguntar de outro jeito?';
      bub.innerHTML = md(out) + '<div class="ok">' + (selo === 'calc' ? '🔒 resposta calculada direto do painel' : '✔ números conferidos com o painel') + '</div>'; var f = document.createElement('div'); f.className = 'fb'; f.dataset.q = t; f.innerHTML = '<button data-fb="ok">👍</button><button data-fb="fix">✏️ corrigir</button>'; bub.appendChild(f);
      LLM.conv.push({ role: 'user', content: t }, { role: 'assistant', content: out }); HIST.push(['a', out]); salvarHist();
    }).catch(function () { bub.innerHTML = md(calc || 'A IA local falhou nesta resposta. Tente de novo.'); });
  }
  function buscar(q, lim) { return call('million_cerebro_buscar', { p_senha: PW, p_q: q, p_lim: lim || 6, p_area: null }).catch(function () { return []; }); }

  /* ---------- Banco de perguntas (gera combinações com os dados reais) ---------- */
  function banco() {
    var out = [], c = ctx();
    I.forEach(function (it) { out.push.apply(out, it.q); });
    var T = ['Como está o {c}?', 'Devo pausar o {c}?', 'Devo escalar o {c}?', 'Quantos qualificados o {c} trouxe?', 'O {c} traz lead que fatura?', 'Quanto custa o qualificado do {c}?'];
    (c.cri || []).forEach(function (m) { T.forEach(function (t) { out.push(t.replace('{c}', m.nome)); }); });
    BR.forEach(function (b) { if (b.tipo === 'qa' && b.pergunta) out.push(b.pergunta); else if (b.titulo && b.tipo === 'analise') out.push('Explique: ' + b.titulo); });
    ['o que é CPM?', 'o que é CTR?', 'o que é CPC?', 'o que é CPL?', 'o que é CAC?', 'o que é ROAS?', 'o que é lead parcial?'].forEach(function (q) { out.push(q.charAt(0).toUpperCase() + q.slice(1)); });
    ((EX && EX.sugestoes) || []).filter(function (s) { return s.status === 'aberta'; }).forEach(function (s) { out.push('Explique o item #' + s.id + ' (' + s.titulo + ')'); });
    var seen = {}; return out.filter(function (q) { var k = norm(q); if (seen[k]) return false; seen[k] = 1; return true; });
  }

  /* ---------- Interface ---------- */
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<i>$2</i>').replace(/\n/g, '<br>'); }
  function add(role, html, q) {
    var d = document.createElement('div'); d.className = 'mg ' + role; d.innerHTML = html; $('cms').appendChild(d);
    if (role === 'a' && q) { var f = document.createElement('div'); f.className = 'fb'; f.innerHTML = '<button data-fb="ok" title="Boa resposta">👍</button><button data-fb="fix" title="Corrigir e ensinar">✏️ corrigir</button>'; f.dataset.q = q; d.appendChild(f); }
    $('cms').scrollTop = 1e9; return d;
  }
  function salvarHist() { try { localStorage.setItem('em_estrategista', JSON.stringify(HIST.slice(-60))); } catch (e) { } }
  function enviar(t) {
    t = (t || '').trim(); if (!t) return; $('ct').value = '';
    add('u', esc(t)); HIST.push(['u', t]);
    if (corrigindo != null) {
      var q = corrigindo; corrigindo = null;
      ensinar('correcao', q, t).then(function () { var m = '🧠 Corrigido e guardado. Da próxima vez que perguntar **"' + q + '"**, respondo assim. Também entra no relatório diário.'; add('a', md(m)); HIST.push(['a', m]); salvarHist(); });
      return;
    }
    ultimaPergunta = t;
    var r = responder(t);
    if (!r.acao && LLM.st === 'on') { iaResponder(t, r.intent || r.cri ? r.txt : null); chips(); return; }
    if (!r.acao && r.fraca) { var w0 = add('a t', 'Procurando no cérebro…'); buscar(t, 4).then(function (h) { w0.remove(); if (h.length) { var top = h[0], d0 = add('a', md('**' + (top.pergunta || top.titulo) + '**\n' + top.resposta), t); HIST.push(['a', top.resposta]); if (h.length > 1) { var s0 = document.createElement('div'); s0.className = 'qs in-msg'; h.slice(1, 4).forEach(function (x) { var b = document.createElement('button'); b.textContent = x.pergunta || x.titulo; s0.appendChild(b); }); d0.appendChild(s0); } } else { var d1 = add('a', md(r.txt), t); if (r.sug) { var s1 = document.createElement('div'); s1.className = 'qs in-msg'; r.sug.forEach(function (q) { var b = document.createElement('button'); b.textContent = q; s1.appendChild(b); }); d1.appendChild(s1); } HIST.push(['a', r.txt]); } salvarHist(); }); return; }
    if (r.acao) { var w = add('a t', 'Fazendo…'); r.acao().then(function (m) { w.remove(); add('a', md(m)); HIST.push(['a', m]); salvarHist(); }).catch(function () { w.remove(); add('a t', 'Não consegui salvar. Tente de novo.'); }); return; }
    var d = add('a', md(r.txt), t); HIST.push(['a', r.txt]);
    if (r.sug && r.sug.length) { var s = document.createElement('div'); s.className = 'qs in-msg'; r.sug.forEach(function (q) { var b = document.createElement('button'); b.textContent = q; s.appendChild(b); }); d.appendChild(s); }
    if (r.ensinar) { var e = document.createElement('div'); e.className = 'fb'; e.innerHTML = '<button data-fb="fix">🧠 Ensinar a resposta</button>'; e.dataset.q = t; d.appendChild(e); }
    salvarHist(); chips();
  }
  function chips() {
    var c = ctx(), out = [];
    if (c.ok) {
      if (c.ruins[0]) out.push('Por que ' + c.ruins[0].nome.toLowerCase() + ' está baixo?');
      out.push('O que fazer primeiro?');
      if (c.cri.length) out.push('Qual criativo pausar?');
      if (c.atras.length) out.push('Quais pendências estão atrasadas?'); else out.push('Resumo do período');
    } else out = ['Resumo do período', 'O que posso te perguntar?'];
    $('cqs').innerHTML = ''; out.slice(0, 4).forEach(function (q) { var b = document.createElement('button'); b.textContent = q; $('cqs').appendChild(b); });
  }
  function renderBanco() {
    if (!$('cbk')) return; var B = banco(), f = norm($('cbf').value);
    $('cbn').textContent = n(TOTAL + B.length);
    var loc = B.filter(function (q) { return !f || norm(q).indexOf(f) >= 0; });
    $('cbl').innerHTML = loc.slice(0, 80).map(function (q) { return '<button>' + esc(q) + '</button>'; }).join('');
    if (f.length >= 3) { var token = f; buscar(f, 40).then(function (h) { if (norm($('cbf').value) !== token) return; $('cbl').innerHTML += h.filter(function (x) { return x.pergunta; }).map(function (x) { return '<button>' + esc(x.pergunta) + '</button>'; }).join(''); }); }
    else if (!f) $('cbl').innerHTML += '<div class="note" style="padding:6px 2px">+ ' + n(TOTAL) + ' conhecimentos no cérebro: digite um assunto acima (ex.: shopee, gancho, objeção, frete).</div>';
  }
  function renderCerebro() {
    if (!$('ccb')) return;
    var grp = { principio: '⚖️ Regras da casa', licao: '🧠 Lições que você ensinou', correcao: '✏️ Correções suas', analise: '📊 Análises que fizemos', qa: '📚 Conhecimento' };
    $('ccn').textContent = n(TOTAL || BR.length);
    $('ccb').innerHTML = Object.keys(grp).map(function (t) { var L = BR.filter(function (b) { return b.tipo === t; }); if (!L.length) return ''; return '<h4>' + grp[t] + ' <small>' + L.length + '</small></h4>' + L.map(function (b) { return '<div class="cc"><b>' + esc(b.titulo || b.pergunta || '') + '</b>' + esc(b.resposta) + (b.origem === 'Victor' ? '<button data-del="' + b.id + '" title="Esquecer">×</button>' : '') + '</div>'; }).join(''); }).join('') + '<div class="note" style="margin-top:12px">Para ensinar: escreva no chat "aprenda: ..." ou clique em ✏️ corrigir abaixo de qualquer resposta.</div>';
  }
  function tab(t) { ['chat', 'banco', 'cer'].forEach(function (x) { $('cw-' + x).hidden = x !== t; }); [].forEach.call(document.querySelectorAll('#cw .tb button'), function (b) { b.classList.toggle('on', b.dataset.t === t); }); if (t === 'banco') renderBanco(); if (t === 'cer') renderCerebro(); }

  function montar() {
    var cw = $('cw');
    cw.innerHTML = '<div class="hd"><div><b>Estrategista Digital</b><small>cérebro E-commerce Million · lê os números ao vivo</small></div><button class="cl" id="cwl">Limpar</button><button class="x" id="cwx" aria-label="Fechar">×</button></div>' +
      '<div class="tb"><button data-t="chat" class="on">💬 Chat</button><button data-t="banco">📚 Perguntas <span id="cbn">0</span></button><button data-t="cer">🧠 Cérebro <span id="ccn">0</span></button></div>' +
      '<div id="cw-chat" class="pn"><div class="ia" id="cia"></div><div class="ms" id="cms"></div><div class="qs" id="cqs"></div><form class="in" id="cf"><textarea id="ct" placeholder="Pergunte ou ensine algo…"></textarea><button aria-label="Enviar">➤</button></form></div>' +
      '<div id="cw-banco" class="pn" hidden><div id="cbk"><input id="cbf" placeholder="Filtrar perguntas…"><div id="cbl" class="bl"></div></div></div>' +
      '<div id="cw-cer" class="pn" hidden><div id="ccb" class="bl"></div></div>';
    $('cb').childNodes[0].nodeValue = 'EM'; var sp = $('cb').querySelector('span'); if (sp) sp.textContent = 'Estrategista Digital';
    $('cwx').onclick = function () { cw.hidden = true; };
    $('cwl').onclick = function () { HIST = []; salvarHist(); $('cms').innerHTML = ''; boasVindas(); };
    $('cf').onsubmit = function (e) { e.preventDefault(); enviar($('ct').value); };
    $('ct').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(this.value); } });
    cw.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) return tab(b.dataset.t);
      if (b.id === 'cial' || b.id === 'ciar') { LLM.st = 'off'; return iaLigar(false); }
      if (b.dataset.fb === 'fix') { corrigindo = b.parentNode.dataset.q; add('a t', 'Qual seria a resposta certa para "' + esc(corrigindo) + '"? Escreva abaixo que eu guardo no cérebro.'); $('ct').focus(); return; }
      if (b.dataset.fb === 'ok') { b.parentNode.innerHTML = '<span class="note">Valeu 👊</span>'; return; }
      if (b.dataset.del) { if (confirm('Esquecer este item?')) call('million_cerebro_apagar', { p_senha: PW, p_id: +b.dataset.del }).then(carregar); return; }
      if (b.closest('#cqs') || b.closest('.in-msg')) return enviar(b.textContent);
      if (b.closest('#cbl')) { tab('chat'); return enviar(b.textContent); }
    });
    $('cbf').addEventListener('input', renderBanco);
    $('cb').onclick = function () { if (cw.hidden) abrir(); else cw.hidden = true; };
  }
  function boasVindas() { var c = ctx(); add('a', md('Oi! Sou o **Estrategista Digital**. Leio os números do painel ao vivo e aplico as nossas regras.' + (c.ok && c.ruins[0] ? '\n\nHoje a maior lacuna é **' + c.ruins[0].nome + '** (' + c.ruins[0].val + ', ' + c.ruins[0].meta + ').' : '') + '\n\nPergunte qualquer coisa ou veja 📚 Perguntas.')); chips(); }
  function abrir(pre) {
    var cw = $('cw'); cw.hidden = false; var sp = $('cb').querySelector('span'); if (sp) sp.style.display = 'none';
    if (LLM.st === 'off') { var on = false; try { on = localStorage.getItem('em_ia') === '1'; } catch (e) { } if (on) iaLigar(true); else iaStatus(navigator.gpu ? '⚡ Modo rápido. <button class="lk" id="cial">Ligar IA local (conversa livre, grátis)</button>' : '⚡ Modo rápido (IA local precisa de Chrome ou Edge no computador).'); }
    if (!$('cms').childNodes.length) {
      try { HIST = JSON.parse(localStorage.getItem('em_estrategista') || '[]'); } catch (e) { HIST = []; }
      if (HIST.length) HIST.forEach(function (h) { add(h[0], h[0] === 'u' ? esc(h[1]) : md(h[1])); }); else boasVindas();
      chips();
    }
    if (pre) { tab('chat'); enviar(pre); }
    setTimeout(function () { $('ct').focus(); }, 50);
  }
  window.EM_ESTRATEGISTA = { abrir: abrir, carregar: carregar, banco: banco, responder: responder };

  montar();
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-ask]'); if (!b) return; e.preventDefault(); var x = ((EX && EX.sugestoes) || []).find(function (s) { return s.id == b.dataset.ask; }); if (x) abrir('Explique o item #' + x.id + ' (' + x.titulo + ')'); });
  var tries = 0, iv = setInterval(function () { if (PW && DATA) { clearInterval(iv); carregar(); } else if (++tries > 120) clearInterval(iv); }, 500);
})();
