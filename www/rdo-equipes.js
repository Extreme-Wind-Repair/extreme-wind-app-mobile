/* rdo-equipes.js — card "Novo projeto" (campos de escolha) + Busca de equipes (#equipes)
 * Reunião Diária / Extreme Wind.  Autônomo: não altera campos, blocos nem funções existentes.
 *
 * O que faz
 *  1) Barra de blocos: acrescenta o 6º item "Equipes" (lupa em SVG). Usa o mesmo mecanismo dos
 *     outros itens (data-block="equipes" -> <div class="block-view" id="equipes">), então o
 *     código existente da barra continua valendo sem nenhuma alteração.
 *  2) Modal "Novo Projeto": mantém Projeto/Cliente/Supervisor/Técnico 1-3 como estão e acrescenta
 *     os campos de escolha (Cliente p/ equipe, Atividade, Abrangência, Formação) e o campo
 *     somente leitura "Equipe" (indicação do sistema; só a alternativa nº 1).
 *  3) Página #equipes: Busca com as mesmas escolhas; lista todas as alternativas.
 *
 * Dados: NÃO ficam neste arquivo, nem no repositório, nem em URL pública. Não há JSON estático nem URL de dados no front.
 *  - Cada consulta é um POST autenticado: EWAuth.post({action:'indicarEquipes', cli, atv, abr, qtd, n}) no backend de LOGIN
 *    (Equipes_login.gs). O servidor só responde a ADMIN, EDITOR e SERVICO; qualquer outro caso volta {ok:false,motivo:'NEGADO'}.
 *  - Perfil sem permissão (ou EWAuth ausente): a lupa e o card NÃO aparecem. Mesmo assim, se o servidor devolver NEGADO/SESSAO
 *    (sessão expirada, perfil alterado), a tela mostra "sem permissão ou sessão expirada" e nunca inventa equipe.
 *  - Requer a página carregar ew-auth.js (EWAuth) antes deste arquivo, ou ao menos até 15 s depois.
 *
 * Técnicos titulares de equipes de qualquer parque do RDO (Blocos 1, 2 e 3) são excluídos NO SERVIDOR, a cada consulta.
 */
(function () {
  'use strict';
  if (window.__rdoEquipesLoaded) return; window.__rdoEquipesLoaded = true;

  var CLIENTES = [['ge', 'GE'], ['siemens', 'Siemens'], ['nordex', 'Nordex']];
  var ATIVIDADES = [
    ['inspecao_cordas', 'Inspeção (cordas)', 'c'], ['mcu', 'MCU (cordas)', 'c'], ['reparo_cordas', 'Reparo (cordas)', 'c'],
    ['troca_tip', 'Troca de TIP (cordas)', 'c'], ['tower_light', 'Tower light (cordas)', 'c'],
    ['hibrida', 'Híbrida (cordas + solo/interna)', 'c'],
    ['reparo_solo', 'Reparo solo', 's'], ['inspecao_solo', 'Inspeção solo', 's'], ['inspecao_interna', 'Inspeção interna', 's']
  ];
  
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) {
    return String(s || '').split(/\s[—–-]\s/)[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
  }

  /* ---------- CSS (prefixo rdoeq-, só variáveis já existentes na página) ---------- */
  var css = [
    '.block-btn.rdoeq-tab svg{width:16px;height:16px;flex:none;margin-right:5px;stroke:currentColor;fill:none;stroke-width:2.4;stroke-linecap:round}',
    '.rdoeq-box{background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin:0 0 12px;font-size:13px;color:var(--text)}',
    '.rdoeq-box .rdoeq-rot{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.02em;margin-bottom:5px}',
    '.rdoeq-sel{display:block;width:100%;margin-top:5px;padding:8px 10px;font-size:14px;background:var(--panel2);border:1px solid var(--line);border-radius:6px;color:var(--text);font-family:inherit}',
    '.rdoeq-sel:focus{outline:none;border-color:var(--brand)}',
    '.rdoeq-pos{margin-top:3px;display:flex;flex-wrap:wrap;gap:2px 12px;font-size:12px;line-height:1.4}',
    '.rdoeq-pos span{color:var(--ok)}',
    'body.light-mode .rdoeq-pos span{color:#0b6b4a}',
    '.rdoeq-cinto{margin-top:10px;padding-top:8px;border-top:1px solid var(--line);font-size:13px;line-height:1.5}',
    '.rdoeq-cinto small{color:var(--muted)}',
    '.rdoeq-cinto .rdoeq-cg{margin-top:6px}',
    '.rdoeq-field{display:block;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.02em;margin-bottom:12px}',
    '.rdoeq-field[hidden]{display:none}',
    '.rdoeq-memb{padding:2px 0}',
    '.rdoeq-rh small{color:#b42318;font-weight:600;font-size:11.5px}',
    '.rdoeq-memb small,.rdoeq-tag{color:var(--muted);font-size:11.5px}',
    '.rdoeq-foot{font-size:11.5px;color:var(--muted);margin-top:6px}',
    '.rdoeq-foot a{color:var(--brand);cursor:pointer;text-decoration:underline}',
    '.rdoeq-warn{border-left:4px solid var(--warn,#d89a1f);background:var(--panel2);padding:10px 12px;border-radius:6px;margin:0 0 12px;font-size:13px}',
    '.rdoeq-bar{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:14px}',
    '.rdoeq-bar .rdoeq-field{flex:1 1 180px;min-width:0;margin:0}',
    '.rdoeq-team{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:10px}',
    '.rdoeq-team h3{margin:0 0 6px;font-size:13px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}',
    '.rdoeq-team.folga{opacity:.82;border-style:dashed}',
    '.rdoeq-meta{font-size:11.5px;color:var(--muted);margin:0 0 12px}',
    '.rdoeq-mascote{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:13px;padding:4px 0}',
    '.rdoeq-mascote img{height:72px;width:auto;flex:none;animation:rdoeqFlutua 1.6s ease-in-out infinite;filter:drop-shadow(0 3px 4px rgba(0,0,0,.35))}',
    '.rdoeq-foot img.rdoeq-mini{height:26px;width:auto;vertical-align:middle;margin-right:6px}',
    '@keyframes rdoeqFlutua{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}',
    /* Bloco 3: sem colunas de Bonificação (projetos ainda não iniciados) e certificações na mesma linha do técnico */
    '#b3 .bonus-th,#b3 .bonus-group,#b3 .bonus-td,#b3 .bonus-fill,#b3 .bonus-mot-th,#b3 .bonus-mot-td{display:none !important}',
    '#b3 table thead tr + tr{display:none}',
    '#b3 td.cert-td{white-space:nowrap;min-width:max-content}',
    '#b3 td.cert-td .tech-cert-badges{flex-wrap:nowrap;display:inline-flex;gap:4px;align-items:center}',
    '#b3 td.cert-td .badge-cert{white-space:nowrap}',
    '#b3 .ab-daycol:has(>[data-rh-box]){flex:1 1 630px;min-width:210px;max-width:630px}',
    '#b3 .rh-box[data-rh-box]{width:100%;min-width:0;box-sizing:border-box}',
    '#b3 .rh-box[data-rh-box] .rh-txt{min-width:0;overflow-wrap:anywhere;word-break:break-word;white-space:pre-wrap}',   /* 26/10/2026 (Robson): Observações gerais do Bloco 3 com 3x o comprimento (210 -> 630 px), para o texto não crescer para baixo */
    '@media (prefers-reduced-motion:reduce){.rdoeq-mascote img{animation:none}}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- dados (sempre ao vivo, POST autenticado) ---------- */
  var PERFIS_OK = ['ADMIN', 'EDITOR', 'SERVICO'];
  function permitido() {
    try { var i = (typeof EWAuth === 'object' && EWAuth && EWAuth.info) ? EWAuth.info() : null; return !!(i && PERFIS_OK.indexOf(String(i.perfil)) >= 0); } catch (e) { return false; }
  }
  var MSG_NEGADO = 'Sem permissão ou sessão expirada.';
  function negadoErr() { var e = new Error(MSG_NEGADO); e.negado = true; return e; }
  function obter(f, n) {
    if (typeof EWAuth !== 'object' || !EWAuth || !EWAuth.post) return Promise.reject(negadoErr());
    return EWAuth.post({ action: 'indicarEquipes', cli: f.cli, atv: f.atv, abr: f.abr, qtd: f.qtd, uf: f.abr === 'exterior' ? '' : (f.uf || ''), dt: f.dt || '', n: n || 0 }).then(function (j) {
      if (j && (j.motivo === 'NEGADO' || j.motivo === 'SESSAO')) throw negadoErr();
      if (!j || j.ok !== true || !j.equipes) throw new Error(j && j.error ? j.error : (j && j.motivo ? 'servidor: ' + j.motivo : 'resposta inesperada'));
      return { c: { faltam: j.faltam, aviso_contratacao: j.aviso_contratacao, perfis_contratar: [] }, equipes: j.equipes, vivo: true, gerado_em: j.gerado_em };
    });
  }
  function msgErro(e, prefixo) { return e && e.negado ? MSG_NEGADO : prefixo + ' (' + (e && e.message) + ').'; }
  var CLI_NOME = { ge: 'GE', siemens: 'Siemens', nordex: 'Nordex' };
  function nota1(n) { return (typeof n === 'number' && isFinite(n)) ? n.toFixed(1).replace('.', ',') : ''; }
  function membrosHtml(eq, atv, cli) {
    return eq.membros.map(function (m) {
      var fortes = [];
      if (m.hist) fortes.push('Experiência comprovada na atividade');
      if (m.dias > 0) fortes.push(esc(m.dias) + ' dias em ' + esc(CLI_NOME[cli] || 'cliente'));
      var pos = (m.pontos && m.pontos.length) ? m.pontos : fortes;   // pontos positivos calculados no servidor; sem eles, usa os antigos
      return '<div class="rdoeq-memb">' + esc(m.nome) + ' <small>(' + esc(m.nivel) + ')' + (nota1(m.nota) ? ' · Nota ' + nota1(m.nota) : '') + (m.hist ? '' : ' · sem histórico comprovado na atividade') + '</small>' +
        (m.indisp ? '<div class="rdoeq-rh"><small>INDISPONÍVEL hoje — RH entrar em contato (mat. ' + esc(m.mat) + (m.rh ? ' · ' + esc(m.rh) : '') + ')</small></div>' : '') +
        (pos.length ? '<div class="rdoeq-pos">' + pos.map(function (x) { return '<span>\u2713 ' + esc(x) + '</span>'; }).join('') + '</div>' : '') + '</div>';
    }).join('');
  }

  /* ---------- seletores ---------- */
  function opts(arr, vazioTxt) { return '<option value="">' + vazioTxt + '</option>' + arr.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join(''); }
  function ler(pref, root) {
    function v(id) { var e = root.querySelector('#' + pref + id); return e ? e.value : ''; }
    var atv = v('Atv'), c = ATIVIDADES.filter(function (a) { return a[0] === atv; })[0], cordas = c && c[2] === 'c';
    var dtTopo = root.querySelector('#npDataInicio');   // Novo Projeto: a busca usa a Data Prevista Início de cima
    return { cli: v('Cli'), atv: atv, abr: v('Abr'), uf: v('Uf'), dt: v('Dt') || (dtTopo ? dtTopo.value : ''), dur: v('Dur'), cid: String(v('Cid') || '').trim(), card: String(v('Card') || '').trim(), qtd: cordas ? '3' : v('For'), cordas: cordas };
  }
  function aplicarRegras(pref, root) {
    var abr = root.querySelector('#' + pref + 'Abr').value, selC = root.querySelector('#' + pref + 'Cli'), selA = root.querySelector('#' + pref + 'Atv'), sf = root.querySelector('#' + pref + 'For');
    function restringe(sel, fn) { Array.prototype.forEach.call(sel.options, function (o) { if (!o.value) return; o.disabled = !fn(o.value); o.hidden = o.disabled; if (o.disabled && sel.value === o.value) sel.value = ''; }); }
    restringe(selC, function (v) { return abr !== 'exterior' || v === 'nordex'; });
    restringe(selA, function (v) { var a = ATIVIDADES.filter(function (x) { return x[0] === v; })[0]; return abr !== 'exterior' || a[2] === 'c'; });
    var f = ler(pref, root), ehSolo = f.atv && !f.cordas;
    sf.closest('.rdoeq-field').hidden = !ehSolo; if (!ehSolo) sf.value = '';
    var sk = root.querySelector('#' + pref + 'Card'); if (sk) { var ehGE = false;   /* 02/12/2026: caixa Card retirada de todos os projetos */ sk.closest('.rdoeq-field').hidden = !ehGE; if (!ehGE) sk.value = ''; }
    var su = root.querySelector('#' + pref + 'Uf'); if (su) { su.closest('.rdoeq-field').hidden = abr === 'exterior'; if (abr === 'exterior') su.value = ''; }   // UF só vale para projeto no Brasil
  }
  var DURACOES = [['1 semana', '1 semana'], ['15 dias', '15 dias'], ['1 mês', '1 mês'], ['2 meses', '2 meses'], ['3 meses', '3 meses'], ['4 meses', '4 meses'], ['5 meses', '5 meses'], ['6 meses', '6 meses']];
  var UFS = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');
  function camposHtml(pref) {
    return '<label class="rdoeq-field">Cliente<select class="rdoeq-sel" id="' + pref + 'Cli">' + opts(CLIENTES, 'Selecione…') + '</select></label>' +
      '<label class="rdoeq-field">Atividade<select class="rdoeq-sel" id="' + pref + 'Atv">' + opts(ATIVIDADES, 'Selecione…') + '</select></label>' +
      '<label class="rdoeq-field">Abrangência<select class="rdoeq-sel" id="' + pref + 'Abr"><option value="">Selecione…</option><option value="brasil">Brasil</option><option value="exterior">Exterior</option></select></label>' +
      '<label class="rdoeq-field">Local do projeto (UF)<select class="rdoeq-sel" id="' + pref + 'Uf"><option value="">Não informar</option>' + UFS.map(function (u) { return '<option value="' + u + '">' + u + '</option>'; }).join('') + '</select></label>' +
      (pref === 'rdoeqM' ? '<label class="rdoeq-field" hidden>Nº do Card (GE)<input type="text" inputmode="numeric" class="rdoeq-sel" id="' + pref + 'Card" maxlength="20" placeholder="Ex.: 564"></label>' : '') +   /* 30/11/2026 (Robson): padrão GE - card nasce com a caixa Card */
      (pref === 'rdoeqM' ? '<label class="rdoeq-field">Cidade do projeto<input type="text" class="rdoeq-sel" id="' + pref + 'Cid" maxlength="60" placeholder="Ex.: Parazinho"></label>' : '') +
      (pref === 'rdoeqM'   /* 28/11/2026 (Robson): no Novo Projeto a data de início fica só no campo de cima; aqui vira a DURAÇÃO prevista */
        ? '<label class="rdoeq-field">Previsão de duração do projeto<select class="rdoeq-sel" id="' + pref + 'Dur" title="Ao entrar no Bloco 1, a previsão de término é calculada: data de entrada + duração">' + opts(DURACOES, 'Selecione…') + '</select></label>'
        : '<label class="rdoeq-field">Previsão de início<input type="date" class="rdoeq-sel" id="' + pref + 'Dt" title="Opcional: considera também técnicos cujo projeto atual termina antes desta data"></label>') +
      '<label class="rdoeq-field" hidden>Formação<select class="rdoeq-sel" id="' + pref + 'For"><option value="">Selecione…</option><option value="2">Dupla</option><option value="3">Trio</option></select></label>';
  }
  function completo(f) { return f.cli && f.atv && f.abr && f.qtd; }

  /* ---------- 2) campos no modal "Novo Projeto" ----------
     Só o necessário: Projeto, Supervisor (originais) + Cliente (lista), Atividade, Abrangência (e Formação p/ solo) + equipe indicada.
     Os campos originais Cliente (texto) e Técnico 1-3 (manuais) ficam ocultos e são PREENCHIDOS por este arquivo, então o
     "Acrescentar" original grava o cliente e os técnicos indicados sem nenhuma mudança na função da página. */

  /* ---------- cintos / EPI por projeto (lista vinda do servidor, atrás do login) ---------- */
  var CINTOS = null, cintosPedido = false;
  var UF_RE = /\s(al|ba|ce|ma|pe|pi|rn|rs|mx|pb|se|sp|rj|es|mg|pr|sc|go|mt|ms|df|to|pa|am|ap|ac|ro|rr)$/;
  function partes(txt) {
    var s = String(txt || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/^parques?\s+/, '').replace(/\s*[-–]\s*([a-z]{2})$/, ' $1'); // 02/12: "Chuí-RS" = "Chuí RS"
    var m = s.match(UF_RE);
    return { full: s, base: m ? s.replace(UF_RE, '') : s, uf: m ? m[1] : '' };
  }
  function carregarCintos() {
    if (CINTOS || cintosPedido || typeof EWAuth !== 'object' || !EWAuth || !EWAuth.post) return;
    cintosPedido = true;
    EWAuth.post({ action: 'indicarEquipes', modo: 'cintos' }).then(function (j) {
      if (!j || j.ok !== true || !j.cintos) { cintosPedido = false; return; }
      CINTOS = j.cintos.map(function (r) { var p = partes(r[1]); return { cli: r[0], nome: r[1].trim(), tec: r[2], linha: r[3], cinto: r[4], ca: r[5], trava: r[6], tal: r[7], full: p.full, base: p.base, uf: p.uf }; });
      var dl = document.getElementById('rdoeqProjList');
      if (dl) { var vistos = {}; dl.innerHTML = CINTOS.filter(function (e) { if (vistos[e.nome]) return false; vistos[e.nome] = 1; return true; }).map(function (e) { return '<option value="' + esc(e.nome) + '" label="' + esc(e.cli) + '"></option>'; }).join(''); }
      mostrarCinto();
      cintosParaCards();
    }).catch(function () { cintosPedido = false; });
  }
  function achaCintos(txt) {
    if (!CINTOS) return [];
    var t = partes(txt); if (t.full.length < 3) return [];
    var ex = CINTOS.filter(function (e) { return e.full === t.full; });
    if (ex.length) return ex;
    return CINTOS.filter(function (e) { return e.base === t.base && (!t.uf || !e.uf || t.uf === e.uf); });
  }
  var cintoSujo = false;   // true quando a pessoa digitou no campo: a lista nunca sobrescreve edição humana
  function linhaCinto(e) {
    var l = [];
    if (e.linha) l.push('Linha de vida: ' + e.linha);
    if (e.cinto) l.push('Cinto: ' + e.cinto + (e.ca ? ' (CA ' + e.ca + ')' : ''));
    if (e.trava) l.push('Trava-quedas: ' + e.trava);
    if (e.tal) l.push('Talabarte: ' + e.tal);
    return l.join(' · ');
  }
  /* 30/11/2026 (Robson): CINTOS NOS CARDS AUTOMÁTICO. A caixa "Cintos de Alpinismo" de cada card vinha de uma lista fixa
     (13 projetos, de 20/10). Agora vem da Lista de Cintos por Parque (ao vivo), pelo nome do parque. O que alguém digitar
     na caixa (coluna Cintos da RD_Parques) continua mandando; os 13 valores antigos ficam como estavam.
     Apelidos confirmados pelo Robson: VSM1 = VSM I, VAM/VPA = Vila Amazonas e Vila Pará, VDB = Ventos da Bahia, LDV = Lagoa dos Ventos. */
  var APELIDO_PARQUE = [[/^vsm ?1\b/, 'vsm i'], [/^vam ?\/? ?vpa\b/, 'vila amazonas e vila para'], [/^vdb\b/, 'ventos da bahia'], [/^ldv\b/, 'lagoa dos ventos'], [/^udv\b/, 'uniao dos ventos']];   // 02/12: UDV = União dos Ventos
  function chaveParque(nome) {
    var s = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/\s*-\s*eq\.?\s*\d+.*$/, '').replace(/[^a-z0-9\/ ]/g, ' ').replace(/\s+/g, ' ').trim();
    APELIDO_PARQUE.forEach(function (a) { if (a[0].test(s)) s = a[1]; });
    return s.replace(/\//g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* 02/12/2026 (Robson): mesmo parque com cinto diferente por fabricante (ex.: Lagoa dos Ventos NORDEX x Lagoa dos Ventos III GE):
     usa a linha do mesmo fabricante do card quando existir. */
  function cintosDoParque(nome, fab) {
    var r = cintosDoParque0(nome);
    var f = String(fab || '').trim().toLowerCase(); if (!f || !CINTOS) return r;
    var doFab = function (e) { return String(e.cli || '').trim().toLowerCase() === f; };
    var rf = r.filter(doFab); if (rf.length) return rf;
    var k = chaveParque(nome);
    var fam = CINTOS.filter(function (e) { return doFab(e) && e.base && e.base.indexOf(k + ' ') === 0; });
    return fam.length ? fam : r;
  }
  function cintosDoParque0(nome) {
    if (!CINTOS) return [];
    var k = chaveParque(nome); if (k.length < 3) return [];
    var ex = CINTOS.filter(function (e) { return e.base === k || e.full === k; });
    if (ex.length) return ex;
    var melhor = '';   // nome da lista que é o começo do nome do parque (ex.: "oitis" em "oitis mcu"); fica o mais longo
    CINTOS.forEach(function (e) { if (e.base && (k + ' ').indexOf(e.base + ' ') === 0 && e.base.length > melhor.length) melhor = e.base; });
    if (melhor) return CINTOS.filter(function (e) { return e.base === melhor; });
    /* 01/12: nome do parque contido no nome da lista (ex.: "vila para" em "vila amazonas e vila para"); só se for UM parque da lista */
    var bases = {}; CINTOS.forEach(function (e) { if (e.base && (' ' + e.base + ' ').indexOf(' ' + k + ' ') >= 0) bases[e.base] = 1; });
    var bs = Object.keys(bases);
    if (bs.length === 1) return CINTOS.filter(function (e) { return e.base === bs[0]; });
    /* 01/12 (Robson): nome "família" (ex.: VSM = VSM I, II e III): junta todos; o card mostra cada configuração diferente */
    var fam = CINTOS.filter(function (e) { return e.base && e.base.indexOf(k + ' ') === 0; });
    return fam;
  }
  function cintosParaCards() {
    try {
      if (!CINTOS || typeof DATA === 'undefined' || !DATA || !DATA.parques || !DATA.parques.length || typeof CINTOS_PADRAO === 'undefined') return false;
      var mudou = false;
      DATA.parques.forEach(function (p) {
        if (!p || !p.ParkID || p.Placeholder) return;   // 02/12: a Lista de Cintos (Almoxarifado) manda sobre a lista fixa antiga; o digitado no card (coluna Cintos) continua mandando
        var ach = cintosDoParque(p.NomeParque, p.Fabricante); if (!ach.length) return;
        var vistos = {}, linhas = [];
        ach.forEach(function (e) { var l = linhaCinto(e); if (l && !vistos[l]) { vistos[l] = 1; linhas.push(l); } });
        if (linhas.length && CINTOS_PADRAO[p.ParkID] !== linhas.join('\n')) { CINTOS_PADRAO[p.ParkID] = linhas.join('\n'); mudou = true; }
      });
      if (mudou && typeof renderBlock === 'function') ['b1', 'b2', 'b3'].forEach(function (b) { try { renderBlock(b); } catch (e) { } });
      return true;
    } catch (e0) { return false; }
  }
  /* roda quando a lista e os dados estão prontos e depois a cada 30 s (pega projeto novo e dados recarregados; só preenche o que falta) */
  (function () { var ok = false; setInterval(function () { if (!CINTOS) { if (typeof DATA !== 'undefined' && DATA && DATA.parques) carregarCintos(); return; } if (!ok) ok = cintosParaCards(); }, 1000); setInterval(function () { if (ok) cintosParaCards(); }, 30000); })();
  function mostrarCinto() {
    var box = document.getElementById('rdoeqMCinto'), inp = document.getElementById('npProjeto'), ta = document.getElementById('npCintos'); if (!box) return;
    var ach = inp ? achaCintos(inp.value) : [];
    if (!ach.length) { box.hidden = true; box.innerHTML = ''; if (ta && !cintoSujo) ta.value = ''; return; }
    var grupos = [], idx = {};
    ach.forEach(function (e) { var k = linhaCinto(e); if (idx[k] === undefined) { idx[k] = grupos.length; grupos.push({ e: e, nomes: [] }); } grupos[idx[k]].nomes.push(e.nome); });
    if (ta && !cintoSujo) ta.value = grupos.map(function (g) { return linhaCinto(g.e); }).join('\n');
    var nomes = []; grupos.forEach(function (g) { g.nomes.forEach(function (n) { if (nomes.indexOf(n) < 0) nomes.push(n); }); });
    var h = '<small>Da lista de cintos: ' + esc(nomes.join(', ')) + ' · ' + esc(ach[0].cli) + '</small>';
    if (grupos.length > 1) h += '<div class="rdoeq-tag">Este nome tem ' + grupos.length + ' configurações na lista. Apague abaixo as linhas que não valem para o projeto.</div>';
    var CLI_ID = { siemens: 'siemens', ge: 'ge', nordex: 'nordex' }, clis = {}; ach.forEach(function (e) { clis[CLI_ID[String(e.cli).toLowerCase()] || ''] = 1; });
    var ids = Object.keys(clis).filter(Boolean), selC = document.getElementById('rdoeqMCli');
    if (selC && ids.length === 1) {
      if (!selC.value) { selC.value = ids[0]; if (selC.value === ids[0]) selC.dispatchEvent(new Event('change', { bubbles: true })); }   // projeto da lista => Cliente preenchido
      else if (selC.value !== ids[0]) h += '<div class="rdoeq-tag">Atenção: na lista de cintos este projeto é do cliente ' + esc(ach[0].cli) + '.</div>';
    }
    box.innerHTML = h; box.hidden = false;
  }

  var ALTS = [], POS = 0;
  function oculta(ov, id) { var e = ov.querySelector('#' + id); if (e) { var l = e.closest('label') || e; l.style.display = 'none'; } return e; }
  function setv(ov, id, v) { var e = ov.querySelector('#' + id); if (e) e.value = v; }
  function tecnicoTxt(m) { return m.nome + (m.uf ? ' \u2014 ' + m.uf : ''); }
  function preencherOriginais(ov, f) {
    setv(ov, 'npCliente', f && f.cli ? (CLI_NOME[f.cli] || '') : '');
    var eq = ALTS[POS];
    for (var i = 1; i <= 3; i++) setv(ov, 'npTecnico' + i, eq && eq.membros[i - 1] ? tecnicoTxt(eq.membros[i - 1]) : '');
  }
  function montarModal() {
    if (!permitido()) return;
    var ov = document.getElementById('novoProjetoOverlay'); if (!ov || ov.querySelector('#rdoeqCard')) return;
    var t1 = ov.querySelector('#npTecnico1'); if (!t1) return;
    var ref = t1.closest('label') || t1;
    oculta(ov, 'npCliente'); oculta(ov, 'npTecnico1'); oculta(ov, 'npTecnico2'); oculta(ov, 'npTecnico3');
    var wrap = document.createElement('div'); wrap.id = 'rdoeqCard';
    wrap.innerHTML = '<label class="modal-field" id="rdoeqDataLbl">Data Prevista Início<input type="date" id="npDataInicio"></label>' + '<div class="rdoeq-box">' + camposHtml('rdoeqM') +
      '<div class="rdoeq-rot">Equipe indicada</div><div id="rdoeqMEq" class="rdoeq-memb" aria-live="polite">Escolha cliente, atividade e abrangência.</div>' +
      '<div class="rdoeq-foot"><a id="rdoeqMProx" hidden>Trocar por outra alternativa</a> <span id="rdoeqMPos"></span></div>' +
      '<div id="rdoeqMCinto" class="rdoeq-cinto" hidden></div>' +
      '<div class="rdoeq-rot" style="margin-top:10px">Cintos de alpinismo (editável)</div><textarea id="npCintos" class="rdoeq-sel" rows="3" placeholder="Preenchido pela lista quando o projeto consta nela. Você pode ajustar, apagar ou escrever."></textarea></div><datalist id="rdoeqProjList"></datalist>';
    ref.parentNode.insertBefore(wrap, ref);
    var inpP = ov.querySelector('#npProjeto');
    if (inpP) { inpP.setAttribute('list', 'rdoeqProjList'); inpP.setAttribute('autocomplete', 'off'); inpP.addEventListener('input', mostrarCinto); inpP.addEventListener('change', mostrarCinto); }
    var taC = wrap.querySelector('#npCintos'); if (taC) taC.addEventListener('input', function () { cintoSujo = true; });
    carregarCintos();
    if (!ganchoData()) { var lblD = wrap.querySelector('#rdoeqDataLbl'); if (lblD) lblD.remove(); }
    wrap.addEventListener('change', function () { aplicarRegras('rdoeqM', wrap); atualizarCard(wrap); });
    wrap.querySelector('#rdoeqMProx').addEventListener('click', function () {
      if (!ALTS.length) return; POS = (POS + 1) % ALTS.length; mostrarEquipe(wrap);
    });
    resetModal();
  }
  /* Data Prevista Início: calendário no modal; grava no campo Data da RD_Parques do novo card (texto dd/mm/aaaa, como o card faz) */
  var gData = false;
  function brData(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function ganchoData() {
    if (gData) return true;
    if (typeof window.apiPost !== 'function') return false;
    gData = true;
    var orig = window.apiPost;
    window.apiPost = function (payload) {
      var inp = document.getElementById('npDataInicio'), br = inp ? brData(inp.value) : '';
      var novo = payload && payload.action === 'addRow' && payload.sheet === 'RD_Parques' && payload.template && /^b3-novo-/.test(String(payload.template.ParkID));
      var campos = {};
      if (novo) {   /* 26/10/2026: o card novo nascia sem Estado/Tipo/Data/Fabricante; Exterior: Local/Estado/País ficam para digitação manual */
        var ov0 = document.getElementById('novoProjetoOverlay'), f0 = ov0 ? ler('rdoeqM', ov0) : null;
        if (br) campos.Data = "'" + br;
        if (f0) {
          var at0 = ATIVIDADES.filter(function (x) { return x[0] === f0.atv; })[0], cl0 = CLIENTES.filter(function (x) { return x[0] === f0.cli; })[0];
          if (f0.abr === 'brasil' && f0.uf) campos.Estado = f0.uf;
          if (f0.dur) campos.Duracao = f0.dur;
          if (f0.cid) campos.Cidade = f0.cid;
          if (false) {   /* 02/12/2026 (Robson): Card nao e mais usado */
            var nc = f0.card;
            if (!nc) { try { nc = String(window.prompt('Projeto GE: informe o número do Card (pode deixar em branco e preencher depois no card).') || '').trim(); } catch (eP) { nc = ''; } }
            if (nc) campos.Card = nc;
          }
          if (at0) campos.Tipo = at0[1];
          if (cl0) { campos.Fabricante = cl0[1]; payload.template.Fabricante = cl0[1]; window.__npFab = cl0[1]; }   /* 28/11: logo do cliente já na criação (antes nascia GE) */
        }
      }
      var pr = orig.apply(this, arguments);
      if (!novo || !Object.keys(campos).length) return pr;
      var id = payload.template.ParkID;
      return Promise.resolve(pr).then(function (resp) {
        if (!(resp && resp.ok !== false && resp.result && resp.result.newRow)) return resp;
        var seq = Promise.resolve();
        Object.keys(campos).forEach(function (k) { seq = seq.then(function () { return orig({ action: 'updateCell', sheet: 'RD_Parques', row: resp.result.newRow, field: k, value: campos[k] }); }).catch(function () {}); });
        return seq.then(function () {
          var n = 0, t = setInterval(function () {
            var L = (typeof DATA !== 'undefined' && DATA && DATA.parques) || [], p = L.filter(function (x) { return x.ParkID === id; })[0];
            if (p) { Object.keys(campos).forEach(function (k) { p[k] = String(campos[k]).replace(/^'/, ''); }); clearInterval(t); if (typeof renderBlock === 'function') renderBlock('b3'); } else if (++n > 600) clearInterval(t);
          }, 200);
          return resp;
        });
      });
    };
    return true;
  }
  function resetModal() {
    var ov = document.getElementById('novoProjetoOverlay'), wrap = ov && ov.querySelector('#rdoeqCard'); if (!wrap) return;
    ++seqCard; ALTS = []; POS = 0;
    Array.prototype.forEach.call(wrap.querySelectorAll('select'), function (s) { s.value = ''; });
    aplicarRegras('rdoeqM', wrap);
    wrap.querySelector('#rdoeqMEq').textContent = 'Escolha cliente, atividade e abrangência.';
    wrap.querySelector('#rdoeqMProx').hidden = true; wrap.querySelector('#rdoeqMPos').textContent = '';
    cintoSujo = false; var taR = wrap.querySelector('#npCintos'); if (taR) taR.value = '';
    var cR = wrap.querySelector('#rdoeqMCard'); if (cR) cR.value = '';
    var dI = wrap.querySelector('#npDataInicio'); if (dI) dI.value = '';
    preencherOriginais(ov, null); mostrarCinto();
  }
  var seqCard = 0, seqBusca = 0;
  function mostrarEquipe(wrap) {
    var ov = document.getElementById('novoProjetoOverlay'), box = wrap.querySelector('#rdoeqMEq'), f = ler('rdoeqM', wrap), eq = ALTS[POS];
    box.innerHTML = membrosHtml(eq, f.atv, f.cli) + (eq.avisos && eq.avisos.length ? '<div class="rdoeq-tag">' + esc(eq.avisos.join(' · ')) + '</div>' : '');
    wrap.querySelector('#rdoeqMProx').hidden = ALTS.length < 2;
    wrap.querySelector('#rdoeqMPos').textContent = ALTS.length > 1 ? '(' + (POS + 1) + ' de ' + ALTS.length + ')' : '';
    preencherOriginais(ov, f);
  }
  var MASCOTE = 'assets/mascote-ew-web.png';
  function carregando(txt) { return '<div class="rdoeq-mascote"><img src="' + MASCOTE + '" alt="" aria-hidden="true"><span>' + txt + '</span></div>'; }
  function atualizarCard(wrap) {
    var ov = document.getElementById('novoProjetoOverlay'), box = wrap.querySelector('#rdoeqMEq'), f = ler('rdoeqM', wrap), id = ++seqCard;
    ALTS = []; POS = 0; wrap.querySelector('#rdoeqMProx').hidden = true; wrap.querySelector('#rdoeqMPos').textContent = '';
    preencherOriginais(ov, f);                                        // cliente já vale; técnicos ficam vazios até a equipe chegar
    if (!completo(f)) { box.textContent = 'Escolha cliente, atividade e abrangência.'; return; }
    box.innerHTML = carregando('Montando equipe…');
    obter(f, 5).then(function (r) {
      if (id !== seqCard) return;
      if (!r.equipes.length) { box.textContent = 'Nenhuma alternativa disponível agora (técnicos já alocados em parques).'; return; }
      ALTS = r.equipes; POS = 0; mostrarEquipe(wrap);
      if (r.c.faltam) box.innerHTML += '<div class="rdoeq-tag">' + esc(r.c.aviso_contratacao) + '</div>';
    }).catch(function (e) { if (id === seqCard) box.textContent = msgErro(e, 'Não foi possível montar a equipe agora'); });
  }

  /* ---------- 1) item "Equipes" na barra + 3) página #equipes ---------- */
  var tab, page;
  function montarBarra() {
    if (!permitido()) return;
    var nav = document.getElementById('blockNav'); if (!nav || nav.querySelector('.rdoeq-tab')) return;
    tab = document.createElement('button'); tab.type = 'button'; tab.className = 'block-btn rdoeq-tab'; tab.setAttribute('data-block', 'equipes');
    tab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.5" y1="15.5" x2="21" y2="21"/></svg>Equipes';
    nav.appendChild(tab);
    page = document.createElement('div'); page.className = 'block-view'; page.id = 'equipes';
    var ultimo = document.getElementById('b5'); (ultimo ? ultimo.parentNode : document.body).insertBefore(page, ultimo ? ultimo.nextSibling : null);
    page.innerHTML = '<div class="rdoeq-bar">' + camposHtml('rdoeqB') + '</div><div id="rdoeqBRes"></div>';
    page.addEventListener('change', function () { aplicarRegras('rdoeqB', page); renderBusca(); });
    tab.addEventListener('click', function () {
      /* O handler original da barra é ligado só aos botões que já existiam; reproduzimos o mesmo efeito. */
      document.querySelectorAll('.block-btn').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.block-view').forEach(function (v) { v.classList.remove('active'); });
      tab.classList.add('active'); page.classList.add('active');
      var tb = document.getElementById('b3Toolbar'); if (tb) tb.style.display = 'none';
      try { if (location.hash !== '#equipes') history.replaceState(null, '', location.pathname + location.search + '#equipes'); } catch (e) { }
      renderBusca();
    });
    nav.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.block-btn') : null;
      if (b && b !== tab && location.hash === '#equipes') { try { history.replaceState(null, '', location.pathname + location.search); } catch (x) { } }
    });
  }
  function renderBusca() {
    var out = document.getElementById('rdoeqBRes'); if (!out) return;
    var f = ler('rdoeqB', page), id = ++seqBusca;
    if (!completo(f)) { out.innerHTML = '<div class="rdoeq-meta">Escolha cliente, atividade e abrangência.</div>'; return; }
    out.innerHTML = carregando('Montando equipes…');
    obter(f, 0).then(function (r) {
      if (id !== seqBusca) return;
      var ger = r.gerado_em || '';
      var h = '<div class="rdoeq-meta">' + 'Calculado agora, com o Bloco 3 do momento. Base de técnicos da rodada de ' + esc(ger) + '. Técnicos titulares em qualquer parque (ativos, mobilização e tramitação) estão fora das alternativas.' + '</div>';
      if (r.c.faltam) h += '<div class="rdoeq-warn"><b>' + esc(r.c.aviso_contratacao) + '</b>' + (r.c.perfis_contratar && r.c.perfis_contratar.length ? '<br>' + r.c.perfis_contratar.map(esc).join('<br>') : '') + '</div>';
      if (!r.equipes.length) h += '<div class="rdoeq-warn">Nenhuma alternativa disponível agora.</div>';
      r.equipes.forEach(function (eq, i) {
        h += '<div class="rdoeq-team' + (eq.base ? '' : ' folga') + '"><h3><span>Alternativa ' + (i + 1) + '</span><span class="rdoeq-tag">' + (eq.base ? 'base' : 'reserva') + '</span></h3>' + membrosHtml(eq, f.atv, f.cli) +
          (eq.avisos && eq.avisos.length ? '<div class="rdoeq-tag">' + esc(eq.avisos.join(' · ')) + '</div>' : '') + '</div>';
      });
      out.innerHTML = h + '<div class="rdoeq-foot"><img class="rdoeq-mini" src="' + MASCOTE + '" alt="" aria-hidden="true">Indicação do sistema</div>';
    }).catch(function (e) { if (id === seqBusca) out.innerHTML = '<div class="rdoeq-warn">' + esc(msgErro(e, 'Não foi possível montar as equipes agora')) + '</div>'; });
  }
  function irParaEquipes(f) {
    if (!tab) return;
    if (f) {
      var set = function (id, v) { var e = page.querySelector('#rdoeqB' + id); if (e && v) e.value = v; };
      set('Abr', f.abr); set('Uf', f.uf); aplicarRegras('rdoeqB', page); set('Cli', f.cli); set('Atv', f.atv); aplicarRegras('rdoeqB', page); set('For', f.cordas ? '' : f.qtd);
    }
    tab.click();
  }

  /* ---------- autocomplete do nome do técnico na tabela de equipe (26/10/2026, Robson) ----------
     Lista vem ao vivo (POST autenticado, modo 'tecnicos'), fica só em memória; nada embutido no arquivo. */
  var TEC = null, tecAt = 0, tecPedido = null;
  function carregarTecnicos() {
    if (typeof EWAuth !== 'object' || !EWAuth || !EWAuth.post) return;
    if (tecPedido || (TEC && Date.now() - tecAt < 300000)) return;
    tecPedido = EWAuth.post({ action: 'indicarEquipes', modo: 'tecnicos' }).then(function (j) {
      if (j && j.ok && j.tecnicos) { TEC = j.tecnicos.map(function (r) { return { mat: String(r[0]), nome: String(r[1] || ''), nivel: r[2] || '', uf: r[3] || '', sit: r[4] || '', certs: r[5] || [], n: norm(r[1]) }; }); tecAt = Date.now(); }
    }).catch(function () {}).then(function () { tecPedido = null; });
  }
  function buscaTecnicos(q) {
    if (!TEC) return [];
    var t = norm(q).split(' ').filter(Boolean), dig = String(q).trim().replace(/\D/g, '');
    if (!t.length && !dig) return [];
    var somenteNum = /^\s*\d+\s*$/.test(q);
    var r = TEC.filter(function (x) {
      if (somenteNum) return x.mat.indexOf(dig) === 0;
      var w = x.n.split(' ');
      return t.every(function (tk) { return w.some(function (p) { return p.indexOf(tk) === 0; }); });
    });
    r.sort(function (a, b) { var pa = /^Dispon|Reserva/.test(a.sit) ? 0 : 1, pb = /^Dispon|Reserva/.test(b.sit) ? 0 : 1; return pa - pb || a.nome.localeCompare(b.nome); });
    return r.slice(0, 8);
  }
  function autocompleteTecnicos() {
    var box = document.createElement('div'), alvo = null, lista = [], idx = -1;
    box.className = 'rdoeq-ac'; box.hidden = true; document.body.appendChild(box);
    var st2 = document.createElement('style');
    st2.textContent = '.rdoeq-ac{position:fixed;z-index:9999;background:var(--panel,#fff);color:var(--text,#111);border:1px solid var(--line,#ccc);border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.35);max-height:290px;overflow:auto;min-width:300px;max-width:min(560px,94vw);font-size:13px}.rdoeq-ac[hidden]{display:none}.rdoeq-ac div{padding:7px 10px;cursor:pointer;border-bottom:1px solid var(--line,#ddd);line-height:1.35}.rdoeq-ac div:last-child{border-bottom:0}.rdoeq-ac div.on,.rdoeq-ac div:hover{background:var(--panel2,#eee)}.rdoeq-ac b{font-variant-numeric:tabular-nums}.rdoeq-ac small{display:block;color:var(--muted,#666);font-size:11.5px}.rdoeq-ac .ok{color:var(--ok,#0b6b4a)}.rdoeq-ac .no{color:#b42318}';
    document.head.appendChild(st2);
    function ehVal1(el) { return el && el.nodeType === 1 && el.matches && el.matches('td[contenteditable][data-field="Val1"]') && el.closest('[data-row]'); }
    function fecha() { box.hidden = true; idx = -1; lista = []; }
    function posiciona() { if (!alvo) return; var r = alvo.getBoundingClientRect(), h = box.offsetHeight || 200, abaixo = window.innerHeight - r.bottom; box.style.left = Math.max(4, Math.min(r.left, window.innerWidth - box.offsetWidth - 4)) + 'px'; box.style.top = (abaixo >= Math.min(h, 220) ? r.bottom + 2 : Math.max(4, r.top - h - 2)) + 'px'; }
    function consulta(td) {
      var txt = td.textContent, seg = txt.split('=')[0], nome = seg.split(/\s[—–-]\s/)[0];
      if (txt.indexOf('=') >= 0 && td.ownerDocument.getSelection && td.ownerDocument.getSelection().anchorOffset > seg.length) return '';   // digitando o substituto: sem sugestão
      return nome.replace(/^\s*\d+\s*[·-]\s*/, '');
    }
    function desenha(td) {
      alvo = td; var q = consulta(td);
      lista = q.trim().length >= 2 ? buscaTecnicos(q) : [];
      if (!lista.length) { fecha(); return; }
      idx = 0;
      box.innerHTML = lista.map(function (x, i) {
        var bad = /Indispon|Em projeto|Alocado/.test(x.sit) && !/encerrando/.test(x.sit);
        return '<div data-i="' + i + '"' + (i === 0 ? ' class="on"' : '') + '><b>' + esc(x.mat) + '</b> · ' + esc(x.nome) + '<small>' + esc((x.uf || '—') + (x.nivel ? '/' + x.nivel : '')) + ' · <span class="' + (bad ? 'no' : 'ok') + '">' + esc(x.sit || '—') + '</span></small></div>';
      }).join('');
      box.hidden = false; posiciona();
    }
    function marca(i) { idx = (i + lista.length) % lista.length; Array.prototype.forEach.call(box.children, function (c, k) { c.className = k === idx ? 'on' : ''; if (k === idx) c.scrollIntoView({ block: 'nearest' }); }); }
    function escolhe(i) {
      var x = lista[i], td = alvo; if (!x || !td) return;
      var partes2 = td.textContent.split('='), resto = partes2.slice(1).join('=').trim();
      var v = x.nome;   // 01/12/2026: grava só o nome oficial; matrícula, UF e certificação a tela monta sozinha ("MAT - NOME - UF")
      td.textContent = v + (resto ? ' = ' + resto : '');
      td.dataset.raw = td.textContent;
      fecha(); td.blur();          // o blur da própria página grava (updateCell RD_Equipe/Val1) e reabrevia o nome
      setTimeout(function () {     // 01/12/2026: célula que não era "nome curto" não reabreviava sozinha
        try { if (document.activeElement !== td && typeof nomeCurtoCelula === 'function') { td.classList.add('nome-curto'); td.textContent = nomeCurtoCelula(td.dataset.raw || v); } } catch (e) { }
      }, 80);
    }
    document.addEventListener('focusin', function (e) { if (ehVal1(e.target)) carregarTecnicos(); });
    document.addEventListener('input', function (e) { if (ehVal1(e.target)) { carregarTecnicos(); desenha(e.target); } });
    document.addEventListener('keydown', function (e) {
      if (box.hidden || !ehVal1(e.target)) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); marca(idx + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); marca(idx - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); escolhe(idx); }
      else if (e.key === 'Escape') { fecha(); }
    }, true);
    document.addEventListener('focusout', function (e) { if (ehVal1(e.target)) setTimeout(fecha, 120); });
    box.addEventListener('pointerdown', function (e) { var d = e.target.closest('[data-i]'); if (!d) return; e.preventDefault(); escolhe(+d.dataset.i); });
    window.addEventListener('scroll', posiciona, true); window.addEventListener('resize', posiciona);
  }

  /* ---------- certificações automáticas na tabela de equipe (26/10/2026, Robson) ----------
     Células "Certificação" VAZIAS mostram selos (BST/ART/IRATA/LOTO GEP/ASO) vindos ao vivo da base de equipes pela matrícula/nome.
     Só exibição: nada é gravado na planilha; texto digitado à mão continua mandando. */
  function certsAuto() {
    var tb = document.querySelectorAll('#b3 td.cert-td'); if (!tb.length) return;   /* só Bloco 3 (Robson, 26/10/2026) */
    if (!TEC) { carregarTecnicos(); if (tecPedido) tecPedido.then(certsAuto); return; }
    Array.prototype.forEach.call(tb, function (td) {
      var tr = td.closest('tr[data-row]'); if (!tr || td.isContentEditable || td.dataset.valHtml || String(td.dataset.raw || '').trim()) return;   /* 04/12/2026: célula já desenhada com as validades da Segurança */
      var n = tr.querySelector('td[data-field="Val1"]'); if (!n) return;
      var txt = String(n.dataset.raw != null && n.dataset.raw !== '' ? n.dataset.raw : n.textContent).split('=')[0];
      var mm = /^\s*(\d+)\s*[·-]/.exec(txt), mat = mm ? mm[1] : null, k = norm(txt.replace(/^\s*\d+\s*[·-]\s*/, '').split(/\s[—–-]\s/)[0]), x = null;
      if (mat) x = TEC.filter(function (t) { return t.mat === mat; })[0];
      if (!x && k) { var c = TEC.filter(function (t) { return t.n === k; }); if (c.length === 1) x = c[0]; }
      var h = (x && x.certs && x.certs.length) ? '<span class="tech-cert-badges" title="Automático (base de equipes)">' + x.certs.map(function (c) { var st = /vencido/.test(c) ? ' style="border-color:#e0483c;color:#e0483c"' : (/a vencer/.test(c) ? ' style="border-color:#d9b234;color:#d9b234"' : ''); return '<span class="badge-cert"' + st + '>' + esc(c) + '</span>'; }).join('') + '</span>' : '<span class="tech-cert-empty">—</span>';
      if (td.dataset.autoHtml !== h) { td.dataset.autoHtml = h; td.innerHTML = h; }
    });
  }
  function observarCerts() {
    var agenda = 0;
    function roda() { if (agenda) return; agenda = requestAnimationFrame(function () { agenda = 0; try { certsAuto(); } catch (e) {} }); }
    new MutationObserver(roda).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('focusout', function (e) { if (e.target && e.target.matches && e.target.matches('td[data-field="Val1"],td.cert-td')) setTimeout(roda, 250); });
    roda();
  }

  /* ---------- botão "Vagas": o RH altera o status dos técnicos pelo portal (23/11/2026, Robson) ----------
     A aba EQ_StatusTecnicos (Google Sheets) manda no motor; a Matriz não é mais a fonte do status. Perfis ADMIN/EDITOR alteram; SERVICO só vê. O servidor valida. */
  var vTab, vPage, vDados = [], vEdit = false, vOpc = [], vSeqV = 0;
  var vSt = document.createElement('style');
  vSt.textContent = '.rdoeq-vt{width:100%;border-collapse:collapse;font-size:13px}.rdoeq-vt th{position:sticky;top:0;background:var(--panel2);text-align:left;padding:6px 8px;font-size:11.5px;text-transform:uppercase;letter-spacing:.02em;color:var(--muted);border-bottom:1px solid var(--line)}.rdoeq-vt td{padding:5px 8px;border-bottom:1px solid var(--line);vertical-align:middle}.rdoeq-vt .rdoeq-sel{margin:0;padding:5px 7px;font-size:13px}.rdoeq-vw{max-height:68vh;overflow:auto;border:1px solid var(--line);border-radius:8px}.rdoeq-vc{color:#b42318;font-size:11.5px;font-weight:600}.rdoeq-vok{color:var(--ok);font-size:11.5px}.rdoeq-vt small{color:var(--muted);font-size:11.5px}';
  document.head.appendChild(vSt);
  function vagasBarra() {
    var nav = document.getElementById('blockNav'); if (!nav || nav.querySelector('.rdoeq-vtab')) return;
    vTab = document.createElement('button'); vTab.type = 'button'; vTab.className = 'block-btn rdoeq-tab rdoeq-vtab'; vTab.setAttribute('data-block', 'vagas');
    vTab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/></svg>Vagas';
    nav.appendChild(vTab);
    vPage = document.createElement('div'); vPage.className = 'block-view'; vPage.id = 'vagas';
    var ref = page || document.getElementById('b5'); (ref && ref.parentNode ? ref.parentNode : document.body).insertBefore(vPage, ref ? ref.nextSibling : null);
    vPage.innerHTML = '<div class="rdoeq-bar"><label class="rdoeq-field">Status<select class="rdoeq-sel" id="rdoeqVFil"></select></label><label class="rdoeq-field">Buscar técnico<input type="search" class="rdoeq-sel" id="rdoeqVBus" placeholder="Nome ou matrícula"></label></div><div id="rdoeqVRes"></div>';
    vPage.querySelector('#rdoeqVFil').addEventListener('change', vagasTabela);
    vPage.querySelector('#rdoeqVBus').addEventListener('input', vagasTabela);
    vPage.addEventListener('change', function (e) { var el = e.target; if (el && el.getAttribute && el.getAttribute('data-vm') && (el.tagName === 'SELECT' || el.tagName === 'INPUT')) vagasSalvar(el.getAttribute('data-vm')); });
    vTab.addEventListener('click', function () {
      document.querySelectorAll('.block-btn').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.block-view').forEach(function (v) { v.classList.remove('active'); });
      vTab.classList.add('active'); vPage.classList.add('active');
      var tb = document.getElementById('b3Toolbar'); if (tb) tb.style.display = 'none';
      try { if (location.hash !== '#vagas') history.replaceState(null, '', location.pathname + location.search + '#vagas'); } catch (e) { }
      vagasCarregar();
    });
    nav.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.block-btn') : null;
      if (b && b !== vTab && location.hash === '#vagas') { try { history.replaceState(null, '', location.pathname + location.search); } catch (x) { } }
    });
  }
  function vagasCarregar() {
    var out = vPage.querySelector('#rdoeqVRes'), id = ++vSeqV;
    out.innerHTML = carregando('Carregando técnicos…');
    EWAuth.post({ action: 'indicarEquipes', modo: 'statusListar' }).then(function (j) {
      if (id !== vSeqV) return;
      if (!j || !j.ok) throw new Error(j && j.motivo === 'NEGADO' ? 'NEGADO' : (j && j.error) || 'falha');
      vDados = j.tecnicos.map(function (r) { return { mat: r[0], nome: r[1], nivel: r[2], uf: r[3], status: r[4], motivo: r[5], por: r[6], em: r[7], aloc: r[8] }; });
      vEdit = !!j.pode_editar; vOpc = j.opcoes || [];
      var f = vPage.querySelector('#rdoeqVFil'), cur = f.value;
      f.innerHTML = '<option value="">Todos</option>' + vOpc.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '<option value="__conf">Conflito (em equipe no RDO sem status Ativo)</option>';
      f.value = cur;
      vagasTabela();
    }).catch(function (e) { if (id === vSeqV) out.innerHTML = '<div class="rdoeq-warn">' + esc(e && e.message === 'NEGADO' ? MSG_NEGADO : 'Não foi possível carregar os técnicos agora (' + (e && e.message) + ').') + '</div>'; });
  }
  function vConflito(t) { return !!t.aloc && t.status !== 'Ativo'; }
  function vagasTabela() {
    var out = vPage.querySelector('#rdoeqVRes'), fil = vPage.querySelector('#rdoeqVFil').value, q = norm(vPage.querySelector('#rdoeqVBus').value), dig = vPage.querySelector('#rdoeqVBus').value.replace(/\D/g, '');
    var tk = q.split(' ').filter(Boolean);
    var L = vDados.filter(function (t) {
      if (fil === '__conf') { if (!vConflito(t)) return false; } else if (fil && t.status !== fil) return false;
      if (!tk.length) return true;
      if (/^\s*\d+\s*$/.test(vPage.querySelector('#rdoeqVBus').value)) return t.mat.indexOf(dig) === 0;
      var w = norm(t.nome).split(' '); return tk.every(function (k) { return w.some(function (p) { return p.indexOf(k) === 0; }); });
    }).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var cont = {}; vDados.forEach(function (t) { cont[t.status] = (cont[t.status] || 0) + 1; });
    var h = '<div class="rdoeq-meta">' + vOpc.map(function (o) { return esc(o) + ': <b>' + (cont[o] || 0) + '</b>'; }).join(' · ') + ' · Conflitos: <b>' + vDados.filter(vConflito).length + '</b>' + (vEdit ? '' : ' · Somente consulta (seu perfil não altera status).') + '</div>';
    h += '<div class="rdoeq-vw"><table class="rdoeq-vt"><thead><tr><th>Mat.</th><th>Técnico</th><th>Status</th><th>Motivo / observação</th><th>No RDO</th><th>Última alteração</th></tr></thead><tbody>';
    L.forEach(function (t) {
      var sel = vEdit ? '<select class="rdoeq-sel" data-vm="' + esc(t.mat) + '" data-k="s">' + vOpc.map(function (o) { return '<option' + (o === t.status ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' : esc(t.status);
      var mot = vEdit ? '<input class="rdoeq-sel" data-vm="' + esc(t.mat) + '" data-k="m" maxlength="200" value="' + esc(t.motivo) + '">' : esc(t.motivo);
      h += '<tr data-vr="' + esc(t.mat) + '"><td>' + esc(t.mat) + '</td><td>' + esc(t.nome) + ' <small>' + esc((t.uf || '') + (t.nivel ? '/' + t.nivel : '')) + '</small></td><td>' + sel + '</td><td>' + mot + '</td><td>' + (t.aloc ? esc(t.aloc) + (vConflito(t) ? '<div class="rdoeq-vc">status diferente de Ativo</div>' : '') : '—') + '</td><td><small>' + esc((t.por ? t.por + ' · ' : '') + (t.em || '')) + '</small><div class="rdoeq-vok" data-vs="' + esc(t.mat) + '"></div></td></tr>';
    });
    out.innerHTML = h + '</tbody></table></div>' + (L.length ? '' : '<div class="rdoeq-warn">Nenhum técnico neste filtro.</div>');
  }
  function vagasSalvar(mat) {
    var row = vPage.querySelector('tr[data-vr="' + mat + '"]'), t = vDados.filter(function (x) { return x.mat === mat; })[0]; if (!row || !t) return;
    var s = row.querySelector('select').value, m = row.querySelector('input').value, msg = row.querySelector('[data-vs="' + mat + '"]');
    if (s === t.status && m === t.motivo) return;
    // v62 (28/11/2026, Robson): Desligado apaga a linha do tecnico na VAGAS (proximo sincronismo, ate 15 min) -> confirma antes
    if (s === 'Desligado' && s !== t.status && !window.confirm('Desligar ' + t.nome + ' (mat. ' + mat + ')?\n\nA linha dele será APAGADA da planilha VAGAS no próximo sincronismo (até 15 min) e ele sai do portal e do algoritmo.\nNão tem volta pelo portal (fica só um backup do arquivo da VAGAS).')) { row.querySelector('select').value = t.status; return; }
    msg.textContent = 'Salvando…';
    EWAuth.post({ action: 'indicarEquipes', modo: 'statusSalvar', mat: mat, status: s, motivo: m }).then(function (j) {
      if (!j || !j.ok) throw new Error(j && j.motivo === 'NEGADO' ? 'NEGADO' : (j && j.error) || 'falha');
      t.status = j.status; t.motivo = j.motivo; t.por = j.por; t.em = j.em;
      msg.textContent = 'Salvo ✓'; msg.className = 'rdoeq-vok';
      setTimeout(function () { try { vagasTabela(); } catch (e) { } }, 900);
    }).catch(function (e) {
      row.querySelector('select').value = t.status; row.querySelector('input').value = t.motivo;
      msg.className = 'rdoeq-vc'; msg.textContent = e && e.message === 'NEGADO' ? 'Sem permissão para alterar' : 'Não salvou (' + (e && e.message) + ')';
    });
  }

  var iniciado = false;
  function init() {
    if (!permitido()) return false;
    if (!iniciado) {
      iniciado = true;
      montarBarra(); vagasBarra(); montarModal();
      autocompleteTecnicos();
      observarCerts();
      var ov = document.getElementById('novoProjetoOverlay');
      if (ov) new MutationObserver(function () { if (!ov.hidden) { montarModal(); resetModal(); } }).observe(ov, { attributes: true, attributeFilter: ['hidden'] });
      window.addEventListener('hashchange', function () { if (location.hash === '#equipes' && tab) tab.click(); });
      window.addEventListener('hashchange', function () { if (location.hash === '#vagas' && vTab) vTab.click(); });
    }
    if (location.hash === '#equipes' && tab) tab.click();
    if (location.hash === '#vagas' && vTab) vTab.click();
    return true;
  }
  function iniciar() {                       // EWAuth/sessão podem chegar depois do DOM: tenta por até 15 s
    if (init()) return;
    var t = 0, h = setInterval(function () { if (init() || ++t >= 15) clearInterval(h); }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();

/* ===== v42 (25/11/2026, Robson): TRAVA DO TITULAR na Reuniao Diaria =====
 * A celula de titular da equipe (campo Val1) so aceita tecnico da VAGAS (nome oficial com matricula).
 * Segundo nome / alternativa vai no campo OBSERVACAO (texto livre). Vazio = vaga em aberto.
 * A lista vem do portal (modo nomesOficiais, alimentado pela VAGAS MESTRE a cada 30 min). O servidor tambem recusa (TITULAR_FORA_DA_VAGAS). */
(function () {
  if (window.__ewTravaTitular) return;
  window.__ewTravaTitular = 1;
  var OFI = null, LISTA = [], box = null, alvo = null, antes = new WeakMap();
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function nomeCel(v) { return norm(String(v || '').split('=')[0].split(/\s[—–-]\s|\s\(/)[0]); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function carregar() {
    if (!window.EWAuth || !EWAuth.post) return;
    EWAuth.post({ action: 'indicarEquipes', modo: 'nomesOficiais' }).then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.nomes) || j.nomes.length < 50) return;
      var o = {}, l = [];
      j.nomes.forEach(function (x) { var k = norm(x[1]); if (k) { o[k] = String(x[0]); l.push([String(x[0]), String(x[1])]); } });
      l.sort(function (a, b) { return a[1] < b[1] ? -1 : 1; });
      OFI = o; LISTA = l; window.__ewOfiLista = l;
      try { if (typeof NOMES_OFICIAIS !== 'undefined' && NOMES_OFICIAIS) Object.keys(o).forEach(function (k) { NOMES_OFICIAIS[k] = o[k]; }); } catch (e) { }
    }).catch(function () { });
  }
  function ehTitular(el) { return !!(el && el.matches && el.matches('td[data-field="Val1"][contenteditable]')); }
  function valido(t) {
    t = String(t || '').trim();
    if (!t || t === '—' || t === '-') return true;
    if (t.indexOf('=') >= 0) return false;
    if (!OFI) return true; // lista ainda nao carregou: o servidor decide
    return !!OFI[nomeCel(t)];
  }
  function aviso(msg) {
    var d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100000;background:#7a1f1f;color:#fff;padding:10px 16px;border-radius:8px;font:600 13px sans-serif;max-width:640px;box-shadow:0 6px 18px rgba(0,0,0,.45)';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 7000);
  }
  function fecharSug() { if (box) box.style.display = 'none'; }
  function sugerir(td) {
    if (!OFI) return;
    var q = norm(td.innerText);
    if (q.length < 2) { fecharSug(); return; }
    var ws = q.split(' ');
    var hits = LISTA.filter(function (x) { var n = norm(x[1]); return ws.every(function (w) { return n.indexOf(w) >= 0; }); }).slice(0, 8);
    if (!box) {
      box = document.createElement('div');
      box.style.cssText = 'position:fixed;z-index:99999;background:#0f2235;border:1px solid #2e7d5b;border-radius:6px;font:12px sans-serif;color:#fff;max-width:440px;box-shadow:0 6px 18px rgba(0,0,0,.45)';
      document.body.appendChild(box);
      box.addEventListener('mousedown', function (ev) {
        var it = ev.target.closest('[data-n]');
        if (!it || !alvo) return;
        ev.preventDefault();
        alvo.innerText = it.getAttribute('data-n');
        fecharSug();
        alvo.blur();
      });
    }
    box.innerHTML = hits.length
      ? hits.map(function (x) { return '<div data-n="' + esc(x[1]) + '" style="padding:6px 10px;cursor:pointer;border-bottom:1px solid #1f3a52">' + esc(x[0]) + ' · ' + esc(x[1]) + '</div>'; }).join('')
      : '<div style="padding:6px 10px;color:#ffb3b3">Nenhum técnico da VAGAS com esse nome. Nome fora da lista vai no campo Observação.</div>';
    var r = td.getBoundingClientRect();
    box.style.left = Math.max(4, r.left) + 'px';
    box.style.top = (r.bottom + 2) + 'px';
    box.style.display = 'block';
    alvo = td;
  }
  document.addEventListener('focusin', function (e) { if (ehTitular(e.target)) { antes.set(e.target, e.target.innerText); if (!OFI) carregar(); } }, true);
  document.addEventListener('input', function (e) { if (ehTitular(e.target)) sugerir(e.target); }, true);
  document.addEventListener('blur', function (e) {
    var td = e.target;
    if (!ehTitular(td)) return;
    setTimeout(fecharSug, 150);
    if (valido(td.innerText)) return;
    /* 02/12/2026 (Robson): nome digitado incompleto ("FRANCISCO WESLEY") que bate com UM unico tecnico da VAGAS
       -> completa com o nome oficial e deixa a pagina gravar (antes era recusado e voltava o nome anterior). */
    try {
      var q0 = norm(String(td.innerText).split('=')[0].replace(/^\s*\d+\s*[·-]\s*/, '').split(/\s[—–-]\s|\s\(/)[0]);
      var ws0 = q0.split(' ').filter(Boolean);
      var un = ws0.length >= 2 ? LISTA.filter(function (x) { var w = norm(x[1]).split(' '); return ws0.every(function (t) { return w.some(function (p) { return p.indexOf(t) === 0; }); }); }) : [];
      if (un.length === 1 && String(td.innerText).indexOf('=') < 0) { td.innerText = un[0][1]; return; }
    } catch (e0) { }
    e.stopImmediatePropagation(); // nao deixa a pagina gravar
    var digitado = String(td.innerText || '').trim();
    td.innerText = antes.has(td) ? antes.get(td) : '';
    /* 02/12/2026 (Robson): motivo especifico de por que o tecnico nao pode compor a equipe (aviso + texto embaixo da celula) */
    var msgT = 'Titular só pode ser técnico da VAGAS (com matrícula): escolha um nome da lista. Segundo nome ou alternativa: escreva no campo Observação.';
    try { if (typeof window.__ewMotivoRecusa === 'function') msgT = window.__ewMotivoRecusa(digitado, LISTA) || msgT; } catch (eM) { }
    aviso(msgT);
    try { var trM = td.closest('tr[data-row]'); if (trM && typeof window.__ewMotivoSet === 'function') window.__ewMotivoSet(trM.getAttribute('data-row'), msgT); } catch (eM2) { }
  }, true);
  setTimeout(carregar, 2500);
  setTimeout(carregar, 15000);
  setInterval(carregar, 10 * 60 * 1000);
})();

/* ===== 28/11/2026 (Robson): BLOCO 5 (Temas diversos) — projetos concluídos aguardando avaliação dos setores =====
   Fonte: Portal Administrativo › Avaliação de projetos (?acao=avaliacoes, só leitura, sem notas). Caixinha por setor:
   ✓ verde = avaliou (primeiro nome de quem avaliou) · ✗ laranja = aguardando. O projeto some quando todos os setores avaliarem.
   As notas vão para o algoritmo de equipes pela aba EQ_AvalNotas (gravada pelo portal a cada avaliação). */
(function () {
  var URL_AV = 'https://script.google.com/macros/s/AKfycbyIT6qWi8CXQog8eQ6EHg65_CDVc1JPevbCGUj9wziNuhHDhyWXmOXvk-9shPrNwuxe/exec?acao=avaliacoes';
  var dados = null;
  var st = document.createElement('style');
  st.textContent = '#rdoAval .rdoav{margin:0 0 14px;border:1px solid var(--line,#1E4363);border-left:4px solid #F28C28;border-radius:10px;padding:10px 12px;background:var(--panel,#0F2A40)}' +
    '#rdoAval h4{margin:0 0 6px;font:700 16px Montserrat,Arial,sans-serif;display:flex;gap:8px;align-items:center;flex-wrap:wrap}#rdoAval h4 b{background:#F28C28;color:#fff;border-radius:10px;padding:1px 9px;font-size:12px}' +
    '#rdoAval .rdoav-p{padding:8px 0;border-top:1px dashed var(--line,#1E4363)}#rdoAval .rdoav-t{font-weight:700;font-size:15px}#rdoAval .rdoav-t small{font-weight:400;opacity:.75;margin-left:6px;font-size:13px}' +
    '#rdoAval .rdoav-s{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#rdoAval .rdoav-c{font-size:13px;font-weight:700;border-radius:6px;padding:4px 10px;border:1px solid}' +
    '#rdoAval .rdoav-c.ok{color:#12A874;border-color:#12A874;background:rgba(18,168,116,.12)}#rdoAval .rdoav-c.pe{color:#E8781A;border-color:#E8781A;background:rgba(242,140,40,.10)}' +
    '#rdoAval .rdoav-c small{font-weight:500;opacity:.85;margin-left:4px}#rdoAval .rdoav-r{font-size:12px;opacity:.7;margin-top:6px}';
  document.head.appendChild(st);
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function br(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : esc(d); }
  function html() {
    if (!dados || !dados.projetos) return '';
    var P = dados.projetos;
    if (!P.length) return '<div class="rdoav"><h4>Avaliação de projetos concluídos</h4><div style="color:#12A874;font-size:12.5px">✓ Nenhum projeto aguardando avaliação dos setores.</div></div>';
    return '<div class="rdoav"><h4>Avaliação de projetos concluídos <b>' + P.length + ' projeto' + (P.length > 1 ? 's' : '') + ' pendente' + (P.length > 1 ? 's' : '') + '</b></h4>' +
      P.map(function (p) {
        return '<div class="rdoav-p"><div class="rdoav-t">' + esc(p.parque) + '<small>' + esc(p.codigo) + ' · ' + esc(p.cliente) + ' · fim ' + br(p.fim) + (p.dias != null ? ' · há ' + p.dias + ' dia' + (p.dias === 1 ? '' : 's') : '') + ' · faltam ' + p.pendentes + '</small></div><div class="rdoav-s">' +
          (p.setores || []).map(function (s) {
            return s.ok ? '<span class="rdoav-c ok" title="Avaliado por ' + esc(s.avaliador) + ' em ' + br(s.em) + '">✓ ' + esc(s.setor) + '<small>' + esc(s.avaliador) + '</small></span>'
              : '<span class="rdoav-c pe" title="Aguardando avaliação do setor">✗ ' + esc(s.setor) + '<small>aguardando</small></span>';
          }).join('') + '</div></div>';
      }).join('') + '<div class="rdoav-r">Avaliar em Portal Administrativo › Avaliação de projetos. O projeto sai daqui quando todos os setores avaliarem. Atualizado ' + esc(dados.gerado_em || '') + '.</div></div>';
  }
  function pintar() {
    var b5 = document.getElementById('b5'); if (!b5) return;
    var box = document.getElementById('rdoAval'), h = html();
    if (!box) { box = document.createElement('div'); box.id = 'rdoAval'; b5.insertBefore(box, b5.firstChild); }
    if (box.getAttribute('data-h') !== h) { box.setAttribute('data-h', h); box.innerHTML = h; }
  }
  function carregar() {
    fetch(URL_AV + '&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) { dados = j; pintar(); } }).catch(function () { });
  }
  function iniciar() {
    window.rdoAvalRecarregar = carregar;
    carregar(); setInterval(carregar, 10 * 60 * 1000);
    new MutationObserver(function () { if (dados && document.getElementById('b5') && !document.getElementById('rdoAval')) pintar(); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
/* 28/11/2026 (Robson): FINALIZAR PROJETO no Bloco 1 da Reunião Diária.
   Botão verde ao lado do "Excluir projeto" (só nos cards ativos do Bloco 1). Ao finalizar, o servidor guarda
   parque, cliente e equipe (com matrícula) em RD_Finalizados e tira o card; o Portal Administrativo abre a
   avaliação de fim de projeto para TODOS os setores, que aparece no Bloco 5. A equipe pode ir para outro projeto.
   "Excluir projeto" continua para card criado por engano (não gera avaliação). */
(function () {
  'use strict';
  var ROTULO = '✅ Finalizar projeto';
  function css() {
    if (document.getElementById('rdoFinCss')) return;
    var st = document.createElement('style'); st.id = 'rdoFinCss';
    st.textContent = '.btn-finalizar-park{background:#12A874;color:#fff;border:0;border-radius:6px;padding:6px 12px;margin-right:8px;font:700 13px Montserrat,Arial,sans-serif;cursor:pointer}' +
      '.btn-finalizar-park:hover{filter:brightness(1.08)}.btn-finalizar-park:disabled{opacity:.6;cursor:wait}';
    document.head.appendChild(st);
  }
  function lista(k) { try { return (DATA && DATA[k]) || []; } catch (e) { return []; } }
  function parque(id) { return lista('parques').filter(function (x) { return x.ParkID === id; })[0] || null; }
  function por() {
    document.querySelectorAll('.panel[data-parkid] .btn-delete-park').forEach(function (del) {
      if (del.parentNode.querySelector('.btn-finalizar-park')) return;
      var pn = del.closest('.panel'), p = pn && parque(pn.dataset.parkid);
      if (!p || p.Placeholder || p.Bloco !== 'b1' || !String(p.NomeParque || '').trim()) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn-finalizar-park'; b.textContent = ROTULO;
      b.title = 'Projeto terminou: guarda a equipe e abre a avaliação de fim de projeto para todos os setores (Bloco 5)';
      b.addEventListener('click', function () { finalizar(pn.dataset.parkid, b); });
      del.parentNode.insertBefore(b, del);
    });
  }
  async function finalizar(id, b) {
    var p = parque(id); if (!p) return;
    var nome = String(p.NomeParque || '').trim() || 'este projeto';
    if (!confirm('Finalizar "' + nome + '"?\n\n• O card sai do Bloco 1 (a equipe fica livre para outro projeto).\n' +
      '• Abre a avaliação de fim de projeto para TODOS os setores (Bloco 5), com todos os técnicos que passaram pelo projeto (RDOs + equipe atual).\n• As notas alimentam o algoritmo de montagem de equipes.\n\n' +
      'Se o card foi criado por engano, use "Excluir projeto".')) return;
    b.disabled = true; b.textContent = 'Finalizando…';
    var r;
    try { r = await window.apiPost({ action: 'finalizePark', parkId: id }); } catch (e) { r = { ok: false, motivo: 'conexão: ' + e.message }; }
    if (!r || r.ok === false) {
      var m = (r && (r.motivo || r.error)) || 'erro desconhecido';
      if (m === 'SO_BLOCO1') m = 'só dá para finalizar card ativo do Bloco 1';
      if (m === 'NEGADO') m = 'seu perfil não pode finalizar projetos';
      alert('Não foi possível finalizar: ' + m);
      b.disabled = false; b.textContent = ROTULO; return;
    }
    try {
      DATA.parques = lista('parques').filter(function (x) { return x.ParkID !== id; });
      DATA.equipe = lista('equipe').filter(function (x) { return x.ParkID !== id; });
      DATA.aprovados = lista('aprovados').filter(function (x) { return x.ParkID !== id; });
      if (typeof renderBlock === 'function') renderBlock('b1');
      if (typeof renderKpis === 'function') renderKpis();
    } catch (e2) { console.error('finalizar: tela', e2); }
    var f = r.result && r.result.finalizado;
    alert('Projeto "' + nome + '" finalizado.' + (f ? '\nAvaliação de fim de projeto aberta para ' + f.tecnicos + ' técnico(s) que passaram pelo projeto' + (f.desde ? ' desde ' + f.desde.split('-').reverse().join('/') : '') + ' — aparece no Bloco 5.' +
      (f.semMatricula ? '\n⚠ ' + f.semMatricula + ' nome(s) sem matrícula reconhecida na VAGAS: a nota deles não entra no algoritmo.' : '') : ''));
    if (typeof window.rdoAvalRecarregar === 'function') setTimeout(window.rdoAvalRecarregar, 5000);
  }
  function iniciar() {
    css(); por();
    var agendado = false;
    new MutationObserver(function () {
      if (agendado) return; agendado = true;
      requestAnimationFrame(function () { agendado = false; por(); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
/* 28/11/2026 (Robson): PREVISÃO DE TÉRMINO AUTOMÁTICA ao entrar no Bloco 1.
   No Bloco 3 o campo Data é a previsão de INÍCIO; no Bloco 1 é a previsão de TÉRMINO. Antes, o card chegava ao Bloco 1
   com a data de início (já vencida). Agora, quando o card passa para o Bloco 1: Data = dia da entrada + Duração escolhida
   no Novo Projeto. Sem duração informada, vale a regra de 2 meses (20/10/2026). */
(function () {
  'use strict';
  function somaDuracao(txt) {
    var d = new Date(), s = String(txt || '').toLowerCase(), m = s.match(/(\d+)/), n = m ? Number(m[1]) : 0;
    if (!n) n = 2, s = 'meses';
    if (/semana/.test(s)) d.setDate(d.getDate() + 7 * n);
    else if (/dia/.test(s)) d.setDate(d.getDate() + n);
    else d.setMonth(d.getMonth() + n);
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
  }
  var ok = false;
  function gancho() {
    if (ok) return true;
    if (typeof window.apiPost !== 'function') return false;
    ok = true;
    var orig = window.apiPost;
    window.apiPost = function (payload) {
      var vaiB1 = payload && payload.action === 'updateCell' && payload.sheet === 'RD_Parques' && payload.field === 'Bloco' && payload.value === 'b1';
      var pr = orig.apply(this, arguments);
      if (!vaiB1) return pr;
      return Promise.resolve(pr).then(function (resp) {
        if (!resp || resp.ok === false) return resp;
        var L = []; try { L = (DATA && DATA.parques) || []; } catch (e) { }
        var p = L.filter(function (x) { return Number(x._row) === Number(payload.row); })[0];
        if (!p || p.Placeholder) return resp;
        var fim = somaDuracao(p.Duracao);
        return Promise.resolve(orig({ action: 'updateCell', sheet: 'RD_Parques', row: payload.row, field: 'Data', value: "'" + fim, autoUnblank: false }))
          .then(function (r2) {
            if (r2 && r2.ok !== false) { p.Data = fim; setTimeout(function () { try { if (typeof renderBlock === 'function') renderBlock('b1'); } catch (e) { } }, 300); }
            return resp;
          }).catch(function () { return resp; });
      });
    };
    return true;
  }
  if (!gancho()) { var t = 0, iv = setInterval(function () { if (gancho() || ++t > 120) clearInterval(iv); }, 500); }
})();
/* 28/11/2026 (Robson): caixa CIDADE ao lado de Estado em todos os cards (editável, grava na coluna "Cidade" de RD_Parques)
   e campo "Cidade do projeto" no Novo Projeto. Estado e Cidade ficam sempre na mesma linha. */
(function () {
  'use strict';
  var feito = false;
  function campo(ch) { var v = ch.querySelector('[data-field]'); return v ? v.getAttribute('data-field') : ''; }
  function instalar() {
    if (feito) return true;
    if (typeof buildChipsHtml !== 'function' || typeof CHIP_ORDER === 'undefined' || typeof CHIP_LABELS === 'undefined') return false;
    feito = true;
    CHIP_LABELS.Cidade = 'Cidade';
    var orig = buildChipsHtml;
    window.buildChipsHtml = function (p) {
      var h = orig.apply(this, arguments);
      if (!p || p.Placeholder || h.indexOf('data-field="Estado"') < 0) return h;
      var tpl = document.createElement('template'); tpl.innerHTML = h;
      var chips = Array.prototype.slice.call(tpl.content.children);
      var esc = typeof escapeHtml === 'function' ? escapeHtml : function (s) { return String(s); };
      function pega(f) { var i = chips.findIndex(function (c) { return campo(c) === f; }); return i >= 0 ? chips.splice(i, 1)[0] : null; }
      function mk(html) { var t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; }
      /* 02/12/2026 (Robson): sem caixa Card; Estado e Cidade numa caixa so (Cidade/Estado); Cintos foi para a direita
         (embaixo do Report EHS); no lugar dos Cintos, a equipe no padrao "MAT - NOME - UF". */
      pega('Card'); pega('Estado'); pega('Cidade'); pega('Cintos');
      pega('Condicao');   /* 02/12/2026 (Robson): caixa Condição excluída - essa info vai em Observações gerais */
      var tipo = pega('Tipo'), sup = pega('Supervisor'), cli = pega('Cliente'), dat = pega('Data'), esp = pega('Especialista');
      var uf = ''; try { uf = typeof estadoDe === 'function' ? estadoDe(p) : String(p.Estado || ''); } catch (e0) { }
      var cidRaw = String(p.Cidade == null ? '' : p.Cidade).trim(), mm = cidRaw.match(/^(.*?)\s*\/\s*([A-Za-z]{2})$/);
      var cid = mm ? mm[1] : cidRaw; if (!uf && mm) uf = mm[2].toUpperCase();
      var txt = cid && uf ? cid + '/' + uf : (cid || uf || '');
      var ce = mk('<span class="chip ew-cidest"><span class="chip-label">Cidade/Estado</span><span class="chip-value ew-cidest-v" contenteditable="true" title="Ex.: Parazinho/RN">' + esc(txt) + '</span></span>');
      var out = [tipo, sup, ce, cli, dat, esp].filter(Boolean);
      /* 01/12/2026 (Robson): Blocos 2 e 3 - caixa "Previsão de duração" (coluna Duracao), editável. */
      if (p.Bloco === 'b2' || p.Bloco === 'b3') {
        var DUR = ['1 semana', '15 dias', '1 mês', '2 meses', '3 meses', '4 meses', '5 meses', '6 meses'], atual = String(p.Duracao == null ? '' : p.Duracao).trim();
        var ops = '<option value="">—</option>' + DUR.map(function (d) { return '<option' + (d === atual ? ' selected' : '') + '>' + d + '</option>'; }).join('') + (atual && DUR.indexOf(atual) < 0 ? '<option selected>' + esc(atual) + '</option>' : '');
        out.push(mk('<span class="chip ew-dur-chip" title="Ao entrar no Bloco 1, a previsão de término é calculada: data de entrada + duração"><span class="chip-label">Previsão de duração</span><select class="ew-dur-sel" style="background:transparent;color:inherit;border:0;font:inherit;font-weight:700;padding:0;margin:0;max-width:100%;cursor:pointer">' + ops + '</select></span>'));
      }
      out = out.concat(chips);   // outras caixas que existirem (EHS, Condição, Qualidade...)
      var linhas = []; try {
        (DATA.equipe || []).filter(function (e) { return e.ParkID === p.ParkID && String(e.Val1 || '').trim(); })
          .sort(function (a, b) { return (Number(a.Ordem) || 0) - (Number(b.Ordem) || 0); })
          .forEach(function (e) {
            /* 02/12/2026 (Robson): data de mobilização embaixo de cada técnico (coluna MobData). Bloco 1 editável; Blocos 2/3 "MOB: —". */
            var nm = typeof nomeCurtoCelula === 'function' ? nomeCurtoCelula(String(e.Val1)) : String(e.Val1);
            var mob = String(e.MobData == null ? '' : e.MobData).replace(/^'/, '').trim();
            var mobH = p.Bloco === 'b1'
              ? '<span class="ew-mob">MOB: <span class="ew-mob-v" contenteditable="true" data-row="' + Number(e._row) + '" data-park="' + esc(e.ParkID) + '" data-vazio="dd/mm/aaaa" title="Data de mobilização (dd/mm/aaaa)">' + esc(mob) + '</span></span>'
              : '<span class="ew-mob">MOB: —</span>';
            linhas.push(esc(nm) + '<br>' + mobH);
          });
      } catch (e1) { }
      out.push(mk('<span class="chip chip-wide ew-equipe-chip"><span class="chip-label">Equipe</span><span class="chip-value">' + (linhas.length ? linhas.join('<br>') : '—') + '</span></span>'));
      out.forEach(function (c) { c.style.gridColumn = ''; });
      out[out.length - 1].style.gridColumn = '1 / -1';
      return out.map(function (c) { return c.outerHTML; }).join('');
    };
    try { ['b1', 'b2', 'b3'].forEach(function (b) { renderBlock(b); }); } catch (e) { }
    return true;
  }
  if (!instalar()) { var t = 0, iv = setInterval(function () { if (instalar() || ++t > 120) clearInterval(iv); }, 500); }
})();
/* 30/11/2026 (Robson): PADRÃO DO NOME NA TABELA DE EQUIPE: "MAT - NOME SOBRENOME - UF".
   - UF vem da base de equipes (VAGAS) pela matrícula; sem isso, da própria célula. Nível IRATA (N1/N2/N3) e outros textos
     depois do nome deixam de aparecer junto do nome (o nível já está na coluna Certificação).
   - Só exibição: o valor gravado continua o nome oficial completo (ao clicar para editar aparece o texto gravado).
   TROCA DE TÉCNICO: quando o titular (Val1) muda, a coluna Certificação daquela linha é regravada com o nível e as
   certificações do técnico que entrou (base de equipes). Vaga esvaziada limpa a certificação. */
(function () {
  'use strict';
  var UFS = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');
  var TECS = null, pedido = null, RES = null;   // RES: {mat: [RESUMO IGOR, UF]} da VAGAS MESTRE (30/11/2026)
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function carregar() {
    if (TECS || pedido || !window.EWAuth || !EWAuth.post) return pedido;
    var pRes = EWAuth.post({ action: 'indicarEquipes', modo: 'resumoVagas' }).then(function (j) { if (j && j.ok && j.resumos) RES = j.resumos; }).catch(function () { });
    pedido = Promise.all([pRes, EWAuth.post({ action: 'indicarEquipes', modo: 'tecnicos' })]).then(function (rr) { return rr[1]; }).then(function (j) {
      if (j && j.ok && j.tecnicos) {
        TECS = {};
        j.tecnicos.forEach(function (r) { TECS[String(r[0])] = { mat: String(r[0]), nome: String(r[1] || ''), nivel: String(r[2] || ''), uf: String(r[3] || ''), certs: r[5] || [], n: norm(r[1]) }; });
        try { ['b1', 'b2', 'b3'].forEach(function (b) { renderBlock(b); }); } catch (e) { }
        [0, 4000, 12000, 30000, 70000].forEach(function (ms) { setTimeout(function () { try { reconciliar(); } catch (e) { } }, ms); });   // a tabela de equipes pode carregar depois da base
      }
    }).catch(function () { }).then(function () { pedido = null; });
    return pedido;
  }
  function matDoNome(nome) {
    var k = norm(nome); if (!k) return '';
    try { if (typeof NOMES_OFICIAIS !== 'undefined' && NOMES_OFICIAIS[k]) return String(NOMES_OFICIAIS[k]); } catch (e) { }
    if (TECS) { var c = Object.keys(TECS).filter(function (m) { return TECS[m].n === k; }); if (c.length === 1) return c[0]; }
    return '';
  }
  function ufDe(mat, resto) {
    var rv = mat && RES && RES[mat] ? String(RES[mat][1] || '').toUpperCase().trim() : '';
    if (UFS.indexOf(rv) >= 0) return rv;                       // UF da VAGAS MESTRE
    var t = mat && TECS && TECS[mat];
    if (t && UFS.indexOf(String(t.uf).toUpperCase().trim()) >= 0) return String(t.uf).toUpperCase().trim();
    var m = String(resto || '').toUpperCase().match(/\b[A-Z]{2}\b/g) || [];
    for (var i = 0; i < m.length; i++) if (UFS.indexOf(m[i]) >= 0) return m[i];
    return '';
  }
  function segmento(seg) {
    var m = String(seg).match(/^(\s*)(.*?)(\s+[—–-]\s+.*|\s+\(.*)?$/);
    if (!m) return seg;
    var nome = m[2], resto = m[3] || '', mat = matDoNome(nome);
    if (!mat) return seg;
    var uf = ufDe(mat, resto), nota = (resto.match(/\(.*\)\s*$/) || [''])[0];
    var pal = nome.trim().split(/\s+/), sob = pal.slice(1).filter(function (w) { return !/^(DA|DE|DO|DAS|DOS|E)$/i.test(w); })[0];
    var curto = pal[0] + (sob ? ' ' + sob : '');   // "ARLINDO DA SILVA" -> "ARLINDO SILVA"
    return m[1] + mat + ' - ' + curto + (uf ? ' - ' + uf : '') + (nota ? ' ' + nota : '');
  }
  /* certificação no formato da coluna (chips separados por vírgula): "N1, BST, ART" */
  /* 30/11/2026 (Robson): CERTIFICAÇÃO na reunião = NÍVEL IRATA da VAGAS MESTRE (RESUMO IGOR) + BST/ART VÁLIDOS da planilha
     de Segurança (fonte única de certificações, a mesma do algoritmo). Curso vencido não aparece. Ex.: "N1 + BST + ART". */
  function certsTexto(mat) {
    var t = TECS && TECS[mat], rz = mat && RES && RES[mat] ? String(RES[mat][0] || '').toUpperCase() : '';
    if (!t && !rz) return null;
    var it = [], nv = (rz.match(/\bN\s*([123])\b/) || [])[1];
    if (nv) it.push('N' + nv);
    else if (/REPARADOR/.test(rz)) it.push('REPARADOR');
    else if (t) { var n2 = String(t.nivel || '').toUpperCase().replace(/^NIVEL\s*/, 'N').trim(); if (/^N[123]$/.test(n2)) it.push(n2); }
    if (t) {
      ['BST', 'ART'].forEach(function (k) {
        if ((t.certs || []).some(function (c) { c = String(c).trim(); return new RegExp('^' + k + '\\b', 'i').test(c) && !/vencid/i.test(c); })) it.push(k);
      });
    }
    return it.join(' + ');
  }
  /* 07/12/2026 (Robson): RECONCILIAÇÃO DA CERTIFICAÇÃO. O texto da célula só era gravado quando o técnico entrava na linha; se ele
     ainda não estava na base naquele momento (ex.: 422 e 423) a célula ficava vazia, e mudança de nível na VAGAS MESTRE (RESUMO IGOR)
     nunca chegava às linhas já criadas. Agora, ao carregar a base: (1) célula vazia recebe nível + BST/ART; (2) se o nível gravado
     (N1/N2/N3) difere do da VAGAS MESTRE, troca SÓ o nível e mantém o resto do texto (ex.: "LOTO habilitado GE"). Nunca apaga nada. */
  function reconciliar() {
    if (typeof DATA === 'undefined' || !DATA.equipe || !DATA.parques || typeof colunasEquipe !== 'function' || typeof window.apiPost !== 'function') return;
    var semAc = function (c) { return String(c).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
    var fila = [];
    DATA.equipe.forEach(function (row) {
      var p = DATA.parques.filter(function (x) { return x.ParkID === row.ParkID; })[0];
      if (!p || p.Placeholder || (p.Bloco !== 'b1' && p.Bloco !== 'b2' && p.Bloco !== 'b3')) return;
      var nome = String(row.Val1 || '').split('=')[0].split(/\s[—–-]\s|\s\(/)[0];
      if (!norm(nome)) return;
      var mat = matDoNome(nome); if (!mat) return;
      var cols = colunasEquipe(p), ci = cols.findIndex(function (c) { return /certifica/i.test(semAc(c)); });
      if (ci < 0) return;
      var f = 'Val' + (ci + 1), atual = String(row[f] == null ? '' : row[f]).trim(), novo = certsTexto(mat);
      if (!novo) return;
      var valor = null;
      if (!atual) valor = novo;
      else {
        var na = atual.match(/\bN([123])\b/), nn = novo.match(/\bN([123])\b/);
        if (na && nn && na[1] !== nn[1]) valor = atual.replace(/\bN[123]\b/, 'N' + nn[1]);
      }
      if (valor != null && valor !== atual) fila.push({ row: row, f: f, valor: valor });
    });
    if (!fila.length || fila.length > 30) return;   // mais que isso = algo estranho, não grava
    var seq = Promise.resolve();
    fila.forEach(function (it) {
      seq = seq.then(function () {
        return Promise.resolve(window.apiPost({ action: 'updateCell', sheet: 'RD_Equipe', row: it.row._row, field: it.f, value: it.valor, autoUnblank: false }))
          .then(function (r) { if (r && r.ok !== false) it.row[it.f] = it.valor; }).catch(function () { });
      });
    });
    seq.then(function () { setTimeout(function () { try { ['b1', 'b2', 'b3'].forEach(function (b) { renderBlock(b); }); } catch (e) { } }, 300); });
  }
  var ok = false;
  function instalar() {
    if (ok) return true;
    if (typeof nomeCurtoSegmento !== 'function' || typeof window.apiPost !== 'function' || typeof renderBlock !== 'function') return false;
    ok = true;
    window.nomeCurtoSegmento = segmento;
    var orig = window.apiPost;
    window.apiPost = function (payload) {
      /* linha NOVA de equipe (card criado no Novo Projeto, vaga acrescentada): já nasce com a certificação do técnico */
      var nova = payload && payload.action === 'addRow' && payload.sheet === 'RD_Equipe' && payload.template && norm(String(payload.template.Val1 || '').split('=')[0].split(/\s[—–-]\s|\s\(/)[0]);
      if (nova) {
        var self = this, args = arguments;
        return Promise.resolve(carregar()).then(function () {
          try {
            var tp = payload.template, p0 = DATA.parques.filter(function (x) { return x.ParkID === tp.ParkID; })[0];
            var cols0 = (p0 && typeof colunasEquipe === 'function') ? colunasEquipe(p0) : ['Nome — Estado', 'Certificação'];
            var ci0 = cols0.findIndex(function (c) { return /certifica/i.test(String(c).normalize('NFD').replace(/[\u0300-\u036f]/g, '')); });
            var f0 = 'Val' + ((ci0 < 0 ? 1 : ci0) + 1), c0 = certsTexto(matDoNome(String(tp.Val1).split('=')[0].split(/\s[—–-]\s|\s\(/)[0]));
            if (c0 && !String(tp[f0] || '').trim()) tp[f0] = c0;
          } catch (e) { }
          return orig.apply(self, args);
        });
      }
      var troca = payload && payload.action === 'updateCell' && payload.sheet === 'RD_Equipe' && payload.field === 'Val1';
      var antes = null;
      if (troca) { try { var r0 = DATA.equipe.filter(function (x) { return Number(x._row) === Number(payload.row); })[0]; antes = r0 ? String(r0.Val1 || '') : null; } catch (e) { } }
      var pr = orig.apply(this, arguments);
      if (!troca) return pr;
      return Promise.resolve(pr).then(function (resp) {
        if (!resp || resp.ok === false) return resp;
        try {   // 01/12/2026: reabrevia na hora a célula do nome ("MAT - NOME - UF"), mesmo digitado à mão
          var tdN = document.querySelector('tr[data-row="' + payload.row + '"] td[data-field="Val1"]');
          if (tdN && document.activeElement !== tdN && typeof nomeCurtoCelula === 'function') { tdN.dataset.raw = String(payload.value || ''); tdN.classList.add('nome-curto'); tdN.textContent = nomeCurtoCelula(tdN.dataset.raw); }
        } catch (e0) { }
        var novo = String(payload.value || '').split('=')[0].split(/\s[—–-]\s|\s\(/)[0];
        if (antes != null && antes !== String(payload.value || '') && norm(String(antes).split('=')[0].split(/\s[—–-]\s|\s\(/)[0]) === norm(novo)) return resp;   // mesmo técnico
        /* 30/11/2026: a LINHA INTEIRA passa a ser do técnico que entrou. Certificação = nível + ART/BST da VAGAS;
           Observação, Sistema, Smart, Cliente e Integração (dados do técnico anterior) ficam em branco para preencher;
           bonificação e alertas de certificação são calculados pelo nome a cada desenho da tela.
           O que foi apagado fica registrado no log de edições do servidor (valor anterior). */
        return Promise.resolve(carregar()).then(function () {
          var row = DATA.equipe.filter(function (x) { return Number(x._row) === Number(payload.row); })[0]; if (!row) return resp;
          var p = DATA.parques.filter(function (x) { return x.ParkID === row.ParkID; })[0]; if (!p) return resp;
          var cols = typeof colunasEquipe === 'function' ? colunasEquipe(p) : [];
          var semAc = function (c) { return String(c).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
          var mat = matDoNome(novo), cert = norm(novo) ? certsTexto(mat) : '';
          var mud = {};
          cols.forEach(function (c, i) {
            if (i === 0) return;                                   // o próprio nome
            var f = 'Val' + (i + 1);
            if (/certifica/i.test(semAc(c))) mud[f] = cert == null ? '' : cert;
            else if (String(row[f] || '').trim()) mud[f] = '';
          });
          (typeof INTEGRACAO_COLS !== 'undefined' ? INTEGRACAO_COLS : []).forEach(function (c) { if (String(row[c.f] || '').trim()) mud[c.f] = ''; });
          var seq = Promise.resolve();
          Object.keys(mud).forEach(function (f) {
            if (String(row[f] == null ? '' : row[f]) === mud[f]) return;
            seq = seq.then(function () {
              return Promise.resolve(orig({ action: 'updateCell', sheet: 'RD_Equipe', row: payload.row, field: f, value: mud[f], autoUnblank: false }))
                .then(function (r2) { if (r2 && r2.ok !== false) row[f] = mud[f]; }).catch(function () { });
            });
          });
          return seq.then(function () { setTimeout(function () { try { renderBlock(p.Bloco); } catch (e) { } }, 200); return resp; });
        });
      });
    };
    carregar();
    try { ['b1', 'b2', 'b3'].forEach(function (b) { renderBlock(b); }); } catch (e) { }
    return true;
  }
  if (!instalar()) { var t = 0, iv = setInterval(function () { if (instalar() || ++t > 120) clearInterval(iv); }, 500); }
})();

/* ===== 30/11/2026 (Robson): CORREÇÃO "o nome volta sozinho" =====
 * Causa: a página grava a célula mas não atualiza a cópia local (DATA). Quando a tela era redesenhada,
 * voltava o técnico antigo; e qualquer clique + saída da célula regravava o antigo na planilha
 * (assim o Jeferson voltou no lugar do Lennon). Redesenhar com alguém digitando também podia apagar a célula (Arthur).
 * 1) Toda gravação OK em RD_Equipe/RD_Parques atualiza DATA na hora.
 * 2) A tela não é redesenhada enquanto alguém está editando uma célula daquele bloco: espera sair da célula. */
(function () {
  if (window.__ewFixRevert) return;
  function instalar() {
    if (typeof window.apiPost !== 'function' || typeof window.renderBlock !== 'function' || typeof DATA === 'undefined') return false;
    window.__ewFixRevert = 1;
    var origRender = window.renderBlock, pend = {};
    window.renderBlock = function (b) {
      var ae = document.activeElement, host = b && document.getElementById(b);
      if (ae && ae.isContentEditable && (!host || host.contains(ae))) {
        if (!pend[b]) { pend[b] = 1; ae.addEventListener('blur', function () { setTimeout(function () { pend[b] = 0; window.renderBlock(b); }, 350); }, { once: true }); }
        return;
      }
      /* 30/11/2026: a tela não pula ao redesenhar - guarda o projeto que está no meio da tela e o devolve ao mesmo lugar */
      var anc = null, topo = 0, cy = window.innerHeight / 2;
      try {
        var ps = document.querySelectorAll('.panel[data-parkid]');
        for (var i = 0; i < ps.length; i++) { var rc = ps[i].getBoundingClientRect(); if (rc.top <= cy && rc.bottom >= cy) { anc = ps[i].dataset.parkid; topo = rc.top; break; } }
      } catch (e0) { }
      var res = origRender.apply(this, arguments);
      function volta() {
        try {
          if (!anc) return;
          var el = document.querySelector('.panel[data-parkid="' + (window.CSS && CSS.escape ? CSS.escape(anc) : anc) + '"]'); if (!el) return;
          var d = el.getBoundingClientRect().top - topo; if (Math.abs(d) > 1) window.scrollBy(0, d);
        } catch (e1) { }
      }
      volta(); requestAnimationFrame(function () { volta(); requestAnimationFrame(volta); }); setTimeout(volta, 300);
      return res;
    };
    try { renderBlock = window.renderBlock; } catch (e) { }
    var origPost = window.apiPost;
    window.apiPost = function (payload) {
      var pr = origPost.apply(this, arguments);
      if (!payload || payload.action !== 'updateCell' || (payload.sheet !== 'RD_Equipe' && payload.sheet !== 'RD_Parques')) return pr;
      return Promise.resolve(pr).then(function (resp) {
        try {
          if (resp && resp.ok !== false) {
            var lista = payload.sheet === 'RD_Equipe' ? DATA.equipe : DATA.parques;
            var r = (lista || []).filter(function (x) { return Number(x._row) === Number(payload.row); })[0];
            if (r) {
              var v = payload.value == null ? '' : String(payload.value);
              if (payload.sheet === 'RD_Equipe' && payload.field === 'Val1' && v.indexOf('=') < 0) v = v.split(/\s[—–-]\s|\s\(/)[0].replace(/^\s*\d+\s*[·-]\s*/, '').trim();
              if (payload.sheet === 'RD_Parques') v = v.replace(/^'/, '');
              r[payload.field] = v;
            }
          }
        } catch (e) { }
        return resp;
      });
    };
    try { apiPost = window.apiPost; } catch (e) { }
    return true;
  }
  if (!instalar()) { var t = 0, iv = setInterval(function () { if (instalar() || ++t > 120) clearInterval(iv); }, 500); }
})();

/* ===== 01/12/2026 (Robson): NOME DO PROJETO EDITÁVEL NO BLOCO 3 — SÓ ADMINISTRADOR =====
 * Nos cards do Bloco 3, o perfil ADMIN clica no nome do projeto, edita e sai (Enter ou clique fora).
 * Grava na RD_Parques (planilha dos projetos criados). O servidor também confere: só ADMIN, só Bloco 3, linha certa.
 * Nos Blocos 1 e 2 o nome continua travado. Outros perfis não veem a edição. */
(function () {
  if (window.__ewRenomear) return; window.__ewRenomear = 1;
  function ehAdmin() { try { var i = window.EWAuth && EWAuth.info ? EWAuth.info() : null; return !!(i && i.perfil === 'ADMIN'); } catch (e) { return false; } }
  var st = document.createElement('style');
  st.textContent = '#b3 h2.ew-nome-edit{cursor:text;border-bottom:1px dashed rgba(255,255,255,.35)}#b3 h2.ew-nome-edit:hover{border-bottom-color:#2e9e6b}#b3 h2.ew-nome-edit:focus{outline:2px solid #2e9e6b;outline-offset:2px;border-bottom-color:transparent}';
  document.head.appendChild(st);
  function aviso(msg, ok) {
    var d = document.createElement('div'); d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100000;color:#fff;padding:10px 16px;border-radius:8px;font:600 13px sans-serif;max-width:640px;box-shadow:0 6px 18px rgba(0,0,0,.45);background:' + (ok ? '#1f6b47' : '#7a1f1f');
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 5000);
  }
  function marcar() {
    if (!ehAdmin()) return;
    var hs = document.querySelectorAll('#b3 .panel[data-parkid] h2[data-field="NomeParque"]');
    Array.prototype.forEach.call(hs, function (h) {
      var pn = h.closest('.panel'); if (!pn || pn.classList.contains('blank-panel')) return;
      if (h.getAttribute('contenteditable') !== 'true') { h.setAttribute('contenteditable', 'true'); h.classList.add('ew-nome-edit'); h.title = 'Editar nome do projeto (só administrador). Enter para salvar, Esc para cancelar.'; }
    });
  }
  var antes = new WeakMap();
  document.addEventListener('focus', function (e) { var h = e.target; if (h && h.matches && h.matches('#b3 h2.ew-nome-edit')) antes.set(h, h.textContent.trim()); }, true);
  document.addEventListener('keydown', function (e) {
    var h = e.target; if (!h || !h.matches || !h.matches('#b3 h2.ew-nome-edit')) return;
    if (e.key === 'Enter') { e.preventDefault(); h.blur(); }
    else if (e.key === 'Escape') { e.preventDefault(); h.textContent = antes.get(h) || h.textContent; h.blur(); }
  }, true);
  /* captura: a gravação da própria página (sem conferência) não roda; grava aqui com ParkID */
  document.addEventListener('blur', function (e) {
    var h = e.target; if (!h || !h.matches || !h.matches('#b3 h2[data-field="NomeParque"]')) return;
    e.stopPropagation();
    if (!h.classList.contains('ew-nome-edit')) return;
    var pn = h.closest('.panel'), velho = antes.get(h) || '', novo = h.textContent.replace(/\s+/g, ' ').trim().toUpperCase();
    if (!pn) return;
    if (!novo) { h.textContent = velho; aviso('Nome do projeto não pode ficar vazio.'); return; }
    if (novo === velho.toUpperCase()) { h.textContent = velho; return; }
    h.textContent = novo;
    window.apiPost({ action: 'updateCell', sheet: 'RD_Parques', row: Number(pn.dataset.row), parkId: pn.dataset.parkid, field: 'NomeParque', value: novo, autoUnblank: false })
      .then(function (r) {
        if (r && r.ok !== false) { antes.set(h, novo); aviso('Nome do projeto salvo: ' + novo, true); return; }
        h.textContent = velho;
        var m = r && r.motivo; aviso(m === 'NEGADO' ? 'Só o administrador pode renomear projetos.' : m === 'SO_BLOCO_3' ? 'Só dá para renomear projetos do Bloco 3.' : m === 'LINHA_MUDOU' ? 'A tela está desatualizada. Recarregue (Ctrl+F5) e tente de novo.' : 'Não foi possível salvar o nome (' + (m || 'erro') + ').');
      })
      .catch(function () { h.textContent = velho; aviso('Sem conexão: o nome não foi salvo.'); });
  }, true);
  var ag = 0;
  new MutationObserver(function () { if (ag) return; ag = requestAnimationFrame(function () { ag = 0; marcar(); }); }).observe(document.body, { childList: true, subtree: true });
  var n = 0, t = setInterval(function () { marcar(); if (++n > 60) clearInterval(t); }, 1000);
})();

/* 01/12/2026 (Robson): grava a "Previsão de duração" escolhida no card (Blocos 2 e 3) na coluna Duracao da RD_Parques */
(function () {
  if (window.__ewDurCard) return; window.__ewDurCard = 1;
  var st = document.createElement('style'); st.textContent = '.ew-dur-sel option{color:#111;background:#fff}'; document.head.appendChild(st);
  document.addEventListener('change', function (e) {
    var sel = e.target; if (!sel || !sel.classList || !sel.classList.contains('ew-dur-sel')) return;
    var pn = sel.closest('.panel[data-parkid]'); if (!pn || typeof window.apiPost !== 'function') return;
    var v = sel.value;
    Promise.resolve(window.apiPost({ action: 'updateCell', sheet: 'RD_Parques', row: Number(pn.dataset.row), field: 'Duracao', value: v, autoUnblank: false }))
      .then(function (r) {
        if (r && r.ok === false) {
          var d = document.createElement('div'); d.textContent = 'Não foi possível salvar a duração (' + (r.motivo || 'erro') + ').';
          d.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100000;background:#7a1f1f;color:#fff;padding:10px 16px;border-radius:8px;font:600 13px sans-serif';
          document.body.appendChild(d); setTimeout(function () { d.remove(); }, 6000);
        }
      })
      .catch(function () { });
  });
})();

/* ===== 01/12/2026 (Robson): Blocos 2 e 3 sem o status (Em atividade / Stand-by...): status só vale no Bloco 1.
 * Bloco 3: caixa FLUTUANTE à direita "Cintos — Blocos 2 e 3" com os 4 modelos da Lista de Cintos (agrupados pelo CA)
 * e quantos projetos dos Blocos 2 e 3 usam cada um (+ técnicos escalados). Sem cinto identificado = Indefinido. ===== */
(function () {
  if (window.__ewPainelCintos) return; window.__ewPainelCintos = 1;
  var MODELOS = [
    { ca: '35.927', nome: 'EXOFIT (DBI Sala)', re: /exofit|dbi\s*sala/i },
    { ca: '40.851', nome: 'Miller Revolution R6', re: /revolution|miller|\br6\b/i },
    { ca: '43.701', nome: 'Hailo', re: /hailo/i },
    { ca: '38.177', nome: 'Avanti', re: /avanti/i }
  ];
  var st = document.createElement('style');
  st.textContent = '#b2 .status-col .status-select,#b3 .status-col .status-select{display:none}' +
    '#ewCintosBox{position:fixed;right:14px;top:150px;z-index:9000;width:250px;background:#0f2235;border:1px solid #2e7d5b;border-radius:10px;box-shadow:0 8px 22px rgba(0,0,0,.45);color:#fff;font:13px/1.35 inherit;font-family:inherit}' +
    '#ewCintosBox .h{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid #1f3a52;font-weight:700;font-size:12px;letter-spacing:.03em;text-transform:uppercase;cursor:pointer}' +
    '#ewCintosBox .h small{font-weight:400;text-transform:none;color:#9fb3c8}' +
    '#ewCintosBox .l{padding:6px 12px 10px}#ewCintosBox.min .l{display:none}' +
    '#ewCintosBox .r{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:6px 0;border-bottom:1px dashed #1f3a52}#ewCintosBox .r:last-child{border-bottom:0}' +
    '#ewCintosBox .r.g{display:grid;grid-template-columns:1fr 54px 64px;align-items:baseline}#ewCintosBox .r.g>b,#ewCintosBox .r.g>small{text-align:right}#ewCintosBox .r.cab{padding:2px 0;border-bottom:1px solid #1f3a52}#ewCintosBox .r.cab small{color:#9fb3c8;font-size:10.5px;text-transform:uppercase;letter-spacing:.03em}#ewCintosBox .r b.es{color:#9fb3c8;font-size:15px}#ewCintosBox .r.tot{border-top:1px solid #1f3a52}' + '#ewCintosBox{width:290px}#ewCintosBox .r b{font-size:18px;color:#3ccf8e}#ewCintosBox .r.ind b{color:#e0b341}#ewCintosBox .r span small{display:block;color:#9fb3c8;font-size:11px}' +
    '@media (max-width:900px){#ewCintosBox{top:auto;bottom:12px;transform:none;width:220px}}';
  document.head.appendChild(st);
  var box = document.createElement('div'); box.id = 'ewCintosBox'; box.hidden = true;
  box.innerHTML = '<div class="h" title="Clique para recolher/abrir"><span>Cintos — Blocos 2 e 3</span><small>▾</small></div><div class="l"></div>';
  document.body.appendChild(box);
  try { if (localStorage.getItem('ewCintosMin') === '1') box.classList.add('min'); } catch (e) { }
  box.querySelector('.h').addEventListener('click', function () { box.classList.toggle('min'); try { localStorage.setItem('ewCintosMin', box.classList.contains('min') ? '1' : '0'); } catch (e) { } });
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function modelosDo(txt) {
    var t = String(txt || ''), achou = [];
    var seg = t.match(/cinto:\s*[^·\n]+/gi);   /* só o trecho "Cinto: ..." (trilha/talabarte Hailo não contam como cinto) */
    if (seg) t = seg.join(' ');
    MODELOS.forEach(function (m, i) { if (t.indexOf(m.ca) >= 0 || m.re.test(t)) achou.push(i); });
    return achou;
  }
  var ultimo = '';
  function atualizar() {
    var b3 = document.getElementById('b3');
    var vis = false;   /* aparece enquanto o Bloco 3 está na tela (inclusive em Tela Cheia) */
    if (b3 && b3.getClientRects().length) { var rb = b3.getBoundingClientRect(); vis = rb.bottom > 80 && rb.top < window.innerHeight - 80; if (vis) box.style.right = Math.max(8, window.innerWidth - rb.right + 10) + 'px'; }
    box.hidden = !vis;
    if (box.hidden || typeof DATA === 'undefined' || !DATA || !DATA.parques) return;
    var cont = MODELOS.map(function () { return { p: 0, t: 0 }; }), ind = { p: 0, t: 0, nomes: [] };
    DATA.parques.forEach(function (p) {
      if (!p || p.Placeholder || (p.Bloco !== 'b2' && p.Bloco !== 'b3')) return;
      var txt = ''; try { txt = typeof cintosDe === 'function' ? cintosDe(p) : (p.Cintos || ''); } catch (e) { }
      /* 01/12 (Robson): duas contas - PLANO = 3 técnicos por projeto; ESCALADOS = titulares preenchidos hoje */
      var tec = (DATA.equipe || []).filter(function (e) { return e.ParkID === p.ParkID && String(e.Val1 || '').trim(); }).length;
      var ms = modelosDo(txt);
      if (!ms.length) { ind.p++; ind.t += tec; ind.nomes.push(p.NomeParque); return; }
      ms.forEach(function (i) { cont[i].p++; cont[i].t += tec; });
    });
    var PL = 3, totP = 0, totE = 0;
    function linha(nome, sub, proj, esc, cls) {
      totP += proj * PL; totE += esc;
      return '<div class="r g' + (cls ? ' ' + cls : '') + '"><span>' + esc_(nome) + '<small>' + sub + '</small></span><b class="pl">' + (proj * PL) + '</b><b class="es">' + esc + '</b></div>';
    }
    var esc_ = esc;
    var h = '<div class="r g cab"><span></span><small>Plano</small><small>Escalados</small></div>' +
      MODELOS.map(function (m, i) { return linha(m.nome, 'CA ' + m.ca + ' · ' + cont[i].p + ' projeto(s)', cont[i].p, cont[i].t, ''); }).join('') +
      linha('Indefinido', ind.p + ' projeto(s)', ind.p, ind.t, 'ind').replace('<div class="r g ind"', '<div class="r g ind" title="' + esc(ind.nomes.join(', ')) + '"') +
      '<div class="r g tot"><span><b style="font-size:13px;color:#fff">Total de cintos</b></span><b class="pl">' + totP + '</b><b class="es">' + totE + '</b></div>' +
      '<div style="color:#9fb3c8;font-size:11px;padding-top:4px">Plano = 3 técnicos por projeto × modelos do projeto. Escalados = titulares preenchidos hoje × modelos. Projeto com 2 modelos: cada técnico leva 1 de cada. Atualiza sozinho.</div>';
    if (h !== ultimo) { ultimo = h; box.querySelector('.l').innerHTML = h; }
  }
  setInterval(atualizar, 1500); window.addEventListener('scroll', function () { atualizar(); }, { passive: true }); window.addEventListener('resize', atualizar);
  document.addEventListener('click', function () { setTimeout(atualizar, 300); }, true);
})();

/* ===== 02/12/2026 (Robson): layout do card =====
 * - Caixa "Cintos de alpinismo" no lado DIREITO do card, embaixo do Report EHS (editável; grava na coluna Cintos).
 * - Caixa "Cidade/Estado": ao editar, o texto antes da "/" vai para Cidade e o depois (UF) para Estado. */
(function () {
  if (window.__ewLayout0212) return; window.__ewLayout0212 = 1;
  var st = document.createElement('style');
  st.textContent = '.panel .status-col{width:clamp(170px,14vw,260px)!important;flex:0 0 auto!important}' +
    '.ew-cintos-box{margin-top:8px}.ew-cintos-box .ew-cintos-txt{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px;line-height:1.4;outline:none;min-height:1.2em}' +
    '.ew-cintos-box .ew-cintos-txt:empty:before{content:"—";opacity:.6}.ew-equipe-chip .chip-value{line-height:1.45}';
  document.head.appendChild(st);
  function parque(pn) { try { return (DATA.parques || []).filter(function (x) { return x.ParkID === pn.dataset.parkid; })[0]; } catch (e) { return null; } }
  function textoCintos(p) { var t = ''; try { t = typeof cintosDe === 'function' ? cintosDe(p) : String(p.Cintos || ''); } catch (e) { } return String(t || '').replace(/^—$/, ''); }
  function decorar() {
    Array.prototype.forEach.call(document.querySelectorAll('.panel[data-parkid]'), function (pn) {
      if (pn.classList.contains('blank-panel')) return;
      var col = pn.querySelector('.status-col'); if (!col) return;
      var p = parque(pn); if (!p || p.Placeholder) return;
      var box = col.querySelector('.ew-cintos-box'), t = textoCintos(p);
      if (!box) {
        box = document.createElement('div'); box.className = 'ehs-box ew-cintos-box';
        box.innerHTML = '<div class="ab-title">Cintos de alpinismo</div><div class="ew-cintos-txt" contenteditable="true" title="Editável: apague ou ajuste as linhas"></div>';
        var ehs = col.querySelector('.ehs-col-dir');
        if (ehs && ehs.nextSibling) col.insertBefore(box, ehs.nextSibling); else col.appendChild(box);
      }
      var tx = box.querySelector('.ew-cintos-txt');
      if (document.activeElement !== tx && tx.dataset.orig !== t) { tx.textContent = t.split(' · Cinto:').join('\nCinto:').split(' · Trava').join('\nTrava').split(' · Talabarte').join('\nTalabarte'); tx.dataset.orig = t; }
    });
  }
  function salvar(pn, campos) {
    if (typeof window.apiPost !== 'function') return Promise.resolve();
    var seq = Promise.resolve();
    Object.keys(campos).forEach(function (f) { seq = seq.then(function () { return window.apiPost({ action: 'updateCell', sheet: 'RD_Parques', row: Number(pn.dataset.row), field: f, value: campos[f], autoUnblank: false }); }); });
    return seq;
  }
  document.addEventListener('focusin', function (e) { var el = e.target; if (el && el.classList && (el.classList.contains('ew-cidest-v') || el.classList.contains('ew-cintos-txt'))) el.dataset.antes = el.innerText.trim(); });
  document.addEventListener('focusout', function (e) {
    var el = e.target; if (!el || !el.classList) return;
    var pn = el.closest && el.closest('.panel[data-parkid]'); if (!pn) return;
    var novo = el.innerText.replace(/\s+\n/g, '\n').trim();
    if (novo === String(el.dataset.antes || '')) return;
    if (el.classList.contains('ew-cidest-v')) {
      var m = novo.match(/^(.*?)\s*\/\s*([^\/]+)$/), cid = m ? m[1].trim() : novo, uf = m ? m[2].trim() : '';
      if (/^[a-z]{2}$/i.test(uf)) uf = uf.toUpperCase();
      var c = { Cidade: cid }; if (uf || !novo) c.Estado = uf;
      salvar(pn, c);
    } else if (el.classList.contains('ew-cintos-txt')) {
      var v = novo.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join(' · ');
      salvar(pn, { Cintos: v || '—' });   // vazio grava "—" (apagado de propósito)
      el.dataset.orig = v;
    }
  });
  var ag = 0;
  new MutationObserver(function () { if (ag) return; ag = requestAnimationFrame(function () { ag = 0; try { decorar(); } catch (e) { } }); }).observe(document.body, { childList: true, subtree: true });
  setInterval(function () { try { decorar(); } catch (e) { } }, 3000);
})();

/* 02/12/2026 (Robson): MOB - DATA DE MOBILIZAÇÃO DE CADA TÉCNICO (RD_Equipe.MobData, texto dd/mm/aaaa).
 * - Editável clicando na data (só Bloco 1). Valida dd/mm/aaaa; vazio apaga.
 * - Técnico entra numa equipe do Bloco 1 -> MOB = hoje. Sai/vai pra Bloco 2/3 -> MOB apagado.
 * - Projeto passa para o Bloco 1 -> MOB = hoje para toda a equipe (data de entrada). */
(function () {
  if (window.__ewMob) return; window.__ewMob = 1;
  var st = document.createElement('style');
  st.textContent = '.ew-equipe-chip .ew-mob{display:inline-block;font-size:.82em;font-weight:600;opacity:.75;margin-bottom:4px}' +
    '.ew-equipe-chip .ew-mob-v{outline:none;cursor:text;min-width:5.5em;display:inline-block;border-bottom:1px dashed rgba(255,255,255,.35)}' +
    '.ew-equipe-chip .ew-mob-v:empty:before{content:attr(data-vazio);opacity:.5}';
  document.head.appendChild(st);
  function hoje() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function eq() { try { return (DATA && DATA.equipe) || []; } catch (e) { return []; } }
  function pq() { try { return (DATA && DATA.parques) || []; } catch (e) { return []; } }
  function toast(m) { var d = document.createElement('div'); d.textContent = m; d.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#b3261e;color:#fff;padding:10px 16px;border-radius:8px;z-index:99999;font-weight:600'; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3500); }
  var orig = null;
  function gravar(e, v) {
    return Promise.resolve(orig({ action: 'updateCell', sheet: 'RD_Equipe', row: e._row, parkId: e.ParkID, field: 'MobData', value: v }))
      .then(function (r) { if (r && r.ok !== false) e.MobData = v; else toast('Erro ao salvar MOB'); return r; })
      .catch(function () { toast('Erro ao salvar MOB'); });
  }
  function rerender(b) { setTimeout(function () { try { renderBlock(b); } catch (e) { } }, 400); }
  function instalar() {
    if (typeof window.apiPost !== 'function') return false;
    orig = window.apiPost;
    window.apiPost = function (payload) {
      var pr = orig.apply(this, arguments);
      var P = payload || {};
      if (P.action !== 'updateCell') return pr;
      var ehTroca = P.sheet === 'RD_Equipe' && P.field === 'Val1';
      var ehB1 = P.sheet === 'RD_Parques' && P.field === 'Bloco';
      if (!ehTroca && !ehB1) return pr;
      return Promise.resolve(pr).then(function (resp) {
        if (!resp || resp.ok === false) return resp;
        try {
          if (ehTroca) {
            var e = eq().filter(function (x) { return Number(x._row) === Number(P.row); })[0];
            if (e) {
              var p = pq().filter(function (x) { return x.ParkID === e.ParkID; })[0];
              var tem = String(P.value == null ? '' : P.value).trim();
              var v = tem && p && p.Bloco === 'b1' ? hoje() : '';
              if (String(e.MobData || '') !== v) gravar(e, v).then(function () { if (p) rerender(p.Bloco); });
            }
          } else {
            var p2 = pq().filter(function (x) { return Number(x._row) === Number(P.row); })[0];
            if (p2 && !p2.Placeholder) {
              var v2 = P.value === 'b1' ? hoje() : '';
              var L = eq().filter(function (x) { return x.ParkID === p2.ParkID && String(x.Val1 || '').trim(); });
              L.reduce(function (ac, x) { return ac.then(function () { return gravar(x, v2); }); }, Promise.resolve())
                .then(function () { rerender(P.value); });
            }
          }
        } catch (e9) { }
        return resp;
      });
    };
    try { apiPost = window.apiPost; } catch (e) { }
    return true;
  }
  if (!instalar()) { var t = 0, iv = setInterval(function () { if (instalar() || ++t > 120) clearInterval(iv); }, 500); }
  document.addEventListener('keydown', function (ev) { var el = ev.target; if (el && el.classList && el.classList.contains('ew-mob-v') && ev.key === 'Enter') { ev.preventDefault(); el.blur(); } }, true);
  document.addEventListener('focusout', function (ev) {
    var el = ev.target; if (!el || !el.classList || !el.classList.contains('ew-mob-v')) return;
    ev.stopPropagation();
    var v = el.textContent.replace(/\s+/g, '').trim();
    var m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/);
    var e = eq().filter(function (x) { return Number(x._row) === Number(el.dataset.row); })[0];
    if (!e) return;
    var atual = String(e.MobData || '').replace(/^'/, '');
    if (v && !m) { toast('Data inválida. Use dd/mm/aaaa'); el.textContent = atual; return; }
    if (m) { var a = m[3].length === 2 ? '20' + m[3] : m[3]; v = ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + a; el.textContent = v; }
    if (v === atual) return;
    if (!orig) return;
    gravar(e, v);
  }, true);
})();

/* 02/12/2026 (Robson): MOTIVO NA MESMA LINHA quando o titular nao pode ficar / foi retirado.
 * - Ao gravar um titular: se o servidor recusa (fora da VAGAS / Desqualificado / Administrativo) ou se ele esta Indisponivel
 *   num projeto do Bloco 2/3 (a regra do servidor tira automaticamente), aparece um aviso e o motivo fica escrito embaixo da celula.
 * - Linha com titular vazio e Observacao "⚠ ... saiu: ..." (gravada pela regra) mostra esse motivo embaixo da celula do titular.
 * So exibicao: nada novo e gravado na planilha. */
(function () {
  if (window.__ewMotivoTit) return; window.__ewMotivoTit = 1;
  var ST = null, stAt = 0, pedido = null, MOT = {};
  /* motivo da recusa feita na propria tela (trava do titular) */
  window.__ewMotivoSet = function (row, txt) { MOT[String(row)] = txt; setTimeout(decorar, 50); };
  window.__ewMotivoRecusa = function (digitado, lista) {
    var bruto = String(digitado || '').trim();
    if (bruto.indexOf('=') >= 0) return 'Não gravado: substituto na mesma célula não é aceito. Deixe só o titular e escreva o segundo nome no campo Observação.';
    var q = nomeCel(bruto), ws = q.split(' ').filter(Boolean);
    if (!ws.length) return '';
    var casa = function (n) { var w = norm(n).split(' '); return ws.every(function (t) { return w.some(function (x) { return x.indexOf(t) === 0; }); }); };
    var hits = (lista || []).filter(function (x) { return casa(x[1]); });
    if (hits.length > 1) return 'Não gravado: "' + bruto + '" corresponde a ' + hits.length + ' técnicos da VAGAS (' + hits.slice(0, 3).map(function (x) { return x[0] + ' ' + curto(x[1]); }).join(', ') + (hits.length > 3 ? '…' : '') + '). Escolha o nome completo na lista.';
    carregarStatus();
    var st = ST ? Object.keys(ST).filter(function (m) { return casa(ST[m].nome); }) : [];
    if (st.length === 1) {
      var s0 = ST[st[0]];
      return 'Não gravado: ' + st[0] + ' ' + curto(s0.nome) + ' está "' + (s0.status || 'sem status') + '" na VAGAS e por isso não pode ser titular' + (/desqualif|administ|deslig/i.test(s0.status) ? '' : ' agora') + '.';
    }
    return 'Não gravado: "' + bruto + '" não foi encontrado na VAGAS (sem matrícula). Escolha um nome da lista; nome fora da lista vai no campo Observação.';
  };
  var css = document.createElement('style');
  css.textContent = 'td[data-field="Val1"][data-ew-motivo]::after{content:attr(data-ew-motivo);display:block;margin-top:3px;font-size:11px;font-weight:600;line-height:1.25;color:#ff8a80;white-space:normal}';
  document.head.appendChild(css);
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function nomeCel(v) { return norm(String(v || '').split('=')[0].replace(/^\s*\d+\s*[·-]\s*/, '').split(/\s[—–-]\s|\s\(/)[0]); }
  function aviso(msg) {
    var d = document.createElement('div'); d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100000;background:#7a1f1f;color:#fff;padding:10px 16px;border-radius:8px;font:600 13px sans-serif;max-width:640px;box-shadow:0 6px 18px rgba(0,0,0,.45)';
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 9000);
  }
  function carregarStatus() {
    if (pedido || (ST && Date.now() - stAt < 600000) || !window.EWAuth || !EWAuth.post) return pedido || Promise.resolve(ST);
    pedido = EWAuth.post({ action: 'indicarEquipes', modo: 'statusListar' }).then(function (j) {
      if (j && j.ok && Array.isArray(j.tecnicos)) { var m = {}; j.tecnicos.forEach(function (r) { m[String(r[0])] = { nome: String(r[1] || ''), status: String(r[4] || '') }; }); ST = m; stAt = Date.now(); }
      return ST;
    }).catch(function () { return ST; }).then(function (x) { pedido = null; return x; });
    return pedido;
  }
  function matDe(v) {
    var m = String(v || '').match(/^\s*(\d+)\s*[·-]/); if (m) return m[1];
    try { var k = nomeCel(v); if (typeof NOMES_OFICIAIS !== 'undefined' && NOMES_OFICIAIS && NOMES_OFICIAIS[k]) return String(NOMES_OFICIAIS[k]); } catch (e) { }
    return '';
  }
  function linhaDados(row) { try { return (DATA.equipe || []).filter(function (x) { return Number(x._row) === Number(row); })[0] || null; } catch (e) { return null; } }
  function blocoDe(e) { try { var p = (DATA.parques || []).filter(function (x) { return x.ParkID === e.ParkID; })[0]; return p ? p.Bloco : ''; } catch (e2) { return ''; } }
  function curto(nome) { return String(nome || '').trim().split(/\s+/).slice(0, 2).join(' '); }
  function decorar() {
    Array.prototype.forEach.call(document.querySelectorAll('tr[data-row] td[data-field="Val1"]'), function (td) {
      var row = td.closest('tr[data-row]').getAttribute('data-row'), e = linhaDados(row), txt = '';
      if (MOT[row]) txt = MOT[row];
      else if (e && !String(e.Val1 || '').trim()) {
        var m = String(e.Val3 || '').match(/⚠\s*([^|]*?saiu:[^|—]*)/);
        if (m) txt = 'Vaga aberta: ' + m[1].trim() + '. Coloque outro técnico.';
      }
      if (txt) { if (td.getAttribute('data-ew-motivo') !== txt) td.setAttribute('data-ew-motivo', txt); }
      else if (td.hasAttribute('data-ew-motivo')) td.removeAttribute('data-ew-motivo');
    });
  }
  function instalar() {
    if (typeof window.apiPost !== 'function') return false;
    var orig = window.apiPost;
    window.apiPost = function (payload) {
      var pr = orig.apply(this, arguments), P = payload || {};
      if (!(P.action === 'updateCell' && P.sheet === 'RD_Equipe' && P.field === 'Val1')) return pr;
      var valor = String(P.value == null ? '' : P.value).trim();
      return Promise.resolve(pr).then(function (resp) {
        try {
          var row = String(P.row);
          delete MOT[row];
          if (!valor || valor === '—' || valor === '-') { decorar(); return resp; }
          var mat = matDe(valor), nm = curto(nomeCel(valor));
          Promise.resolve(carregarStatus()).then(function (st) {
            var s = st && mat && st[mat] ? st[mat].status : '';
            if (resp && resp.ok === false) {
              MOT[row] = 'Não gravado: ' + (mat ? mat + ' ' : '') + nm + (s ? ' está ' + s + ' na VAGAS' : ' não está na VAGAS') + '. Titular só pode ser técnico da VAGAS; Desqualificado e Administrativo não entram.';
              aviso(MOT[row]);
            } else {
              var e = linhaDados(row), b = e ? blocoDe(e) : '';
              if ((b === 'b2' || b === 'b3') && /^indispon/i.test(s)) {
                MOT[row] = (mat ? mat + ' ' : '') + nm + ' está Indisponível na VAGAS: titular do Bloco 2/3 é retirado automaticamente. Coloque outro técnico.';
                aviso(MOT[row]);
              }
            }
            decorar();
          });
        } catch (e9) { }
        return resp;
      });
    };
    try { apiPost = window.apiPost; } catch (e) { }
    return true;
  }
  if (!instalar()) { var t = 0, iv = setInterval(function () { if (instalar() || ++t > 120) clearInterval(iv); }, 500); }
  setTimeout(carregarStatus, 4000);
  var ag = 0;
  new MutationObserver(function () { if (ag) return; ag = setTimeout(function () { ag = 0; try { decorar(); } catch (e) { } }, 300); }).observe(document.body, { childList: true, subtree: true });
  setInterval(function () { try { decorar(); } catch (e) { } }, 5000);
})();

/* 02/12/2026 (Robson): BACKUP PODE ESTAR ATIVO EM OUTRO PROJETO. Quem e titular em algum projeto pode ser backup de qualquer
 * outro: o backup nao fica mais oculto nem sai da lista de escolha; o chip mostra "ativo em <projeto>" so como informacao. */
(function () {
  if (window.__ewBackupAtivo) return; window.__ewBackupAtivo = 1;
  var css = document.createElement('style');
  css.textContent = '.ap-name[data-ew-onde]::after{content:"ativo em " attr(data-ew-onde);display:inline-block;margin-left:6px;font-size:11px;font-weight:600;color:#F28C28;white-space:nowrap}';
  document.head.appendChild(css);
  function decorar() {
    var onde = window.__ewBackupOnde; if (typeof onde !== 'function') return;
    Array.prototype.forEach.call(document.querySelectorAll('.panel[data-parkid] .ap-name'), function (chip) {
      var t = chip.querySelector('.ap-text'), pid = chip.closest('.panel[data-parkid]').getAttribute('data-parkid');
      var n = t ? t.textContent.trim() : '', o = null;
      if (n && document.activeElement !== t) { try { o = onde(n, pid); } catch (e) { o = null; } }
      if (o) { if (chip.getAttribute('data-ew-onde') !== o) chip.setAttribute('data-ew-onde', o); }
      else if (chip.hasAttribute('data-ew-onde')) chip.removeAttribute('data-ew-onde');
    });
  }
  function instalar() {
    if (typeof window.backupAlocadoEm !== 'function' || typeof renderBlock !== 'function' || typeof DATA === 'undefined' || !DATA || !DATA.parques) return false;
    if (!window.__ewBackupOnde) window.__ewBackupOnde = window.backupAlocadoEm;
    window.backupAlocadoEm = function () { return null; };
    try { ['b1', 'b2', 'b3'].forEach(function (b) { renderBlock(b); }); } catch (e) { }
    return true;
  }
  if (!instalar()) { var t = 0, iv = setInterval(function () { if (instalar() || ++t > 120) clearInterval(iv); }, 500); }
  var ag = 0;
  new MutationObserver(function () { if (ag) return; ag = setTimeout(function () { ag = 0; try { decorar(); } catch (e) { } }, 300); }).observe(document.body, { childList: true, subtree: true });
  setInterval(function () { try { decorar(); } catch (e) { } }, 5000);
})();

/* 02/12/2026 (Robson): REGRA DE INICIO nos quadros "Ultimo RDO" e "Seguranca / EHS".
 * Antes da DataIntegracaoCliente do projeto (inicio do servico) os dias do Report EHS ficam cinza (–), nao vermelho,
 * e o "Ultimo RDO" mostra "Aguardando inicio" em vez de "Nao Enviado". Dia ja enviado (verde) nao e alterado.
 * Sem data de integracao no card: nada muda. Do dia da integracao em diante vale o comportamento normal. */
(function () {
  if (window.__ewRegraInicio) return; window.__ewRegraInicio = 1;
  function dt(s) { var m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (!m) return null; var y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1]); }
  function parque(pn) { try { return (DATA.parques || []).filter(function (x) { return x.ParkID === pn.dataset.parkid; })[0]; } catch (e) { return null; } }
  function fmt(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function aplicar() {
    var h = new Date(), hoje = new Date(h.getFullYear(), h.getMonth(), h.getDate());
    Array.prototype.forEach.call(document.querySelectorAll('.panel[data-parkid]'), function (pn) {
      var p = parque(pn); if (!p) return;
      var ini = dt(p.DataIntegracaoCliente), pre = !!ini && hoje < ini;
      Array.prototype.forEach.call(pn.querySelectorAll('.ehsr-dia'), function (ch) {
        if (!ini || ch.classList.contains('ok') || ch.classList.contains('neutro')) return;
        var b = ch.querySelector('b'); if (!b) return;
        var m = b.textContent.match(/(\d{1,2})\/(\d{1,2})/); if (!m) return;
        var d = new Date(hoje.getFullYear(), +m[2] - 1, +m[1]); if (d - hoje > 2 * 864e5) d = new Date(hoje.getFullYear() - 1, +m[2] - 1, +m[1]);
        if (d < ini) { ch.className = 'ehsr-dia neutro'; ch.title = 'Antes do início do projeto (integração ' + fmt(ini) + ')'; ch.innerHTML = '<b>' + b.textContent + '</b>–'; }
      });
      var box = pn.querySelector('.rdo-resumo-box'); if (!box) return;
      var ns = box.querySelector('.ab-not-sent');
      if (pre && ns) {
        box.classList.remove('ab-alert'); ns.textContent = 'Aguardando início · integração ' + fmt(ini);
        ns.style.color = 'var(--muted,#9fb0c0)'; ns.style.fontSize = '13px'; box.dataset.ewPre = '1';
      } else if (box.dataset.ewPre === '1' && !pre) {
        if (ns && /^Aguardando in/.test(ns.textContent)) { ns.textContent = 'Não Enviado'; ns.style.color = ''; ns.style.fontSize = ''; box.classList.add('ab-alert'); }
        delete box.dataset.ewPre;
      }
    });
  }
  var ag = 0;
  new MutationObserver(function () { if (ag) return; ag = requestAnimationFrame(function () { ag = 0; try { aplicar(); } catch (e) { } }); }).observe(document.body, { childList: true, subtree: true });
  setInterval(function () { try { aplicar(); } catch (e) { } }, 3000);
})();
/* 04/12/2026 (Robson): CERTIFICAÇÕES COM VALIDADE, da planilha da Segurança, em TODOS os blocos da Reunião Diária.
   Caminho do dado: "CONTROLE DE VENC. TREINAMENTOS EXTREME rev.xlsx" (Segurança) -> robô cert_seguranca.py (GitHub Actions)
   -> aba EQ_CertSeguranca do portal de status -> modo 'certValidades' (POST logado). Nada de técnico fica embutido aqui.
   Coluna "Certificação" = nível (N1/N2/N3/REPARADOR, tirado do texto gravado na célula) + um selo por curso, pela matrícula do titular:
     válido "BST 03/27" | vence em até 15 dias "ART VENCE 15/12" (amarelo) | vencido ou vence hoje "ART VENCIDO 01/10" (vermelho)
     | BST/ART/ASO sem data na Segurança "ASO sem registro" (tracejado).
   A faixa de alerta acima da tabela passa a usar essas datas. As linhas antigas da faixa que vinham de data DIGITADA para esses
   mesmos cursos (GWO/BST/ART/ASO/LOTO/cordas) ficam escondidas, porque a data digitada pode estar velha; as outras (NR etc.) ficam.
   Só exibição: clicar na célula continua abrindo o texto gravado. Se o servidor não responder o modo novo, tudo fica como antes. */
(function () {
  'use strict';
  var CURSOS = [['bst', 'BST'], ['art', 'ART'], ['cordas', 'CORDAS'], ['aso', 'ASO'], ['loto', 'LOTO']];
  var OBRIG = { bst: 1, art: 1, aso: 1 };
  var DIAS_ALERTA = 15, RECARGA = 600000;
  var VAL = null, EM = '', pedido = null, at = 0;
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function dataLocal(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function ddmm(d) { return p2(d.getDate()) + '/' + p2(d.getMonth() + 1); }
  function ddmmaaaa(d) { return ddmm(d) + '/' + d.getFullYear(); }

  function carregar() {
    if (pedido || !window.EWAuth || !EWAuth.post) return;
    pedido = EWAuth.post({ action: 'indicarEquipes', modo: 'certValidades' }).then(function (j) {
      at = Date.now();
      if (j && j.ok && j.certs) { VAL = j.certs; EM = String(j.atualizado_em || ''); } else if (VAL === null) VAL = false;
    }).catch(function () { at = Date.now(); if (VAL === null) VAL = false; }).then(function () { pedido = null; roda(); });
  }

  function situacao(mat) {
    var v = VAL && VAL[mat]; if (!v) return null;
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    return CURSOS.map(function (c) {
      var d = dataLocal(v[c[0]]);
      if (!d) return OBRIG[c[0]] ? { rot: c[1], st: 'sem' } : null;
      var dias = Math.round((d - hoje) / 864e5);
      return { rot: c[1], d: d, dias: dias, st: dias <= 0 ? 'venc' : dias <= DIAS_ALERTA ? 'prox' : 'ok' };
    }).filter(Boolean);
  }
  function textoNome(tr) {
    var n = tr.querySelector('td[data-field="Val1"]'); if (!n) return '';
    return String(n.dataset.raw != null && n.dataset.raw !== '' ? n.dataset.raw : n.textContent).split('=')[0];
  }
  function matDaLinha(tr) {
    var txt = textoNome(tr), mm = /^\s*(\d+)\s*[·-]/.exec(txt); if (mm) return mm[1];
    var k = norm(txt.split(/\s[—–-]\s|\s\(/)[0]); if (!k) return '';
    try { if (typeof NOMES_OFICIAIS !== 'undefined' && NOMES_OFICIAIS[k]) return String(NOMES_OFICIAIS[k]); } catch (e) { }
    return '';
  }
  function nomeCurto(tr) {
    var p = norm(textoNome(tr).replace(/^\s*\d+\s*[·-]\s*/, '').split(/\s[—–-]\s|\s\(/)[0]).split(' ');
    var sob = p.slice(1).filter(function (w) { return !/^(DA|DE|DO|DAS|DOS|E)$/.test(w); })[0];
    return p[0] + (sob ? ' ' + sob : '');
  }
  function selo(x) {
    if (x.st === 'sem') return '<span class="badge-cert cv-sem" title="Sem data de ' + x.rot + ' na planilha da Segurança">' + x.rot + ' sem registro</span>';
    var t = x.st === 'ok' ? x.rot + ' ' + p2(x.d.getMonth() + 1) + '/' + String(x.d.getFullYear()).slice(-2)
      : x.st === 'prox' ? x.rot + ' VENCE ' + ddmm(x.d)
      : (x.dias === 0 ? x.rot + ' VENCE HOJE' : x.rot + ' VENCIDO ' + ddmm(x.d));
    var tt = (x.dias < 0 ? x.rot + ' venceu em ' : x.rot + ' válido até ') + ddmmaaaa(x.d);
    return '<span class="badge-cert cv-' + x.st + '" title="' + esc(tt) + '">' + esc(t) + '</span>';
  }
  function desenhar(td, sit) {
    var nv = (String(td.dataset.raw || '').toUpperCase().match(/\b(N[123]|REPARADOR)\b/) || [])[1];
    var h = '<span class="tech-cert-badges cv-box" title="Validades da planilha da Segurança' + (EM ? ' (atualizado em ' + esc(EM) + ')' : '') +
      '. Clique para ver o texto gravado.">' + (nv ? '<span class="badge-cert">' + nv + '</span>' : '') + sit.map(selo).join('') + '</span>';
    if (td.dataset.valHtml === h && td.querySelector('.cv-box')) return;
    td.dataset.valHtml = h; td.innerHTML = h;
  }
  function limpar(td) {
    if (!td.dataset.valHtml) return;
    delete td.dataset.valHtml;
    if (td.querySelector('.cv-box')) td.innerHTML = typeof certChipsHtml === 'function' ? certChipsHtml(td.dataset.raw || '') : esc(td.dataset.raw || '');
  }
  function alertas(tbl, itens) {
    var pai = tbl.parentNode, box = null, s = tbl.previousElementSibling;
    while (s && s.classList.contains('cert-alertas')) {
      if (s.classList.contains('cv-alertas')) box = s;
      else Array.prototype.forEach.call(s.children, function (a) { if (/\b(GWO|BST|ART|ASO|LOTO|CORDAS)\b/i.test(a.textContent)) a.style.display = 'none'; });
      s = s.previousElementSibling;
    }
    itens.sort(function (a, b) { return a.x.dias - b.x.dias; });
    var h = itens.map(function (i) {
      var q = i.x.dias < 0 ? 'VENCIDO há ' + (-i.x.dias) + (i.x.dias === -1 ? ' dia' : ' dias') : i.x.dias === 0 ? 'vence HOJE' : i.x.dias === 1 ? 'vence AMANHÃ' : 'vence em ' + i.x.dias + ' dias';
      return '<div class="cert-alerta ' + i.x.st + '">⚠ ' + esc(i.nome) + ' — ' + i.x.rot + ' ' + q + ' (' + ddmmaaaa(i.x.d) + ')</div>';
    }).join('');
    if (!h) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'cert-alertas cv-alertas'; box.title = 'Datas da planilha da Segurança'; pai.insertBefore(box, tbl); }
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
  }
  function aplicar() {
    var tds = document.querySelectorAll('#b1 td.cert-td, #b2 td.cert-td, #b3 td.cert-td');
    if (!tds.length) return;
    if (VAL === null || Date.now() - at > RECARGA) carregar();
    if (!VAL) return;
    var tabelas = [], itensDe = [];
    Array.prototype.forEach.call(tds, function (td) {
      var tr = td.closest('tr[data-row]'), tbl = td.closest('table'); if (!tr || !tbl) return;
      var i = tabelas.indexOf(tbl); if (i < 0) { tabelas.push(tbl); itensDe.push([]); i = tabelas.length - 1; }
      var mat = matDaLinha(tr), sit = mat ? situacao(mat) : null;
      if (!td.isContentEditable) { if (sit) desenhar(td, sit); else limpar(td); }
      if (sit) sit.forEach(function (x) { if (x.st === 'venc' || x.st === 'prox') itensDe[i].push({ nome: nomeCurto(tr), x: x }); });
    });
    tabelas.forEach(function (t, i) { alertas(t, itensDe[i]); });
  }
  var ag = 0;
  function roda() { if (ag) return; ag = requestAnimationFrame(function () { ag = 0; try { aplicar(); } catch (e) { } }); }
  var css = document.createElement('style');
  css.textContent = '.badge-cert.cv-prox{background:#ffb300;border-color:#ffb300;color:#1a1200}' +
    '.badge-cert.cv-venc{background:#e53935;border-color:#e53935;color:#fff}' +
    '.badge-cert.cv-sem{border-style:dashed;border-color:var(--na);color:var(--muted);font-weight:600}';
  document.head.appendChild(css);
  new MutationObserver(roda).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('focusout', function (e) { if (e.target && e.target.matches && e.target.matches('td[data-field="Val1"],td.cert-td')) setTimeout(roda, 250); });
  roda();
})();
