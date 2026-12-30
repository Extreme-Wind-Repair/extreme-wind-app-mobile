/* RDO-SUBSTITUIR v1 (07/12/2026, Robson): botao "Substituir tecnico" ao lado de "+ Novo projeto".
   Fluxo: projeto (Bloco 2/3) -> tecnico a sair -> motivo -> sugestoes de 1 tecnico (mesmas regras do Novo projeto) -> aplica no card.
   Aplica pelo rdo-cronograma.js (RDCron.substituir): retira o tecnico (historico/motivo) e indica o novo (cronograma novo).
   Sugestoes: indicarEquipes do servidor de login (mesmas regras de equipe); aqui sai 1 nome por vez (membros das equipes sugeridas, sem repetir e sem quem ja esta no card).
   Arquivo proprio (nao espelhado do Dropbox). Para desligar: remova o <script src="rdo-substituir.js"> da pagina. */
(function () {
  'use strict';
  if (window.RDSubstituir) return;
  var G = function (n) { try { return (0, eval)(n); } catch (e) { return undefined; } };
  var PERFIS_OK = ['ADMIN', 'EDITOR', 'SERVICO'];
  var MOTIVOS = ['Convocado para outro Projeto Extreme', 'Desligamento', 'Indisponibilidade do técnico'];
  var CLIENTES = [['ge', 'GE'], ['siemens', 'Siemens'], ['nordex', 'Nordex']];
  var ATIVIDADES = [['inspecao_cordas', 'Inspeção (cordas)', 'c'], ['mcu', 'MCU (cordas)', 'c'], ['reparo_cordas', 'Reparo (cordas)', 'c'],
    ['troca_tip', 'Troca de TIP (cordas)', 'c'], ['tower_light', 'Tower light (cordas)', 'c'], ['hibrida', 'Híbrida (cordas + solo/interna)', 'c'],
    ['reparo_solo', 'Reparo solo', 's'], ['inspecao_solo', 'Inspeção solo', 's'], ['inspecao_interna', 'Inspeção interna', 's']];
  var UFS = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function permitido() {
    try { var i = (typeof EWAuth === 'object' && EWAuth && EWAuth.info) ? EWAuth.info() : null; return !!(i && PERFIS_OK.indexOf(String(i.perfil)) >= 0); } catch (e) { return false; }
  }
  function curto(n) { var p = String(n || '').split(/\s[—–-]\s|\s\(/)[0].trim().split(/\s+/); return p.length > 2 ? p[0] + ' ' + p[p.length - 1] : p.join(' '); }
  function nota1(n) { return (typeof n === 'number' && isFinite(n)) ? n.toFixed(1).replace('.', ',') : ''; }

  var CSS = [
    '#rdsOv{position:fixed;inset:0;background:rgba(3,69,111,.55);z-index:99999;display:none;align-items:center;justify-content:center;padding:16px}',
    '#rdsOv .rds-bx{background:var(--rdw,#fff);color:var(--text,#1E2B38);border:1px solid var(--line,#9CC7E8);border-radius:12px;width:min(560px,100%);max-height:88vh;overflow:auto;padding:18px 20px;font:400 13px "Open Sans",sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.35)}',
    '#rdsOv h3{font:800 16px Montserrat,sans-serif;color:var(--noite,#03456F);margin:0 0 4px}',
    '#rdsOv h3::after{content:"";display:block;width:36px;height:3px;background:var(--ceu,#3477C3);margin-top:4px;border-radius:2px}',
    '#rdsOv p{margin:10px 0 8px;color:var(--cinza,#5E6B7A)}',
    '#rdsOv label{display:block;font:700 10px Montserrat,sans-serif;text-transform:uppercase;color:var(--cinza,#5E6B7A);margin:8px 0 3px}',
    '#rdsOv select{width:100%;font:600 13px "Open Sans",sans-serif;padding:6px 8px;border:1px solid var(--line,#9CC7E8);border-radius:6px;background:var(--panel,#fff);color:var(--text,#1E2B38)}',
    '#rdsOv .rds-g{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}',
    '#rdsOv .op,#rdsOv .rds-btn{display:block;width:100%;text-align:left;margin:6px 0 0;padding:8px 10px;border:1px solid var(--line,#9CC7E8);border-radius:8px;background:var(--panel,#fff);color:var(--text,#1E2B38);font:600 13px "Open Sans",sans-serif;cursor:pointer}',
    '#rdsOv .op:hover:not([disabled]){background:var(--gelo,#E1EEF6)}',
    '#rdsOv .op[disabled]{opacity:.5;cursor:not-allowed}',
    '#rdsOv .op small{display:block;font-weight:400;color:var(--cinza,#5E6B7A);margin-top:2px}',
    '#rdsOv .okb{background:#016596;border-color:#016596;color:#fff;text-align:center}',
    '#rdsOv .cn{background:transparent;text-align:center;color:var(--cinza,#5E6B7A)}',
    '#rdsOv .rds-msg{margin-top:10px;padding:8px 10px;border-radius:8px;background:var(--gelo,#E1EEF6);color:var(--noite,#03456F)}',
    '#rdsOv .rds-err{background:#fdecea;color:#8a1c12}',
    '.rdtt{margin:0 0 10px;padding:12px 14px;border:1px solid var(--line,#9CC7E8);border-radius:10px;background:var(--panel,#fff);color:var(--text,#1E2B38);font:400 13px "Open Sans",sans-serif}',
'.rdtt h4{margin:0 0 4px;font:800 14px Montserrat,sans-serif;text-transform:uppercase}',
'.rdtt .rdtt-n{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}',
'.rdtt .rdtt-n span{background:#016596;color:#fff;border-radius:8px;padding:4px 10px;font:700 12px Montserrat,sans-serif}',
'.rdtt .rdtt-c{margin:8px 0 4px;font:800 11px Montserrat,sans-serif;text-transform:uppercase;color:var(--ceu,#3477C3)}',
'.rdtt .rdtt-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px}',
'.rdtt label{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--line,#9CC7E8);border-radius:8px;cursor:pointer;font:600 12px "Open Sans",sans-serif}',
'.rdtt label.ok{background:#016596;border-color:#016596;color:#fff}',
'.rdtt label small{font-weight:400;opacity:.85;margin-left:auto}',
'/* 08/12/2026 (Robson): campo OBS. removido dos cards dos Blocos 2 e 3 (dados ja salvos ficam na planilha) */',
'.rdc .obs{display:none!important}',
'/* 08/12/2026 (Robson): backup que ja esta ativo em outro projeto: caixa inteira em laranja */',
'.ap-name[data-ew-onde]{background:rgba(242,140,40,.22)!important;border-color:#F28C28!important}',
'.ap-name[data-ew-onde] .ap-text,.ap-name[data-ew-onde] .ap-handle,.ap-name[data-ew-onde] .ap-del{color:#F28C28!important}',
'/* 08/12/2026: card do tecnico em todos os projetos - esconde o layout antigo e organiza os blocos */',
'.panel.rdtt-on>.panel-head,.panel.rdtt-on>table,.panel.rdtt-on>.aprovados-box,.panel.rdtt-on .btn-advance-block{display:none!important}',
'.rdtt-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}',
'.rdtt-st{display:flex;gap:8px}',
'.rdtt-box{background:#016596;color:#fff;border-radius:10px;padding:8px 14px;min-width:130px;text-align:center}',
'.rdtt-box small{display:block;font:700 10px Montserrat,sans-serif;text-transform:uppercase;opacity:.9}',
'.rdtt-box b{display:block;font:800 22px Montserrat,sans-serif}',
'.rdtt-bar{height:8px;border-radius:4px;background:var(--gelo,#E1EEF6);margin:10px 0 4px;overflow:hidden}',
'.rdtt-bar i{display:block;height:100%;background:#22B24C}',
'.rdtt-sub{color:#E1EEF6;font:600 14px "Open Sans",sans-serif;margin-top:2px}',
'.rdtt-i{display:flex;align-items:center;gap:6px;border:1px solid var(--line,#9CC7E8);border-radius:8px;padding:4px 8px}',
'.rdtt-i.ok{background:rgba(34,178,76,.18);border-color:#22B24C}',
'.rdtt-p{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}',
'.rdtt-p b{font:700 13px "Open Sans",sans-serif}',
'.rdtt-p span{font:400 12.5px "Open Sans",sans-serif;opacity:.92}',
'.rdtt-b{background:#016596;color:#fff;border:0;border-radius:6px;padding:6px 12px;font:700 12px Montserrat,sans-serif;cursor:pointer}',
'.rdtt-u{background:transparent;border:1px solid var(--line,#9CC7E8);color:inherit;border-radius:6px;padding:4px 8px;cursor:pointer}',
'.rdtt .rdtt-i label{flex:1;border:0;padding:2px 0;background:transparent;color:inherit}',
'.rdtt-dt{font:600 12px "Open Sans",sans-serif;padding:2px 4px;border:1px solid var(--line,#9CC7E8);border-radius:6px;background:var(--panel,#fff);color:var(--text,#1E2B38)}',
'.rdtt-cls{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-top:10px}',
'.rdtt-cl{border:1px solid var(--line,#9CC7E8);border-radius:10px;padding:10px;background:rgba(255,255,255,.03)}',
'.rdtt-cl .rdtt-c{margin:0 0 8px;font-size:14px;color:#9CC7E8}',
'.rdtt-cl .rdtt-g{grid-template-columns:1fr}',
'#b3Toolbar{position:relative}',
    '#rdsBtn{position:absolute;right:0;top:0;display:inline-flex;align-items:center;gap:6px;background:var(--brand,#016596);color:#fff;font-weight:600;font-size:14px;padding:9px 16px;border-radius:8px;border:none;cursor:pointer}'
  ].join('\n');
  function css() { if (document.getElementById('rdsCss')) return; var s = document.createElement('style'); s.id = 'rdsCss'; s.textContent = CSS; document.head.appendChild(s); }

  var ov, bx, ST = {};
  function overlay() {
    if (ov) return ov;
    ov = document.createElement('div'); ov.id = 'rdsOv'; bx = document.createElement('div'); bx.className = 'rds-bx'; ov.appendChild(bx); document.body.appendChild(ov);
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) fechar(); });
    return ov;
  }
  function fechar() { if (ov) ov.style.display = 'none'; }
  function abrir(html) { overlay(); css(); bx.innerHTML = html; ov.style.display = 'flex'; }

  function parquesAtivos(todos, clis) {
    var D = G('DATA'); var L = (D && D.parques) || [];
    return L.filter(function (p) { return p && !p.Placeholder && (todos ? p.Bloco === 'b1' && (!clis || clis.indexOf(String(p.Fabricante || '').toLowerCase()) >= 0) : p.Bloco === 'b1'); });
  }
  function nomeParque(p) { return String(p.NomeParque || p.ParkID || '').trim(); }

  /* passo 1: projeto */
  function passo1() {
    var L = parquesAtivos(ST && ST.todos, ST && ST.clis);
    if (!L.length) { abrir('<h3>Substituir técnico</h3><p>Nenhum projeto nos Blocos 2 ou 3.</p><button class="rds-btn cn">Fechar</button>'); bx.querySelector('.cn').onclick = fechar; return; }
    abrir('<h3>Substituir técnico</h3><p>Em qual projeto?</p><button class="op" data-todos="1"><b>' + (ST.todos ? 'Só os parques ativos (Bloco 1)' : 'TODOS OS PROJETOS') + '</b><small>' + (ST.todos ? 'Voltar para a lista do Bloco 1' : 'Escolher por cliente: Siemens, GE ou Nordex') + '</small></button>' + L.map(function (p, i) { return '<button class="op" data-i="' + i + '"><b>' + esc(nomeParque(p)) + '</b><small>Bloco ' + String(p.Bloco).replace('b', '') + '</small></button>'; }).join('') + '<button class="rds-btn cn">Cancelar</button>');
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) return fechar();
      var o = e.target.closest('.op'); if (!o) return;
      if (o.dataset.todos) { if (ST.todos) { ST = {}; return passo1(); } return passoClientes(); }
      ST = { p: L[+o.dataset.i], todos: ST.todos, clis: ST.clis }; passo2();
    };
  }

  function passoClientes() {
    var NOMES = [['siemens', 'SIEMENS'], ['ge', 'GE'], ['nordex', 'NORDEX']];
    abrir('<h3>Todos os projetos</h3><p>De qual cliente? Marque um ou mais.</p>' +
      NOMES.map(function (n) { return '<label style="display:flex;align-items:center;gap:8px;margin:6px 0;font:600 13px \'Open Sans\',sans-serif;text-transform:none;color:#1E2B38"><input type="checkbox" data-c="' + n[0] + '"> ' + n[1] + '</label>'; }).join('') +
      '<button class="rds-btn" id="rdsTres">Marcar os 3</button><button class="rds-btn okb" id="rdsCliOk">Continuar</button><button class="rds-btn cn">Voltar</button>');
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) { ST = {}; return passo1(); }
      if (e.target.id === 'rdsTres') { Array.prototype.forEach.call(bx.querySelectorAll('input[data-c]'), function (i) { i.checked = true; }); return; }
      if (e.target.id !== 'rdsCliOk') return;
      var cs = []; Array.prototype.forEach.call(bx.querySelectorAll('input[data-c]'), function (i) { if (i.checked) cs.push(i.dataset.c); });
      if (!cs.length) return;
      ST = { todos: true, clis: cs }; passoTodos3();
    };
  }
  function estadoPark(p) {
    if (p.Bloco !== 'b1') return window.RDCron && window.RDCron.estado ? window.RDCron.estado(p.ParkID) : null;
    var D = G('DATA'), rows = ((D && D.equipe) || []).filter(function (e) { return e.ParkID === p.ParkID; }).sort(function (a, b) { return a.Ordem - b.Ordem; });
    return { tit: rows.map(function (r) { return String(r.Val1 || '').trim() || null; }), bkp: [], b1: true };
  }
  /* Bloco 1 (parque ativo): troca direto na equipe do card; o Portal acompanha pela sincronia de 10 min */
  function aplicarB1Direto(p, ti, nome) {
    var D = G('DATA'), rows = ((D && D.equipe) || []).filter(function (e) { return e.ParkID === p.ParkID; }).sort(function (a, b) { return a.Ordem - b.Ordem; }), r = rows[ti];
    if (!r) return Promise.reject(new Error('linha da equipe não encontrada'));
    return Promise.resolve(G('apiPost')({ action: 'updateCell', sheet: 'RD_Equipe', row: r._row, field: 'Val1', value: nome })).then(function (resp) {
      if (resp && resp.ok === false) throw new Error(resp.error || 'o servidor recusou a troca');
      r.Val1 = nome;
      try { var rb = G('renderBlock'); if (typeof rb === 'function') rb('b1'); } catch (e) { }
      return true;
    });
  }

  /* passo 2: quem sai */
  function passo2() {
    var E = estadoPark(ST.p);
    if (!E) { abrir('<h3>Substituir técnico</h3><div class="rds-msg rds-err">Não consegui abrir o cronograma deste projeto. Abra o card (para ele carregar) e tente de novo.</div><button class="rds-btn cn">Fechar</button>'); bx.onclick = fechar; return; }
    ST.E = E;
    var itens = [];
    E.tit.forEach(function (n, i) { if (n) itens.push({ g: 't', i: i, t: 'Titular ' + (i + 1), n: n }); });
    E.bkp.forEach(function (n, i) { if (n) itens.push({ g: 'b', i: i, t: 'Backup ' + (i + 1), n: n }); });
    if (!itens.length) { abrir('<h3>' + esc(nomeParque(ST.p)) + '</h3><div class="rds-msg">Este projeto não tem técnicos para substituir.</div><button class="rds-btn cn">Fechar</button>'); bx.onclick = fechar; return; }
    abrir('<h3>' + esc(nomeParque(ST.p)) + '</h3><p>Quem sai?</p>' + itens.map(function (x, k) { return '<button class="op" data-k="' + k + '"><b>' + esc(x.t) + '</b> · ' + esc(curto(x.n)) + '</button>'; }).join('') + '<button class="rds-btn cn">Cancelar</button>');
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) return fechar();
      var o = e.target.closest('.op'); if (!o) return;
      ST.sai = itens[+o.dataset.k]; if (ST.sai.g === 't' && irmasB1(ST.p).length) passoEscolha(); else passo3();
    };
  }

/* troca entre equipes do mesmo projeto (Bloco 1) - 16/12/2026: faz parte do fluxo Substituir tecnico */
  function baseNome(n) { return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s*[-\u2013\u2014]?\s*EQ\.?\s*\d+\s*$/, '').replace(/\s+/g, ' ').trim(); }
  function irmasB1(p) { var D = G('DATA'); if (!p || p.Bloco !== 'b1') return []; var b = baseNome(p.NomeParque); return ((D && D.parques) || []).filter(function (q) { return q && q.Bloco === 'b1' && !q.Placeholder && q.ParkID !== p.ParkID && baseNome(q.NomeParque) === b; }); }
  function linhasEq(id) { var D = G('DATA'); return ((D && D.equipe) || []).filter(function (e) { return e.ParkID === id; }).sort(function (a, b) { return a.Ordem - b.Ordem; }); }
  function setarEq(r, campo, valor) { return Promise.resolve(G('apiPost')({ action: 'updateCell', sheet: 'RD_Equipe', row: r._row, field: campo, value: valor })).then(function (resp) { if (resp && resp.ok === false) throw new Error(resp.error || 'o servidor recusou a troca'); r[campo] = valor; }); }
  function trocarEntre(rA, rB) {
    var a1 = rA.Val1 || '', am = rA.MobData || '', b1 = rB.Val1 || '', bm = rB.MobData || '', feitos = [];
    var passos = [[rA, 'Val1', b1, a1], [rA, 'MobData', bm, am], [rB, 'Val1', a1, b1], [rB, 'MobData', am, bm]];
    return passos.reduce(function (pr, s) { return pr.then(function () { return setarEq(s[0], s[1], s[2]).then(function () { feitos.push(s); }); }); }, Promise.resolve()).catch(function (e) {
      return feitos.reverse().reduce(function (pr, s) { return pr.then(function () { return setarEq(s[0], s[1], s[3]); }); }, Promise.resolve()).then(function () { throw new Error('Nada foi alterado: ' + e.message); }, function () { throw new Error('Falhou no meio e nao consegui desfazer tudo. Confira a equipe no card: ' + e.message); });
    });
  }
  function passoEscolha() {
    var ir = irmasB1(ST.p);
    abrir('<h3>' + esc(nomeParque(ST.p)) + '</h3><p>' + esc(ST.sai.t) + ' · ' + esc(curto(ST.sai.n)) + ' sai. O que fazer?</p><button class="op" data-a="busca"><b>Buscar substituto</b><small>Procurar um técnico livre</small></button>' + ir.map(function (q, i) { return '<button class="op" data-a="troca" data-q="' + i + '"><b>⇄ Trocar com técnico de ' + esc(nomeParque(q)) + '</b><small>Os dois trocam de equipe</small></button>'; }).join('') + '<button class="rds-btn cn">Cancelar</button>');
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) return fechar();
      var o = e.target.closest('.op'); if (!o) return;
      if (o.dataset.a === 'busca') return passo3();
      passoTroca(ir[+o.dataset.q]);
    };
  }
  function passoTroca(q) {
    var rowsQ = linhasEq(q.ParkID), itens = [];
    rowsQ.forEach(function (r, i) { if (String(r.Val1 || '').trim()) itens.push({ r: r, t: 'Titular ' + (i + 1), n: String(r.Val1).trim() }); });
    if (!itens.length) { abrir('<h3>' + esc(nomeParque(q)) + '</h3><div class="rds-msg">Esta equipe não tem técnicos.</div><button class="rds-btn cn">Fechar</button>'); bx.onclick = fechar; return; }
    abrir('<h3>' + esc(nomeParque(q)) + '</h3><p>Quem vem para ' + esc(nomeParque(ST.p)) + ' no lugar de ' + esc(curto(ST.sai.n)) + '?</p>' + itens.map(function (x, k) { return '<button class="op" data-k="' + k + '"><b>' + esc(x.t) + '</b> · ' + esc(curto(x.n)) + '</button>'; }).join('') + '<button class="rds-btn cn">Cancelar</button>');
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) return fechar();
      var o = e.target.closest('.op'); if (!o) return;
      var x = itens[+o.dataset.k], rA = linhasEq(ST.p.ParkID)[ST.sai.i];
      if (!rA) { abrir('<h3>Trocar</h3><div class="rds-msg rds-err">Linha da equipe não encontrada.</div><button class="rds-btn cn">Fechar</button>'); bx.onclick = fechar; return; }
      bx.onclick = null; abrir('<h3>Trocando...</h3><p>' + esc(curto(ST.sai.n)) + ' ⇄ ' + esc(curto(x.n)) + '</p>');
      trocarEntre(rA, x.r).then(function () {
        try { var rb = G('renderBlock'); if (typeof rb === 'function') rb('b1'); } catch (er) { }
        abrir('<h3>Troca feita</h3><div class="rds-msg">' + esc(curto(rA.Val1)) + ' agora está em ' + esc(nomeParque(ST.p)) + ' e ' + esc(curto(x.r.Val1)) + ' em ' + esc(nomeParque(q)) + '.</div><button class="rds-btn cn">Fechar</button>'); bx.onclick = fechar;
      }).catch(function (er) { abrir('<h3>Troca não concluída</h3><div class="rds-msg rds-err">' + esc(er.message) + '</div><button class="rds-btn cn">Fechar</button>'); bx.onclick = fechar; });
    };
  }

    /* passo 3: motivo + parametros da busca */
  function ufDoParque(p) {
    var m = /\/\s*([A-Z]{2})\b/.exec(String(p.Cidade || '').toUpperCase()); if (m && UFS.indexOf(m[1]) >= 0) return m[1];
    var e = String(p.Estado || '').trim().toUpperCase(); return UFS.indexOf(e) >= 0 ? e : '';
  }
  function opts(arr, vazio) { return '<option value="">' + vazio + '</option>' + arr.map(function (x) { return '<option value="' + x[0] + '">' + esc(x[1]) + '</option>'; }).join(''); }
  function inferirF(p) { var cl = String(p.Fabricante || '').toLowerCase().trim(); var cli = CLIENTES.filter(function (c) { return c[0] === cl || c[1].toLowerCase() === cl; })[0]; if (!cli) return null; var t = nz1(p.Tipo || ''), a = ''; if (/\bMCU\b/.test(t)) a = 'mcu'; else if (/\bTIP\b/.test(t)) a = 'troca_tip'; else if (/TOWER/.test(t)) a = 'tower_light'; else if (/HIBRID/.test(t)) a = 'hibrida'; else if (/INSPE/.test(t)) a = /INTERN/.test(t) ? 'inspecao_interna' : (/SOLO/.test(t) ? 'inspecao_solo' : 'inspecao_cordas'); else if (/REPARO/.test(t)) a = /SOLO/.test(t) ? 'reparo_solo' : 'reparo_cordas'; if (!a && !ST.tn) { ST.tn = 1; var p2 = {}; for (var k in p) p2[k] = p[k]; p2.Tipo = nomeParque(p); var r2 = inferirF(p2); ST.tn = 0; return r2; } if (!a) return null; var ext = ehExterior(p), uf = ext ? '' : ufDoParque(p), an = ATIVIDADES.filter(function (x) { return x[0] === a; })[0][1]; ST.atvNome = an; ST.crit = cli[1] + ' · ' + an + ' · ' + (ext ? 'Exterior' : 'Brasil' + (uf ? ' · ' + uf : '')); return { cli: cli[0], atv: a, abr: ext ? 'exterior' : 'brasil', uf: uf, dt: '', qtd: '3' }; } function liberar(k) { var add = 0; while (add < k && ST.all.length) { var m = ST.all.shift(); if (m.indisp) continue; ST.lista.push(m); add++; } return add; } function buscarLiberar(k) { var n = liberar(k); if (n >= k) { if (ST.n > 0) ST.n--; return Promise.resolve(n); } return buscar().then(function () { n += liberar(k - n); if (n >= k) return n; ST.n++; return buscar().then(function () { return n + liberar(k - n); }); }); } function passo3() { if (ST.p.Bloco === 'b1') { var f0 = inferirF(ST.p); if (f0) { ST.mot = ''; ST.f = f0; ST.n = 0; ST.vistos = {}; ST.lista = []; ST.all = []; return passo4(); } }
    var uf = ufDoParque(ST.p), ext = /\(([^)]+)\)/.test(String(ST.p.Cidade || ''));
    abrir('<h3>Substituir ' + esc(curto(ST.sai.n)) + '</h3><p>' + esc(nomeParque(ST.p)) + ' · ' + esc(ST.sai.t) + '</p>' +
      (ST.p.Bloco === 'b1' ? '' : '<label>Motivo da saída</label><select id="rdsMot">' + MOTIVOS.map(function (m, i) { return '<option value="' + i + '">' + esc(m) + '</option>'; }).join('') + '</select>') +
      '<div class="rds-g"><div><label>Cliente (logo)</label><select id="rdsCli">' + opts(CLIENTES, 'Selecione…') + '</select></div>' +
      '<div><label>Atividade</label><select id="rdsAtv">' + opts(ATIVIDADES, 'Selecione…') + '</select></div>' +
      '<div><label>Abrangência</label><select id="rdsAbr"><option value="brasil"' + (ext ? '' : ' selected') + '>Brasil</option><option value="exterior"' + (ext ? ' selected' : '') + '>Exterior</option></select></div>' +
      '<div><label>Local do projeto (UF)</label><select id="rdsUf"><option value="">Não informar</option>' + UFS.map(function (u) { return '<option value="' + u + '"' + (u === uf ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></div></div>' +
      '<div id="rdsErr"></div><button class="rds-btn okb" id="rdsBusca">Buscar substitutos</button><button class="rds-btn cn">Cancelar</button>');
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) return fechar();
      if (e.target.id !== 'rdsBusca') return;
      var v = function (id) { return bx.querySelector('#' + id).value; };
      var cli = v('rdsCli'), atv = v('rdsAtv');
      if (!cli || !atv) { bx.querySelector('#rdsErr').innerHTML = '<div class="rds-msg rds-err">Escolha cliente e atividade.</div>'; return; }
      ST.mot = ST.p.Bloco === 'b1' ? '' : MOTIVOS[+v('rdsMot')];
      ST.f = { cli: cli, atv: atv, abr: v('rdsAbr'), uf: v('rdsAbr') === 'exterior' ? '' : v('rdsUf'), dt: '', qtd: '3' };
      ST.n = 0; ST.vistos = {}; ST.lista = [];
      passo4();
    };
  }

  /* passo 4: sugestoes */
  function nomesDoCard() {
    var E = ST.E, out = {};
    E.tit.concat(E.bkp).forEach(function (n) { if (n) out[String(n).toUpperCase().replace(/\s+/g, ' ').trim()] = 1; });
    return out;
  }
  function buscar() {
    if (typeof EWAuth !== 'object' || !EWAuth || !EWAuth.post) return Promise.reject(new Error('Sem sessão. Entre de novo no portal.'));
    var f = ST.f;
    return EWAuth.post({ action: 'indicarEquipes', cli: f.cli, atv: f.atv, abr: f.abr, qtd: f.qtd, uf: f.uf, dt: f.dt, n: ST.n }).then(function (j) {
      if (j && (j.motivo === 'NEGADO' || j.motivo === 'SESSAO')) throw new Error('Sem permissão ou sessão expirada.');
      if (!j || j.ok !== true || !j.equipes) throw new Error(j && j.error ? j.error : (j && j.motivo ? 'servidor: ' + j.motivo : 'resposta inesperada'));
      var jaNoCard = nomesDoCard(), novos = 0;
      j.equipes.forEach(function (eq) {
        (eq.membros || []).forEach(function (m) {
          var chave = String(m.mat || m.nome), nn = String(m.nome || '').toUpperCase().replace(/\s+/g, ' ').trim();
          if (!m.nome || ST.vistos[chave] || jaNoCard[nn]) return;
          ST.vistos[chave] = 1; (ST.all || ST.lista).push(m); novos++;
        });
      });
      return novos;
    });
  }
  function desenhar(msg) {
    var h = '<h3>Substituir ' + esc(curto(ST.sai.n)) + '</h3><p>' + esc(nomeParque(ST.p)) + ' · quem entra no lugar?</p>' + (ST.crit ? '<p style="margin:0 0 6px;font-size:12px">Critérios: ' + esc(ST.crit) + '</p>' : '');
    /* 09/12/2026 (Robson): campo para digitar o nome (ou matricula) do tecnico antes das sugestoes */
    h += '<label>Digitar o nome ou a matrícula do técnico</label><input id="rdsQ1" type="text" autocomplete="off" placeholder="Nome ou matrícula" value="' + esc(ST.q1 || '') + '" style="width:100%;font:600 13px \'Open Sans\',sans-serif;padding:8px 10px;border:1px solid #9CC7E8;border-radius:6px;box-sizing:border-box;background:#fff;color:#1E2B38"><div id="rdsRes1"></div><p style="margin:12px 0 0">Ou escolha uma sugestão:</p>';
    if (!ST.lista.length) h += '<div class="rds-msg">Nenhum substituto sugerido com esses critérios.</div>';
    h += ST.lista.map(function (m, i) {
      return '<button class="op" data-i="' + i + '"' + (m.indisp ? ' disabled' : '') + '><b>' + esc(m.nome) + '</b>' + (m.nivel ? ' (' + esc(m.nivel) + ')' : '') + (nota1(m.nota) ? ' · Nota ' + nota1(m.nota) : '') +
        '<small>' + (m.indisp ? 'INDISPONÍVEL hoje — RH entrar em contato' : (m.hist ? 'Experiência comprovada na atividade' : 'Sem histórico comprovado na atividade')) + '</small></button>';
    }).join('');
    if (msg) h += '<div class="rds-msg rds-err">' + esc(msg) + '</div>';
    h += '<button class="rds-btn" id="rdsMais">Mais sugestões</button><button class="rds-btn cn">Cancelar</button>';
    bx.innerHTML = h;
    var q = bx.querySelector('#rdsQ1'); if (q && ST.q1) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); mostrarBusca1(); }
  }
  function nz1(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function mostrarBusca1() {
    var inp = bx.querySelector('#rdsQ1'), res = bx.querySelector('#rdsRes1'); if (!inp || !res) return;
    var q = nz1(inp.value), dig = q.replace(/\D/g, ''), tk = q.split(' ').filter(Boolean);
    if (!tk.length) { res.innerHTML = ''; return; }
    if (!ST.tecs) { res.innerHTML = '<div class="rds-msg">Carregando a lista de técnicos…</div>'; return; }
    var jaNoCard = nomesDoCard();
    var L = ST.tecs.filter(function (x) {
      if (jaNoCard[x.n]) return false;
      if (/^\d+$/.test(q)) return x.mat.indexOf(dig) === 0;
      return tk.every(function (t) { return x.n.split(' ').some(function (w) { return w.indexOf(t) === 0; }); });
    }).slice(0, 8);
    ST.res1 = L;
    res.innerHTML = L.map(function (x, i) { return '<button class="op" data-b="' + i + '"><b>' + esc(x.nome) + '</b> · ' + esc(x.mat) + '<small>' + esc((x.nivel ? x.nivel + ' · ' : '') + (x.uf || '—') + ' · ' + (x.sit || '—')) + '</small></button>'; }).join('') || '<div class="rds-msg">Nenhum técnico encontrado (ou já está neste card).</div>';
  }
  function carregarTecs1() {
    if (ST.tecs || ST.tecsPend) return;
    if (typeof EWAuth !== 'object' || !EWAuth || !EWAuth.post) return;
    ST.tecsPend = true;
    EWAuth.post({ action: 'indicarEquipes', modo: 'tecnicos' }).then(function (j) {
      if (!(j && j.ok && j.tecnicos)) throw new Error('Lista de técnicos indisponível');
      ST.tecs = j.tecnicos.map(function (r) { return { mat: String(r[0]), nome: String(r[1] || ''), nivel: r[2] || '', uf: r[3] || '', sit: r[4] || '', n: nz1(r[1]) }; });
      ST.tecsPend = false; mostrarBusca1();
    }).catch(function (e) { ST.tecsPend = false; var r = bx.querySelector('#rdsRes1'); if (r) r.innerHTML = '<div class="rds-msg rds-err">' + esc(e.message) + '</div>'; });
  }
  function passo4() {
    abrir('<h3>Substituir ' + esc(curto(ST.sai.n)) + '</h3><div class="rds-msg">Buscando substitutos…</div>');
    ST.q1 = ''; carregarTecs1();
    (ST.all ? buscarLiberar(5) : buscar()).then(function () { desenhar(); }).catch(function (e) { desenhar('Não consegui buscar (' + e.message + ').'); });
    bx.oninput = function (e) { if (e.target.id === 'rdsQ1') { ST.q1 = e.target.value; carregarTecs1(); mostrarBusca1(); } };
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) return fechar();
      var ob = e.target.closest('.op[data-b]'); if (ob) { var x = ST.res1[+ob.dataset.b]; ST.novo = { nome: x.nome, mat: x.mat }; return passo5(); }
      if (e.target.id === 'rdsMais') { ST.n++; e.target.disabled = true; e.target.textContent = 'Buscando…'; (ST.all ? buscarLiberar(5) : buscar()).then(function (n) { desenhar(n ? '' : 'Não há mais sugestões.'); }).catch(function (er) { desenhar('Não consegui buscar (' + er.message + ').'); }); return; }
      var o = e.target.closest('.op'); if (!o || o.disabled) return;
      ST.novo = ST.lista[+o.dataset.i]; passo5();
    };
  }

  /* passo 5: confirmar e aplicar */
  function passo5() {
    abrir('<h3>Confirmar substituição</h3><p>' + esc(nomeParque(ST.p)) + '</p><div class="rds-msg"><b>' + esc(curto(ST.sai.n)) + '</b> sai' + (ST.mot ? ' (' + esc(ST.mot) + ')' : '') + '<br><b>' + esc(ST.novo.nome) + '</b> entra como ' + esc(ST.sai.t) + '.' + (ST.p.Bloco === 'b1' ? '' : '<br>O novo técnico começa o cronograma do zero.') + '</div><button class="rds-btn okb" id="rdsOk">Confirmar</button><button class="rds-btn cn">Cancelar</button>');
    bx.onclick = function (e) {
      if (e.target.closest('.cn')) return fechar();
      if (e.target.id !== 'rdsOk') return;
      e.target.disabled = true; e.target.textContent = 'Aplicando…';
      (ST.p.Bloco === 'b1' ? aplicarB1(ST.p, ST.sai.i, ST.novo.nome) : window.RDCron.substituir(ST.p.ParkID, ST.sai.g, ST.sai.i, ST.mot, ST.novo.nome)).then(function (ok) {
        bx.innerHTML = ok ? '<h3>Substituição feita</h3><div class="rds-msg"><b>' + esc(ST.novo.nome) + '</b> ' + (ST.p.Bloco === 'b1' ? 'foi indicado no lugar de ' : 'entrou no lugar de ') + esc(curto(ST.sai.n)) + ' em ' + esc(nomeParque(ST.p)) + '.' + (ST.p.Bloco === 'b1' ? ' A troca foi para a tramitação (Bloco 2 ou 3) e só vale quando o card chegar ao Bloco 1.' : ' O histórico guarda o motivo da saída.') + '</div><div id="rdsStatusSai"></div><button class="rds-btn cn">Fechar</button>' :
          '<h3>Não foi possível</h3><div class="rds-msg rds-err">Não consegui aplicar no card. Nada foi alterado.</div><button class="rds-btn cn">Fechar</button>';
        bx.onclick = fechar;
        /* v1.28.0 (29/12/2026): quem sai de um card do Bloco 2/3 continuava "Aguardando convocação" para sempre. Pede o novo status dele (rdo-vagas-titular.js). */
        if (ok && ST.p.Bloco !== 'b1' && window.RDVagasStatus) window.RDVagasStatus.perguntar(bx.querySelector('#rdsStatusSai'), ST.sai.n, ST.mot, nomeParque(ST.p));
      }).catch(function (er) { bx.innerHTML = '<h3>Erro</h3><div class="rds-msg rds-err">' + esc(er && er.message) + '. Confira o card antes de repetir.</div><button class="rds-btn cn">Fechar</button>'; bx.onclick = fechar; });
    };
  }

  /* ===== Tecnico em TODOS OS PROJETOS (08/12/2026, Robson): card individual no Bloco 3, sem etapas; caixinhas por projeto, por cliente, na ordem do Bloco 1 ===== */
function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function ehExterior(p) {
var EP = G('ESTADO_PADRAO') || {}, s = String((p.Estado || EP[p.ParkID] || '') + ' ' + (p.Cidade || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
return /\((MX|MEX|USA|UY|CL|AR|CO)\)|MEXICO|ARGENTINA|URUGUAI|CHILE|COLOMBIA|ESPANHA|ESTADOS UNIDOS/.test(s);
}
function ordemB1(clis, abr) {
var D = G('DATA'), m = {}, vis = []; ((D && D.parques) || []).forEach(function (p) { m[p.ParkID] = p; });
Array.prototype.forEach.call(document.querySelectorAll('.panel[data-parkid]'), function (e) { var p = m[e.dataset.parkid]; if (p && !p.Placeholder && p.Bloco === 'b1' && vis.indexOf(p) < 0 && (!clis || clis.indexOf(String(p.Fabricante || '').toLowerCase()) >= 0)) vis.push(p); });
var res = vis.length ? vis : parquesAtivos(true, clis);
return abr ? res.filter(function (p) { return abr === 'exterior' ? ehExterior(p) : !ehExterior(p); }) : res;
}
function passoTodos3() {
var L = ordemB1(ST.clis);
abrir('<h3>Técnico para todos os projetos</h3><p>Clientes: ' + esc(ST.clis.map(function (c) { return c.toUpperCase(); }).join(', ')) + ' · <span id="rdsCnt">' + ordemB1(ST.clis, 'brasil').length + ' projetos do Bloco 1</span></p>' +
'<div class="rds-g"><div><label>Cliente (logo)</label><select id="rdsCli">' + CLIENTES.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === ST.clis[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></div>' +
'<div><label>Atividade</label><select id="rdsAtv">' + opts(ATIVIDADES.concat([['visita_tecnica', 'Visita Técnica']]), 'Selecione…') + '</select></div>' +
'<div><label>Abrangência</label><select id="rdsAbr"><option value="brasil" selected>Brasil</option><option value="exterior">Exterior</option></select></div>' +
'<div><label>Local (UF)</label><select id="rdsUf"><option value="">Não informar</option>' + UFS.map(function (u) { return '<option value="' + u + '">' + u + '</option>'; }).join('') + '</select></div></div>' +
'<div id="rdsErr"></div><button class="rds-btn okb" id="rdsBusca">Buscar técnicos</button><button class="rds-btn" id="rdsManual">Escolher o técnico pelo nome</button><button class="rds-btn cn">Voltar</button>');
bx.onchange = function (e) { if (e.target.id === 'rdsAbr') { var c = bx.querySelector('#rdsCnt'); if (c) c.textContent = ordemB1(ST.clis, e.target.value).length + ' projetos do Bloco 1'; } };
bx.onclick = function (e) {
if (e.target.closest('.cn')) { ST = {}; return passo1(); }
if (e.target.id !== 'rdsBusca' && e.target.id !== 'rdsManual') return;
var v = function (id) { return bx.querySelector('#' + id).value; };
ST.abr = v('rdsAbr');
var aSel = bx.querySelector('#rdsAtv'); ST.atvNome = aSel.value ? aSel.options[aSel.selectedIndex].text : '';
if (e.target.id === 'rdsManual' || v('rdsAtv') === 'visita_tecnica') return passoManual();
if (!v('rdsAtv')) { bx.querySelector('#rdsErr').innerHTML = '<div class="rds-msg rds-err">Escolha a atividade.</div>'; return; }
ST.f = { cli: v('rdsCli'), atv: v('rdsAtv'), abr: v('rdsAbr'), uf: v('rdsAbr') === 'exterior' ? '' : v('rdsUf'), dt: '', qtd: '3' };
ST.n = 0; ST.vistos = {}; ST.lista = []; ST.E = { tit: [], bkp: [] };
passoTodos4();
};
}
function passoManual() {
var inpCss = 'width:100%;font:600 13px \'Open Sans\',sans-serif;padding:8px 10px;border:1px solid #9CC7E8;border-radius:6px;box-sizing:border-box;background:#fff;color:#1E2B38';
abrir('<h3>Escolher o técnico</h3><p>' + esc(ST.atvNome ? 'Atividade: ' + ST.atvNome + ' · ' : '') + 'Digite o nome ou a matrícula.</p><input id="rdsQ" type="text" autocomplete="off" placeholder="Nome ou matrícula" style="' + inpCss + '"><div id="rdsRes"></div><button class="rds-btn cn">Voltar</button>');
var inp = bx.querySelector('#rdsQ'), res = bx.querySelector('#rdsRes'); inp.focus();
function nz(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
function mostrar() {
if (!ST.tecs) { res.innerHTML = '<div class="rds-msg">Carregando a lista de técnicos…</div>'; return; }
var q = nz(inp.value), dig = q.replace(/\D/g, ''), tk = q.split(' ').filter(Boolean), L = [];
if (tk.length) L = (ST.tecs || []).filter(function (x) { if (/^\d+$/.test(q)) return x.mat.indexOf(dig) === 0; return tk.every(function (t) { return x.n.split(' ').some(function (w) { return w.indexOf(t) === 0; }); }); }).slice(0, 8);
ST.res = L;
res.innerHTML = L.map(function (x, i) { return '<button class="op" data-i="' + i + '"><b>' + esc(x.nome) + '</b> · ' + esc(x.mat) + '<small>' + esc((x.nivel ? x.nivel + ' · ' : '') + (x.uf || '—') + ' · ' + (x.sit || '—')) + '</small></button>'; }).join('') || (tk.length ? '<div class="rds-msg">Nenhum técnico encontrado.</div>' : '');
}
inp.oninput = mostrar;
if (!ST.tecs) {
res.innerHTML = '<div class="rds-msg">Carregando a lista de técnicos…</div>';
EWAuth.post({ action: 'indicarEquipes', modo: 'tecnicos' }).then(function (j) {
if (!(j && j.ok && j.tecnicos)) throw new Error('Lista de técnicos indisponível');
ST.tecs = j.tecnicos.map(function (r) { return { mat: String(r[0]), nome: String(r[1] || ''), nivel: r[2] || '', uf: r[3] || '', sit: r[4] || '', n: nz(r[1]) }; });
mostrar();
}).catch(function (e) { res.innerHTML = '<div class="rds-msg rds-err">' + esc(e.message) + '</div>'; });
}
bx.onclick = function (e) {
if (e.target.closest('.cn')) return passoTodos3();
var o = e.target.closest('.op'); if (!o) return;
var x = ST.res[+o.dataset.i]; ST.novo = { nome: x.nome, mat: x.mat }; passoTodos5();
};
}
function desenharTodos(msg) {
var h = '<h3>Técnico para todos os projetos</h3><p>Quem entra?</p>';
if (!ST.lista.length) h += '<div class="rds-msg">Nenhum técnico sugerido com esses critérios.</div>';
h += ST.lista.map(function (m, i) {
return '<button class="op" data-i="' + i + '"' + (m.indisp ? ' disabled' : '') + '><b>' + esc(m.nome) + '</b>' + (m.nivel ? ' (' + esc(m.nivel) + ')' : '') + (nota1(m.nota) ? ' · Nota ' + nota1(m.nota) : '') +
'<small>' + (m.indisp ? 'INDISPONÍVEL hoje — RH entrar em contato' : (m.hist ? 'Experiência comprovada na atividade' : 'Sem histórico comprovado na atividade')) + '</small></button>';
}).join('');
if (msg) h += '<div class="rds-msg rds-err">' + esc(msg) + '</div>';
h += '<button class="rds-btn" id="rdsMais">Mais sugestões</button><button class="rds-btn cn">Cancelar</button>';
bx.innerHTML = h;
}
function passoTodos4() {
abrir('<h3>Técnico para todos os projetos</h3><div class="rds-msg">Buscando técnicos…</div>');
buscar().then(function () { desenharTodos(); }).catch(function (e) { desenharTodos('Não consegui buscar (' + e.message + ').'); });
bx.onclick = function (e) {
if (e.target.closest('.cn')) return fechar();
if (e.target.id === 'rdsMais') { ST.n++; e.target.disabled = true; e.target.textContent = 'Buscando…'; buscar().then(function (n) { desenharTodos(n ? '' : 'Não há mais sugestões.'); }).catch(function (er) { desenharTodos('Não consegui buscar (' + er.message + ').'); }); return; }
var o = e.target.closest('.op'); if (!o || o.disabled) return;
ST.novo = ST.lista[+o.dataset.i]; passoTodos5();
};
}
function resumoClientes(L) {
var c = {}, ord = []; L.forEach(function (p) { var k = String(p.Fabricante || '').toUpperCase(); if (!c[k]) { c[k] = 0; ord.push(k); } c[k]++; });
return ord.map(function (k) { return k + ' ' + c[k]; }).join(' · ');
}
function passoTodos5() {
var L = ordemB1(ST.clis, ST.abr);
abrir('<h3>Confirmar</h3><div class="rds-msg"><b>' + esc(ST.novo.nome) + '</b> será incluído em <b>' + L.length + ' projetos</b> do Bloco 1 (' + esc(resumoClientes(L)) + ').<br>Será criado um card do técnico no Bloco 3 para a documentação, com uma caixinha por projeto para marcar a aprovação.</div><button class="rds-btn okb" id="rdsOk">Criar card</button><button class="rds-btn cn">Cancelar</button>');
bx.onclick = function (e) {
if (e.target.closest('.cn')) return fechar();
if (e.target.id !== 'rdsOk') return;
e.target.disabled = true; e.target.textContent = 'Criando…';
criarCardTec(L).then(function () {
bx.innerHTML = '<h3>Card criado</h3><div class="rds-msg">O card de <b>' + esc(ST.novo.nome) + '</b> está no Bloco 3. Marque cada projeto conforme o técnico for aprovado.</div><button class="rds-btn cn">Fechar</button>'; bx.onclick = fechar;
}).catch(function (er) { bx.innerHTML = '<h3>Erro</h3><div class="rds-msg rds-err">' + esc(er && er.message) + '. Confira o Bloco 3 antes de repetir.</div><button class="rds-btn cn">Fechar</button>'; bx.onclick = fechar; });
};
}
function criarCardTec(L) {
var D = G('DATA'), ap = G('apiPost'), nome = ST.novo.nome, id = 'b3-tec-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
var J = { tipo: 'tec-todos', tecnico: nome, abertura: hojeISO(), clis: ST.clis, projs: L.map(function (p) { return { id: p.ParkID, n: nomeParque(p), c: String(p.Fabricante || '') }; }), apr: {}, et: {}, ed: {}, atv: ST.atvNome || '', abr: ST.abr || '' };
var tpl = { ParkID: id, Bloco: 'b3', Ordem: 999, Fabricante: '', NomeParque: 'TÉCNICO · ' + nome, Supervisor: '', Cliente: '', Cidade: '', Estado: '', Cintos: '', Status: '', ColunasEquipe: 'Nome — Estado,Certificação,Observação', Placeholder: false };
return Promise.resolve(ap({ action: 'addRow', sheet: 'RD_Parques', template: tpl })).then(function (r) {
if (!r || r.ok === false) throw new Error((r && r.error) || 'erro ao criar o card');
var row = r.result && r.result.newRow, p = {}; Object.keys(tpl).forEach(function (k) { p[k] = tpl[k]; }); p.Cronograma = JSON.stringify(J); p._row = row;
return Promise.resolve(ap({ action: 'updateCell', sheet: 'RD_Parques', row: row, field: 'Cronograma', value: p.Cronograma })).then(function (r2) {
if (r2 && r2.ok === false) throw new Error(r2.error || 'erro ao gravar os projetos do card');
D.parques.push(p); try { G('renderBlock')('b3'); } catch (e) { } setTimeout(varrerTec, 400); return p;
});
});
}
function dtBR(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] : ''; }
var ETP_GE = ['Aprovação Data Life', 'Abertura no sistema do cliente', 'Documentação técnico / veículo', 'E-mail para o cliente', 'Aprovação do cliente', 'Agendamento da integração', 'Mobilização (Almox., Frotas, Log.)', 'Liberado para integração'];
var ETP_OUT = ['Aprovação Prevent (Tdoc)', 'Abertura no sistema do cliente', 'Documentação técnico / veículo', 'Solicitando Análise por e-mail', 'Aprovação do cliente', 'Agendamento da integração', 'Mobilização (Almox., Frotas, Log.)', 'Liberado para integração'];
function etapaNome(c, i) { return (/^ge$/i.test(String(c || '').trim()) ? ETP_GE : ETP_OUT)[i]; }
function desenharTec(pn, p) {
var J = {}; try { J = JSON.parse(p.Cronograma || '{}') || {}; } catch (e) { }
var old = pn.querySelector(':scope>.rdtt'); if (old) old.remove();
pn.classList.add('rdtt-on');
var T = ETP_GE.length, projs = J.projs || [], et = J.et || {}, ed = J.ed || {};
var feitas = projs.reduce(function (s, x) { return s + Math.min(T, et[x.id] || 0); }, 0), tot = projs.length * T, pct = tot ? Math.round(feitas * 100 / tot) : 0;
var comp = projs.filter(function (x) { return (et[x.id] || 0) >= T; }).length;
var dias = Math.max(0, Math.floor((new Date(hojeISO()) - new Date(J.abertura || hojeISO())) / 864e5));
var ord = [], grp = {}; projs.forEach(function (x) { var k = String(x.c || '').toUpperCase(); if (!grp[k]) { grp[k] = []; ord.push(k); } grp[k].push(x); });
var h = '<div class="rdtt-top"><div><h4>' + esc(J.tecnico || p.NomeParque) + '</h4><div class="rdtt-sub">Todos os projetos' + (J.atv ? ' · ' + esc(J.atv) : '') + (J.abr ? ' · ' + (J.abr === 'exterior' ? 'Exterior' : 'Brasil') : '') + '</div></div>' +
'<div class="rdtt-st"><div class="rdtt-box"><small>Aberto há</small><b>' + dias + (dias === 1 ? ' dia' : ' dias') + '</b><small>desde ' + dtBR(J.abertura) + '</small></div><div class="rdtt-box"><small>Avanço</small><b>' + pct + '%</b><small>' + feitas + ' de ' + tot + ' etapas · ' + comp + '/' + projs.length + ' liberados</small></div></div></div>' +
'<div class="rdtt-bar"><i style="width:' + pct + '%"></i></div><div class="rdtt-cls">';
ord.forEach(function (k) {
var g = grp[k], f = g.reduce(function (s, x) { return s + Math.min(T, et[x.id] || 0); }, 0), gp = Math.round(f * 100 / (g.length * T));
h += '<div class="rdtt-cl"><div class="rdtt-c">' + esc(k) + ' · ' + gp + '%</div><div class="rdtt-g">' + g.map(function (x) {
var n = Math.min(T, et[x.id] || 0), ok = n >= T, ult = (ed[x.id] || [])[n - 1];
return '<div class="rdtt-i' + (ok ? ' ok' : '') + '"><div class="rdtt-p"><b>' + esc(x.n) + '</b><span>' + (ok ? 'Liberado para integração · concluído' : 'Etapa ' + (n + 1) + ' de ' + T + ' · ' + esc(etapaNome(x.c, n))) + (ult ? ' · anterior em ' + dtBR(ult) : '') + '</span></div>' +
(ok ? '' : '<button type="button" class="rdtt-b" data-ok="' + esc(x.id) + '">Concluir</button>') + (n > 0 ? '<button type="button" class="rdtt-u" data-un="' + esc(x.id) + '" title="Desfazer a última etapa">↶</button>' : '') + '</div>';
}).join('') + '</div></div>';
});
h += '</div>';
var box = document.createElement('div'); box.className = 'rdtt'; box.innerHTML = h; pn.insertBefore(box, pn.firstChild);
function salva() {
J.et = et; J.ed = ed; p.Cronograma = JSON.stringify(J);
Promise.resolve(G('apiPost')({ action: 'updateCell', sheet: 'RD_Parques', row: p._row, field: 'Cronograma', value: p.Cronograma })).catch(function () { });
desenharTec(pn, p);
}
box.addEventListener('click', function (e) {
var b = e.target.closest && e.target.closest('button'); if (!b) return;
var id = b.dataset.ok || b.dataset.un; if (!id) return;
var n = Math.min(T, et[id] || 0); ed[id] = ed[id] || [];
if (b.dataset.ok) { if (n >= T) return; ed[id][n] = hojeISO(); et[id] = n + 1; }
else { if (n <= 0) return; et[id] = n - 1; ed[id].length = n - 1; }
salva();
});
}
function topoTec() { var eT = function (id) { id = String(id || ''); return id.indexOf('b3-tec-') === 0 || id.indexOf('b3-troca-') === 0; }; Array.prototype.forEach.call(document.querySelectorAll('.panel[data-parkid^="b3-tec-"], .panel[data-parkid^="b3-troca-"]'), function (el) { var par = el.parentElement; if (!par || (par.id === 'b3' && window.ewB3PorCliente)) return; var first = Array.prototype.filter.call(par.children, function (c) { return c.classList && c.classList.contains('panel') && c.dataset.parkid && !eT(c.dataset.parkid); })[0]; if (first && !(el.compareDocumentPosition(first) & 4)) par.insertBefore(el, first); }); }
  function varrerTec() {
topoTec();
var D = G('DATA'); ((D && D.parques) || []).forEach(function (p) {
if (p.Bloco !== 'b3' || String(p.Cronograma || '').indexOf('"tipo":"tec-todos"') < 0) return;
Array.prototype.forEach.call(document.querySelectorAll('.panel[data-parkid="' + p.ParkID + '"]'), function (pn) { if (!pn.querySelector(':scope>.rdtt')) desenharTec(pn, p); });
});
}
function iniciarTec() {
function go() { css(); varrerTec(); var c = document.getElementById('b3'); if (c) new MutationObserver(varrerTec).observe(c, { childList: true }); var n = 0, t = setInterval(function () { varrerTec(); if (++n > 30) clearInterval(t); }, 1500); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
}
/* botao ao lado do "+ Novo projeto" */
  function achaBotao() {
    return Array.prototype.filter.call(document.querySelectorAll('button'), function (b) { return /^\s*\+?\s*Novo projeto\s*$/i.test(b.textContent) && b.id !== 'rdsBtn'; })[0];
  }
  function instalarCards() { if (!permitido()) return; var D = G('DATA'), L = (D && D.parques) || []; if (!document.getElementById('rdsCardCss')) { var s = document.createElement('style'); s.id = 'rdsCardCss'; s.textContent = '.rds-card-btn{display:block;margin:6px 0 2px 0;align-self:flex-start;background:var(--brand,#016596);color:#fff;font:600 13px "Open Sans",sans-serif;padding:7px 14px;border:0;border-radius:8px;cursor:pointer}'; document.head.appendChild(s); } Array.prototype.forEach.call(document.querySelectorAll('#b1 .panel[data-parkid]:not(.blank-panel)'), function (el) { if (el.querySelector('.rds-card-btn')) return; var t = el.querySelector('.ew-equipe-chip'); if (!t) return; var p = L.filter(function (x) { return x && x.ParkID === el.dataset.parkid && !x.Placeholder; })[0]; if (!p) return; var b = document.createElement('button'); b.type = 'button'; b.className = 'rds-card-btn'; b.textContent = 'Substituir técnico'; b.onclick = function () { abrirInline(el, p); }; t.appendChild(b); inlCss(); var im = document.createElement('img'); im.src = chicoSrc(); im.className = 'rds-chico'; im.alt = 'Chico Ventânia'; im.title = 'Chico Ventânia indica substitutos'; im.onclick = b.onclick; t.appendChild(im); }); } function instalar() { try { instalarCards(); } catch (e) { }
    var ob = document.getElementById('rdsBtn'); if (ob) ob.remove(); return;
    if (!permitido()) return;
    css(); var b = document.createElement('button'); b.id = 'rdsBtn'; b.type = 'button'; b.className = nb.className; b.textContent = 'Substituir técnico';
    b.onclick = function () { ST = {}; passo1(); }; nb.insertAdjacentElement('afterend', b);
  }
  function iniciar() {
    instalar(); ligarAvanco();
    new MutationObserver(function () { instalar(); }).observe(document.body, { childList: true, subtree: true });
    var n = 0, t = setInterval(function () { instalar(); ligarAvanco(); if (++n > 40) clearInterval(t); }, 1500);
  }
  /* ===== pergunta ao AVANCAR o card do Bloco 2 para o Bloco 1 (07/12/2026, Robson): quem continua, vai para backup ou sai ===== */
  function perguntaAvanco(p) {
    return new Promise(function (resolve) {
      var E = window.RDCron && window.RDCron.estado ? window.RDCron.estado(p.ParkID) : null;
      if (!E || !E.tit.some(Boolean)) return resolve(true);
      var nm = nomeParque(p);
      function fim(v) { fechar(); resolve(v); }
      function passoA() {
        abrir('<h3>' + esc(nm) + '</h3><p>Vai para Parques Ativos. Alguém da equipe sai ou vai para backup?</p>' +
          E.tit.map(function (n, i) { return n ? '<label>Titular ' + (i + 1) + ' · ' + esc(curto(n)) + '</label><select data-ti="' + i + '"><option value="">Continua no projeto</option><option value="b">Vai para backup</option><option value="s">Sai do projeto</option></select>' : ''; }).join('') +
          '<button class="rds-btn okb" id="rdsAv">Continuar e avançar</button><button class="rds-btn cn">Cancelar avanço</button>');
        bx.onclick = function (e) {
          if (e.target.closest('.cn')) return fim(false);
          if (e.target.id !== 'rdsAv') return;
          var L = [];
          Array.prototype.forEach.call(bx.querySelectorAll('select[data-ti]'), function (s) { if (s.value) L.push({ ti: +s.dataset.ti, a: s.value }); });
          decidir(L, 0);
        };
      }
      function decidir(L, k) {
        if (k >= L.length) return aplicar(L);
        var d = L[k], nome = E.tit[d.ti];
        if (d.a === 's') {
          abrir('<h3>' + esc(curto(nome)) + ' sai do projeto</h3><p>Qual o motivo?</p>' + MOTIVOS.map(function (m, i) { return '<button class="op" data-m="' + i + '">' + esc(m) + '</button>'; }).join('') + '<button class="rds-btn cn">Cancelar avanço</button>');
          bx.onclick = function (e) { if (e.target.closest('.cn')) return fim(false); var o = e.target.closest('.op'); if (!o) return; d.mot = MOTIVOS[+o.dataset.m]; decidir(L, k + 1); };
        } else {
          var usados = L.filter(function (x) { return x.a === 'b' && x.j != null; }).map(function (x) { return x.j; });
          abrir('<h3>' + esc(curto(nome)) + ' vai para backup</h3><p>Quem sobe para titular no lugar?</p>' + E.bkp.map(function (n, j) { return usados.indexOf(j) >= 0 ? '' : '<button class="op" data-j="' + j + '"><b>Backup ' + (j + 1) + '</b> · ' + (n ? esc(curto(n)) : 'vaga livre') + '</button>'; }).join('') + '<button class="rds-btn cn">Cancelar avanço</button>');
          bx.onclick = function (e) { if (e.target.closest('.cn')) return fim(false); var o = e.target.closest('.op'); if (!o) return; d.j = +o.dataset.j; decidir(L, k + 1); };
        }
      }
      function aplicar(L) {
        if (!L.length) return fim(true);
        abrir('<h3>' + esc(nm) + '</h3><div class="rds-msg">Atualizando a equipe…</div>');
        var seq = Promise.resolve();
        L.forEach(function (d) { seq = seq.then(function () { return d.a === 's' ? window.RDCron.retirar(p.ParkID, 't', d.ti, d.mot) : window.RDCron.trocar(p.ParkID, d.j, d.ti); }); });
        seq.then(function () { fim(true); }).catch(function (er) {
          bx.innerHTML = '<h3>Erro</h3><div class="rds-msg rds-err">' + esc(er && er.message) + '. Confira a equipe antes de avançar de novo.</div><button class="rds-btn cn">Fechar</button>';
          bx.onclick = function () { fim(false); };
        });
      }
      passoA();
    });
  }
  /* trava (08/12/2026, Robson): sem Estado/Cidade o card nao entra no Bloco 1 (a ordem do Bloco 1 depende do Estado) */
function garantirLocal(p) {
return new Promise(function (resolve) {
var est = String(p.Estado || '').trim();
if (!est) { try { var EP = G('ESTADO_PADRAO'); est = String((EP && EP[p.ParkID]) || '').trim(); } catch (e) { } }
var cid = String(p.Cidade || '').trim();
if (est && cid) return resolve(true);
function fim(v) { fechar(); resolve(v); }
var inp = 'style="width:100%;font:600 13px \'Open Sans\',sans-serif;padding:6px 8px;border:1px solid var(--line,#9CC7E8);border-radius:6px;box-sizing:border-box"';
abrir('<h3>' + esc(nomeParque(p)) + '</h3><p>Antes de ir para Parques Ativos, informe o local do projeto. O Estado define a ordem no Bloco 1.</p>' +
(cid ? '' : '<label>Cidade</label><input id="rdsCid" type="text" ' + inp + '>') +
(est ? '' : '<label>Estado (UF)</label><select id="rdsEst"><option value="">Selecione…</option>' + UFS.map(function (u) { return '<option value="' + u + '">' + u + '</option>'; }).join('') + '<option value="EXT">Exterior</option></select><div id="rdsExtW" style="display:none"><label>Estado/província e país (ex.: Nuevo León (MX))</label><input id="rdsExt" type="text" ' + inp + '></div>') +
'<div id="rdsErr"></div><button class="rds-btn okb" id="rdsLocOk">Salvar e continuar</button><button class="rds-btn cn">Cancelar avanço</button>');
bx.onchange = function (e) { if (e.target.id === 'rdsEst') { var w = bx.querySelector('#rdsExtW'); if (w) w.style.display = e.target.value === 'EXT' ? 'block' : 'none'; } };
bx.onclick = function (e) {
if (e.target.closest('.cn')) return fim(false);
if (e.target.id !== 'rdsLocOk') return;
var q = function (id) { var el = bx.querySelector('#' + id); return el ? String(el.value || '').trim() : ''; };
var nc = cid || q('rdsCid'), ne = est;
if (!est) { var s = q('rdsEst'); ne = s === 'EXT' ? q('rdsExt') : s; }
if (!nc || !ne) { bx.querySelector('#rdsErr').innerHTML = '<div class="rds-msg rds-err">Preencha ' + (!nc ? 'a cidade' : '') + (!nc && !ne ? ' e ' : '') + (!ne ? 'o estado' : '') + '.</div>'; return; }
e.target.disabled = true; e.target.textContent = 'Salvando…';
var ap = G('apiPost'), seq = Promise.resolve();
function grava(campo, valor) { seq = seq.then(function () { return ap({ action: 'updateCell', sheet: 'RD_Parques', row: p._row, field: campo, value: valor }); }).then(function (r) { if (r && r.ok === false) throw new Error(r.error || 'o servidor recusou'); p[campo] = valor; }); }
if (!cid) grava('Cidade', nc);
if (!String(p.Estado || '').trim()) grava('Estado', ne);
seq.then(function () { fim(true); }).catch(function (er) { bx.innerHTML = '<h3>Erro</h3><div class="rds-msg rds-err">' + esc(er && er.message) + '. O card não foi avançado.</div><button class="rds-btn cn">Fechar</button>'; bx.onclick = function () { fim(false); }; });
};
});
}
function ligarAvanco() {
    var o = window.exigirEspecialista;
    if (typeof o !== 'function') return false;
    if (o.__rds) return true;
    var w = function (p, acao) { if (p && String(p.ParkID || '').indexOf(TR_PFX) === 0) return trocaAvanco(p, acao);
      return Promise.resolve(o.apply(this, arguments)).then(function (ok) {
        if (!ok || acao !== 'avançar' || !p || p.Bloco !== 'b2') return ok;
        return garantirLocal(p).then(function (okL) { return okL ? perguntaAvanco(p) : false; });
      });
    };
    w.__rds = 1; window.exigirEspecialista = w; return true;
  }
  iniciarTec();
var TECS_I, TECS_P; function chicoSrc() { return 'assets/chico_06_pedido_recebido.webp'; } function inlCss() { if (document.getElementById('rdsInlCss')) return; var s = document.createElement('style'); s.id = 'rdsInlCss'; s.textContent = '.rds-chico{display:block;width:56px;height:56px;margin:4px 0 0 0;cursor:pointer;object-fit:contain}' + '.rds-strip{margin:0;padding:10px 18px;background:var(--panel2,#0F2A40);border-top:1px solid var(--line,#1E4363);border-bottom:1px solid var(--line,#1E4363)}' + '.rds-strip-h{display:flex;align-items:center;gap:10px;margin-bottom:8px;font:700 13px "Open Sans",sans-serif;color:var(--text,#EAF1F7)}' + '.rds-strip-h img{width:44px;height:44px;object-fit:contain}' + '.rds-strip-h .x{margin-left:auto;background:transparent;border:1px solid var(--line,#1E4363);color:inherit;border-radius:6px;padding:3px 10px;cursor:pointer}' + '.rds-row{display:flex;flex-wrap:wrap;gap:8px;align-items:stretch}' + '.rds-box{min-width:150px;max-width:210px;background:#016596;color:#fff;border:0;border-radius:10px;padding:8px 12px;text-align:left;cursor:pointer;font:600 13px "Open Sans",sans-serif}' + '.rds-box:hover{filter:brightness(1.15)}' + '.rds-box b{display:block;font:700 13px "Open Sans",sans-serif}' + '.rds-box .n{display:block;margin-top:2px;font:800 18px Montserrat,sans-serif}' + '.rds-box small{display:block;opacity:.8;font-weight:400;font-size:11.5px}' + '.rds-box.alt{background:transparent;border:1px solid var(--line,#1E4363);color:inherit}' + '.rds-in{flex:1;min-width:180px;max-width:280px;padding:8px 10px;border:1px solid #9CC7E8;border-radius:8px;background:#fff;color:#1E2B38;font:600 13px "Open Sans",sans-serif}' + '.rds-msg2{padding:6px 10px;border-radius:8px;background:rgba(156,199,232,.15);font:600 13px "Open Sans",sans-serif;margin-top:6px}' + '.rds-msg2.err{background:#fdecea;color:#8a1c12}'; document.head.appendChild(s); } function carregarTI() { if (TECS_I) return Promise.resolve(); if (TECS_P) return TECS_P; TECS_P = EWAuth.post({ action: 'indicarEquipes', modo: 'tecnicos' }).then(function (j) { TECS_P = null; if (!(j && j.ok && j.tecnicos)) throw new Error('Lista de técnicos indisponível'); TECS_I = j.tecnicos.map(function (r) { return { mat: String(r[0]), nome: String(r[1] || ''), nivel: r[2] || '', uf: r[3] || '', sit: r[4] || '', n: nz1(r[1]) }; }); }, function (e) { TECS_P = null; throw e; }); return TECS_P; } function toastInl(id, txt) { setTimeout(function () { var el = document.querySelector('#b1 .panel[data-parkid="' + id + '"]'), c = el && el.querySelector('.ew-equipe-chip'); if (!c) return; var m = document.createElement('div'); m.className = 'rds-msg2'; m.textContent = txt; c.appendChild(m); setTimeout(function () { m.remove(); }, 15000); }, 1200); } function abrirInline(el, p) { inlCss(); var old = el.querySelector('.rds-strip'); if (old) { old.remove(); return; } var E = estadoPark(p); if (!E) return; var strip = document.createElement('div'); strip.className = 'rds-strip'; var head = el.querySelector('.panel-head'); if (head) head.insertAdjacentElement('afterend', strip); else el.insertBefore(strip, el.firstChild); var sv = ST; ST = {}; var f = inferirF(p), crit = ST.crit || ''; ST = sv; var S = { f: f, all: [], lista: [], vistos: {}, n: -1, sai: null, q: '', res: [] }; function topo(t) { return '<div class="rds-strip-h"><img src="' + chicoSrc() + '" alt="Chico Ventânia"><span>' + esc(t) + '</span><button type="button" class="x">Fechar</button></div>'; } function jaNoCard() { var o = {}; E.tit.forEach(function (n) { if (n) { o[String(n).toUpperCase().replace(/\s+/g, ' ').trim()] = 1; var mm = /^\s*(\d+)\s*-/.exec(String(n)); if (mm) o['#' + mm[1]] = 1; } }); return o; } function bus() { if (!S.f) return Promise.resolve(0); if (typeof EWAuth !== 'object' || !EWAuth || !EWAuth.post) return Promise.reject(new Error('Sem sessão. Entre de novo no portal.')); var q = S.f; S.n++; return EWAuth.post({ action: 'indicarEquipes', cli: q.cli, atv: q.atv, abr: q.abr, qtd: q.qtd, uf: q.uf, dt: q.dt, n: S.n }).then(function (j) { if (j && (j.motivo === 'NEGADO' || j.motivo === 'SESSAO')) throw new Error('Sem permissão ou sessão expirada.'); if (!j || j.ok !== true || !j.equipes) throw new Error(j && j.error ? j.error : (j && j.motivo ? 'servidor: ' + j.motivo : 'resposta inesperada')); var ja = jaNoCard(), novos = 0; j.equipes.forEach(function (eq) { (eq.membros || []).forEach(function (m) { var ch = String(m.mat || m.nome), nn = String(m.nome || '').toUpperCase().replace(/\s+/g, ' ').trim(); if (!m.nome || S.vistos[ch] || ja[nn] || ja['#' + String(m.mat)]) return; S.vistos[ch] = 1; S.all.push(m); novos++; }); }); return novos; }); } function lib(k) { var a = 0; while (a < k && S.all.length) { var m = S.all.shift(); if (m.indisp) continue; S.lista.push(m); a++; } return a; } function mais(k) { var n = lib(k); if (n >= k) return Promise.resolve(n); return bus().then(function () { n += lib(k - n); if (n >= k) return n; return bus().then(function () { return n + lib(k - n); }); }); } function achar() { var inp = strip.querySelector('.rds-in'), res = strip.querySelector('[data-res]'); if (!inp || !res) return; var q = nz1(inp.value), dig = q.replace(/\D/g, ''), tk = q.split(' ').filter(Boolean); if (!tk.length) { res.innerHTML = ''; return; } if (!TECS_I) { res.innerHTML = '<div class="rds-msg2">Carregando a lista de técnicos…</div>'; carregarTI().then(achar).catch(function (e) { res.innerHTML = '<div class="rds-msg2 err">' + esc(e.message) + '</div>'; }); return; } var ja = jaNoCard(); var L = TECS_I.filter(function (x) { if (ja[String(x.nome).toUpperCase().replace(/\s+/g, ' ').trim()] || ja['#' + x.mat]) return false; if (/^\d+$/.test(q)) return x.mat.indexOf(dig) === 0; return tk.every(function (t) { return x.n.split(' ').some(function (w) { return w.indexOf(t) === 0; }); }); }).slice(0, 8); S.res = L; res.innerHTML = L.map(function (x, i) { return '<button type="button" class="rds-box" data-b="' + i + '"><b>' + esc(x.nome) + '</b><small>' + esc(x.mat + ' · ' + (x.nivel ? x.nivel + ' · ' : '') + (x.uf || '—') + ' · ' + (x.sit || '—')) + '</small></button>'; }).join('') || '<div class="rds-msg2">Nenhum técnico encontrado.</div>'; } function passoSai() { var h = ''; E.tit.forEach(function (n, i) { if (n) h += '<button type="button" class="rds-box" data-sai="' + i + '"><b>Titular ' + (i + 1) + '</b><small>' + esc(curto(n)) + '</small></button>'; }); strip.innerHTML = topo(nomeParque(p) + ' · quem sai?') + '<div class="rds-row">' + (h || '<div class="rds-msg2">Este projeto não tem técnicos.</div>') + '</div>'; } function desenhar(msg) { var h = topo('Chico indica para ' + curto(S.sai.n) + (crit ? ' · ' + crit : '')); S.lista.sort(function (a, b) { return (typeof b.nota === 'number' ? b.nota : -1) - (typeof a.nota === 'number' ? a.nota : -1); }); h += '<div class="rds-row">' + S.lista.map(function (m, i) { return '<button type="button" class="rds-box" data-i="' + i + '"><b>' + esc(m.nome) + '</b><span class="n">' + (nota1(m.nota) || '—') + '</span><small>' + esc((m.nivel ? m.nivel + ' · ' : '') + (m.hist ? 'Experiência comprovada' : 'Sem histórico comprovado')) + '</small></button>'; }).join('') + (S.f ? '<button type="button" class="rds-box alt" data-mais="1"><b>Mais sugestões</b></button>' : '') + '<input class="rds-in" type="search" placeholder="Digitar nome ou matrícula" value="' + esc(S.q) + '"></div><div class="rds-row" data-res style="margin-top:8px"></div>'; if (!S.lista.length && !msg && S.f) h += '<div class="rds-msg2">Nenhum substituto sugerido com esses critérios.</div>'; if (msg) h += '<div class="rds-msg2 err">' + esc(msg) + '</div>'; strip.innerHTML = h; var q = strip.querySelector('.rds-in'); if (q && S.q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); achar(); } } function confirmar(nome) { S.novo = nome; strip.innerHTML = topo('Confirmar a troca') + '<div class="rds-msg2"><b>' + esc(curto(S.sai.n)) + '</b> sai e <b>' + esc(nome) + '</b> entra como ' + esc(S.sai.t) + '.<br>' + (trEhBackup(p, nome) ? 'Backup aprovado: será criado um card de troca no Bloco 2, só para agendar a integração' : 'Será criado um card de troca no Bloco 3 (tramitação urgente, desde o início)') + '. O nome do substituto fica na observação da linha de ' + esc(curto(S.sai.n)) + '; a equipe só muda quando o card chegar ao Bloco 1.</div><div class="rds-row" style="margin-top:8px"><button type="button" class="rds-box" data-ok="1"><b>Criar troca no Bloco ' + (trEhBackup(p, nome) ? '2' : '3') + '</b></button><button type="button" class="rds-box alt" data-volta="1"><b>Voltar</b></button></div>'; } function buscaIni() { strip.innerHTML = topo('Chico está buscando substitutos para ' + curto(S.sai.n) + '…'); if (!S.f) { desenhar('Não consegui deduzir cliente e atividade pelo campo Tipo do card. Digite o nome do técnico.'); return; } mais(5).then(function () { desenhar(); }).catch(function (e) { desenhar('Não consegui buscar (' + e.message + ').'); }); } function escolhaInl() { var ir = irmasB1(p); strip.innerHTML = topo(nomeParque(p) + ' · ' + S.sai.t + ' ' + curto(S.sai.n) + ' sai. O que fazer?') + '<div class="rds-row"><button type="button" class="rds-box" data-busca="1"><b>Buscar substituto</b><small>Procurar técnico livre</small></button>' + ir.map(function (q, i) { return '<button type="button" class="rds-box" data-irma="' + i + '"><b>⇄ Trocar com ' + esc(nomeParque(q)) + '</b><small>Os dois trocam de equipe</small></button>'; }).join('') + '</div>'; }
    function trocaLista(q) { var rowsQ = linhasEq(q.ParkID), h = ''; rowsQ.forEach(function (r, i) { if (String(r.Val1 || '').trim()) h += '<button type="button" class="rds-box" data-trk="' + i + '"><b>Titular ' + (i + 1) + '</b><small>' + esc(curto(r.Val1)) + '</small></button>'; }); S.irma = q; strip.innerHTML = topo(nomeParque(q) + ' · quem vem para ' + nomeParque(p) + '?') + '<div class="rds-row">' + (h || '<div class="rds-msg2">Esta equipe não tem técnicos.</div>') + '</div>'; }
    function trocaFazer(k) { var q = S.irma, rB = linhasEq(q.ParkID)[k], rA = linhasEq(p.ParkID)[S.sai.i]; if (!rA || !rB) return; strip.innerHTML = topo('Trocando...'); trocarEntre(rA, rB).then(function () { try { var rb = G('renderBlock'); if (typeof rb === 'function') rb('b1'); } catch (er) { } }).catch(function (er) { strip.innerHTML = topo('Troca não concluída') + '<div class="rds-msg2">' + esc(er.message) + '</div>'; }); }
    strip.oninput = function (e) { if (e.target.classList && e.target.classList.contains('rds-in')) { S.q = e.target.value; achar(); } }; strip.onclick = function (e) { var t = e.target; if (t.closest('.x')) { strip.remove(); return; } var b = t.closest('.rds-box'); if (!b) return; if (b.hasAttribute('data-busca')) { buscaIni(); return; } if (b.hasAttribute('data-irma')) { trocaLista(irmasB1(p)[+b.dataset.irma]); return; } if (b.hasAttribute('data-trk')) { trocaFazer(+b.dataset.trk); return; } if (b.dataset.sai != null) { var k = +b.dataset.sai; S.sai = { i: k, n: E.tit[k], t: 'Titular ' + (k + 1) }; if (irmasB1(p).length) { escolhaInl(); } else { buscaIni(); } return; } if (b.dataset.i != null) { confirmar(S.lista[+b.dataset.i].nome); return; } if (b.dataset.b != null) { confirmar(S.res[+b.dataset.b].nome); return; } if (b.dataset.mais) { b.disabled = true; b.querySelector('b').textContent = 'Buscando…'; mais(5).then(function (n) { desenhar(n ? '' : 'Não há mais sugestões.'); }).catch(function (er) { desenhar('Não consegui buscar (' + er.message + ').'); }); return; } if (b.dataset.volta) { desenhar(); return; } if (b.dataset.ok) { b.disabled = true; b.querySelector('b').textContent = 'Aplicando…'; aplicarB1(p, S.sai.i, S.novo).then(function () { strip.remove(); toastInl(p.ParkID, 'Troca enviada ao Bloco ' + (trEhBackup(p, S.novo) ? '2' : '3') + ': ' + S.novo + ' no lugar de ' + curto(S.sai.n) + '. A equipe só muda quando o card chegar ao Bloco 1.'); }).catch(function (er) { strip.innerHTML = topo('Erro') + '<div class="rds-msg2 err">' + esc(er && er.message) + '. Confira o card antes de repetir.</div>'; }); } }; passoSai(); } var TR_PFX = 'b3-troca-'; var TR_MARCA_RE = /(?:\s*·\s*)?Substituto: .*? \(em tramita[cç][aã]o no Bloco \d\)/; function trObsCampo(p) { var cols = String(p.ColunasEquipe || 'Nome — Estado,Certificação,Observação').split(',').map(function (s) { return nz1(s).replace(/[^A-Z]/g, ''); }), k = -1; cols.forEach(function (c, i) { if (k < 0 && c.indexOf('OBSERV') === 0) k = i; }); return 'Val' + (k >= 0 ? k + 1 : 3); } function trEquipe(id) { var D = G('DATA'); return ((D && D.equipe) || []).filter(function (e) { return e.ParkID === id; }).sort(function (a, b) { return a.Ordem - b.Ordem; }); } function trEhBackup(p, nome) { var D = G('DATA'), n = nz1(String(nome).replace(/^\s*\d+\s*-\s*/, '')), mm = /^\s*(\d+)\s*-/.exec(String(nome)); return ((D && D.aprovados) || []).some(function (a) { if (a.ParkID !== p.ParkID || !String(a.Nome || '').trim()) return false; var an = nz1(String(a.Nome).replace(/\(.*?\)/g, '').replace(/^\s*\d+\s*-\s*/, '')), am = /^\s*(\d+)\s*-/.exec(String(a.Nome)); if (mm && am && mm[1] === am[1]) return true; return !!an && !!n && (an === n || an.indexOf(n) >= 0 || n.indexOf(an) >= 0); }); } function trLimpaObs(v) { return String(v || '').replace(TR_MARCA_RE, '').replace(/^\s*·\s*|\s*·\s*$/g, '').trim(); } function trRender() { var rb = G('renderBlock'), rk = G('renderKpis'); try { rb('b1'); rb('b2'); rb('b3'); } catch (e) { } try { rk(); } catch (e) { } } function aplicarB1(p, ti, novo) { var D = G('DATA'), ap = G('apiPost'), r = trEquipe(p.ParkID)[ti]; if (!r) return Promise.reject(new Error('linha da equipe não encontrada')); var sai = String(r.Val1 || '').trim(), pre = TR_PFX + p.ParkID + '--' + ti + '--'; if ((D.parques || []).some(function (x) { return String(x.ParkID).indexOf(pre) === 0; })) return Promise.reject(new Error('já existe uma troca em andamento para esta linha, no Bloco 3')); var bk = trEhBackup(p, novo), ge = /^ge$/i.test(String(p.Fabricante || '').trim()), obs = trObsCampo(p), id = pre + Date.now().toString(36), tit = 'Titular ' + (ti + 1); var linhas = bk ? ['TROCA URGENTE · backup aprovado: agendar a integração do cliente', 'Substitui ' + curto(sai) + ' (' + tit + ')'] : ['TROCA URGENTE · tramitar a documentação (' + (ge ? 'Data Life' : 'Prevent/Tdoc') + ')', 'Depois: solicitar por e-mail a integração do cliente', 'Substitui ' + curto(sai) + ' (' + tit + ')']; var tpl = { ParkID: id, Bloco: bk ? 'b2' : 'b3', Ordem: 999, Fabricante: p.Fabricante || 'GE', NomeParque: 'TROCA · ' + nomeParque(p), Supervisor: p.Supervisor || '', Cliente: p.Cliente || '', Cidade: p.Cidade || '', Estado: p.Estado || '', Cintos: p.Cintos || '', Status: '', ColunasEquipe: 'Nome — Estado,Certificação,Observação', Placeholder: false }; var nova = null, eq = [], aps = []; function falha(x) { if (x && x.ok === false) throw new Error(x.error || 'o servidor recusou'); return x; } return Promise.resolve(ap({ action: 'addRow', sheet: 'RD_Parques', template: tpl })).then(function (rp) { falha(rp); nova = {}; Object.keys(tpl).forEach(function (k) { nova[k] = tpl[k]; }); nova._row = rp && rp.result ? rp.result.newRow : null; nova.Tramitacao = linhas.join(String.fromCharCode(10)); return ap({ action: 'updateCell', sheet: 'RD_Parques', row: nova._row, field: 'Tramitacao', value: nova.Tramitacao }).then(function (rt) { falha(rt); nova.Cronograma = JSON.stringify({ v: 1, abertura: hojeISO() }); return ap({ action: 'updateCell', sheet: 'RD_Parques', row: nova._row, field: 'Cronograma', value: nova.Cronograma }); }); }).then(function (r2) { falha(r2); var vals = [[novo, 'ENTRA no lugar de ' + curto(sai) + ' (' + tit + ')' + (bk ? ' · backup aprovado' : '')], ['', ''], ['', '']], seq = Promise.resolve(); vals.forEach(function (v, i) { seq = seq.then(function () { return ap({ action: 'addRow', sheet: 'RD_Equipe', template: { ParkID: id, Ordem: i + 1, Val1: v[0], Val2: '', Val3: v[1] } }); }).then(function (re) { falha(re); eq.push({ ParkID: id, Ordem: i + 1, Val1: v[0], Val2: '', Val3: v[1], _row: re && re.result ? re.result.newRow : null }); }) .then(function () { return ap({ action: 'addRow', sheet: 'RD_Aprovados', template: { ParkID: id, Ordem: i + 1, Nome: '', Placeholder: true } }); }).then(function (ra) { aps.push({ ParkID: id, Ordem: i + 1, Nome: '', Placeholder: true, _row: ra && ra.result ? ra.result.newRow : null }); }); }); return seq; }).then(function () { var v = (trLimpaObs(r[obs]) ? trLimpaObs(r[obs]) + ' · ' : '') + 'Substituto: ' + novo + ' (em tramitação no Bloco ' + (bk ? '2' : '3') + ')'; return ap({ action: 'updateCell', sheet: 'RD_Equipe', row: r._row, field: obs, value: v }).then(function (rm) { falha(rm); r[obs] = v; }); }).then(function () { D.parques.push(nova); eq.forEach(function (x) { D.equipe.push(x); }); aps.forEach(function (x) { D.aprovados.push(x); }); trRender(); return true; }).catch(function (e) { if (nova && nova._row) { try { ap({ action: 'deletePark', parkId: id }); } catch (x) { } } throw e; }); } function trOrigem(p) { var D = G('DATA'), m = /^b3-troca-(.+)--(\d+)--[a-z0-9]+$/.exec(String(p.ParkID)); if (!m) return null; var orig = ((D && D.parques) || []).filter(function (x) { return x.ParkID === m[1]; })[0]; if (!orig) return null; return { orig: orig, ti: +m[2], r: trEquipe(orig.ParkID)[+m[2]] }; } function trEfetivar(p) { var D = G('DATA'), ap = G('apiPost'), O = trOrigem(p); if (!O || !O.r) { alert('Não encontrei o projeto ou a linha de origem desta troca. Nada foi alterado.'); return Promise.resolve(false); } var tr = trEquipe(p.ParkID), novo = String((tr[0] || {}).Val1 || '').trim(), sai = String((tr[1] || {}).Val1 || '').trim(), atual = String(O.r.Val1 || '').trim(); if (!novo) { alert('Falta o nome de quem entra (primeira linha da equipe deste card).'); return Promise.resolve(false); } if (sai && nz1(atual) !== nz1(sai) && !confirm('Hoje a linha do Titular ' + (O.ti + 1) + ' em ' + nomeParque(O.orig) + ' é "' + atual + '", e não "' + sai + '". Fazer a troca mesmo assim?')) return Promise.resolve(false); var obs = trObsCampo(O.orig), limpa = trLimpaObs(O.r[obs]); return Promise.resolve(ap({ action: 'updateCell', sheet: 'RD_Equipe', row: O.r._row, field: 'Val1', value: novo })).then(function (x) { if (x && x.ok === false) throw new Error(x.error || 'o servidor recusou a troca'); O.r.Val1 = novo; return ap({ action: 'updateCell', sheet: 'RD_Equipe', row: O.r._row, field: obs, value: limpa }).then(function () { O.r[obs] = limpa; }, function () { }); }).then(function () { return ap({ action: 'deletePark', parkId: p.ParkID }).then(function (d) { if (d && d.ok === false) throw new Error('troca feita, mas não consegui remover o card de troca: ' + (d.error || '')); }); }).then(function () { D.parques = D.parques.filter(function (x) { return x.ParkID !== p.ParkID; }); D.equipe = D.equipe.filter(function (x) { return x.ParkID !== p.ParkID; }); D.aprovados = D.aprovados.filter(function (x) { return x.ParkID !== p.ParkID; }); try { G('DATA').parques = D.parques; } catch (e) { } trRender(); toastInl(O.orig.ParkID, novo + ' entrou no lugar de ' + curto(atual) + '. O Portal atualiza em até 10 minutos.'); return false; }).catch(function (e) { alert('Não consegui concluir a troca: ' + (e && e.message) + '. Confira o projeto antes de repetir.'); return false; }); } function trocaAvanco(p, acao) { if (acao === 'avançar' && p.Bloco === 'b2') return trEfetivar(p); if (acao === 'excluir') { var O = trOrigem(p); if (!O || !O.r) return Promise.resolve(true); var obs = trObsCampo(O.orig), v = trLimpaObs(O.r[obs]); return Promise.resolve(G('apiPost')({ action: 'updateCell', sheet: 'RD_Equipe', row: O.r._row, field: obs, value: v })).then(function () { O.r[obs] = v; try { G('renderBlock')('b1'); } catch (e) { } return true; }, function () { return true; }); } return Promise.resolve(true); } window.RDSubstituir = { abrir: passo1, perguntaAvanco: perguntaAvanco, versao: 9 };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
