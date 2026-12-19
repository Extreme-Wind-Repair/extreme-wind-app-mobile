/* controle-historico.js — Controle de Equipes: Buscar técnico (histórico na empresa) + Ranking de atuação.
   19/12/2026 (Robson). Dados do Diário de Bordo, lidos do Apps Script Acesso EW (modo "historico", atrás do login:
   ADMIN, EDITOR, SERVICO e LEITOR; observações negativas só ADMIN/EDITOR). Nada disto fica em arquivo público. */
(function () {
  'use strict';
  if (window.__ewHist) return;
  window.__ewHist = 1;
  var CORES = ['#055384', '#3477C3', '#9CC7E8', '#4A6791', '#016596', '#B7C9DA', '#03456F', '#7FA6C8'];
  var CLI = [], GERADO = '', PEDIDO = 0;

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n || 0).toLocaleString('pt-BR'); }
  function dataBr(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }

  var CSS = [
    '.eh-busca{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px}',
    '.eh-in{flex:1;min-width:220px;border:1px solid var(--line,#D5E3EE);border-radius:10px;padding:11px 14px;font:inherit;font-size:14px;background:var(--card,#fff);color:var(--text,#1E2B38)}',
    '.eh-in:focus{outline:2px solid #3477C3;outline-offset:1px}',
    '.eh-nota{font-size:12px;color:var(--muted,#5E6B7A);margin-top:8px}',
    '.eh-sug{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}',
    '.eh-chip{border:1px solid var(--line,#D5E3EE);background:var(--card,#fff);color:var(--text,#1E2B38);border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}',
    '.eh-chip:hover,.eh-chip.on{background:#055384;color:#fff;border-color:#055384}',
    '.eh-head{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap;margin:18px 0 10px}',
    '.eh-nome{font:800 20px Montserrat,sans-serif;color:#03456F;margin:0}',
    'html.ew-dark .eh-nome{color:#C3DAEC}',
    '.eh-mat{font-size:12px;color:var(--muted,#5E6B7A)}',
    '.eh-badge{border-radius:999px;padding:3px 10px;font:700 12px Montserrat,sans-serif;background:#E1EEF6;color:#055384}',
    'html.ew-dark .eh-badge{background:#2F4458;color:#C3DAEC}',
    '.eh-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:8px 0 6px}',
    '.eh-kpi{background:linear-gradient(135deg,#055384,#016596,#2F6E9C);color:#fff;border-radius:12px;padding:12px 14px}',
    '.eh-kpi b{display:block;font:800 22px Montserrat,sans-serif}',
    '.eh-kpi span{font-size:11px;opacity:.92;text-transform:uppercase;letter-spacing:.03em}',
    '.eh-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px}',
    '@media(max-width:760px){.eh-grid,.eh-rank{grid-template-columns:1fr!important}}',
    '.eh-sub{font:700 12px Montserrat,sans-serif;text-transform:uppercase;color:#016596;margin:16px 0 8px;letter-spacing:.04em}',
    'html.ew-dark .eh-sub{color:#9CC7E8}',
    '.eh-barra{display:grid;grid-template-columns:48px 1fr 74px;gap:8px;align-items:center;margin:6px 0;font-size:13px}',
    '.eh-trilho{background:#E1EEF6;border-radius:6px;height:14px;overflow:hidden}',
    'html.ew-dark .eh-trilho{background:#2F4458}',
    '.eh-fill{height:100%;background:#055384;border-radius:6px}',
    'html.ew-dark .eh-fill{background:#3477C3}',
    '.eh-pilha{display:flex;height:18px;border-radius:9px;overflow:hidden;gap:2px;background:#E1EEF6}',
    '.eh-leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;font-size:12px}',
    '.eh-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}',
    '.eh-wrap{overflow-x:auto}',
    '.eh-tab{width:100%;border-collapse:collapse;font-size:13px}',
    '.eh-tab th{text-align:left;font:700 11px Montserrat,sans-serif;color:var(--muted,#5E6B7A);text-transform:uppercase;border-bottom:2px solid var(--line,#D5E3EE);padding:6px 8px;white-space:nowrap}',
    '.eh-tab td{border-bottom:1px solid var(--line,#D5E3EE);padding:7px 8px;vertical-align:top}',
    '.eh-tab .num{text-align:right;white-space:nowrap}',
    '.eh-rank{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px}',
    '.eh-rank tbody tr{cursor:pointer}',
    '.eh-rank tbody tr:hover td{background:rgba(52,119,195,.12)}',
    '.eh-msg{color:var(--muted,#5E6B7A);font-size:13px;padding:10px 0}'
  ].join('\n');

  function injetarCss() { var st = document.createElement('style'); st.id = 'eh-css'; st.textContent = CSS; document.head.appendChild(st); }

  function renumerar() {
    var n = 1;
    [].forEach.call(document.querySelectorAll('main h2.sec .n'), function (el) { el.textContent = String(n++); });
  }

  function montarCards() {
    var main = $('main');
    if (!main) return false;
    var primeiro = main.querySelector(':scope > .card');
    var busca = document.createElement('div');
    busca.className = 'card';
    busca.id = 'ehBusca';
    busca.innerHTML = '<h2 class="sec"><span class="n">2</span>Buscar técnico · histórico na empresa</h2><div class="traco"></div>' +
      '<div class="eh-busca"><input id="ehIn" class="eh-in" type="text" autocomplete="off" placeholder="Digite o nome (parcial) ou a matrícula…"></div>' +
      '<div class="eh-nota" id="ehNota">Fonte: Diário de Bordo (mobilizações e desmobilizações).</div>' +
      '<div class="eh-sug" id="ehSug"></div><div id="ehRes"></div>';
    if (primeiro && primeiro.nextSibling) main.insertBefore(busca, primeiro.nextSibling); else main.appendChild(busca);
    var rank = document.createElement('div');
    rank.className = 'card';
    rank.id = 'ehRank';
    rank.innerHTML = '<h2 class="sec"><span class="n">9</span>Ranking de atuação · dias mobilizados na carreira</h2><div class="traco"></div>' +
      '<div class="eh-nota">Inclui ciclos encerrados e o ciclo atual. Clique em um nome para abrir o histórico. Técnicos sem IRATA registrado não entram.</div>' +
      '<div id="ehRankBox" class="eh-msg">Carregando…</div>';
    main.appendChild(rank);
    renumerar();
    return true;
  }

  function post(corpo) {
    corpo.action = 'indicarEquipes';
    return window.EWAuth.post(corpo);
  }

  function negado(r) { return !r || r.ok === false; }

  function irata(c) { return c ? '<span class="eh-badge">IRATA ' + esc(c) + '</span>' : '<span class="eh-badge">IRATA —</span>'; }

  function renderTecnico(t, verNeg) {
    var anos = Object.keys(t.dias_ano || {}).sort();
    var max = 0;
    anos.forEach(function (a) { max = Math.max(max, t.dias_ano[a]); });
    var porCli = {};
    anos.forEach(function (a) { var o = (t.dias_ano_cliente || {})[a] || {}; Object.keys(o).forEach(function (c) { porCli[c] = (porCli[c] || 0) + o[c]; }); });
    var clis = Object.keys(porCli).sort(function (a, b) { return porCli[b] - porCli[a]; });
    var total = t.dias_total || 0;
    var h = '<div class="eh-head"><h3 class="eh-nome">' + esc(t.nome) + '</h3>' + irata(t.classificacao) +
      '<span class="eh-mat">MAT ' + esc((t.mats || [t.mat]).join(', ')) + '</span></div>';
    h += '<div class="eh-kpis">' +
      '<div class="eh-kpi"><b>' + fmt(total) + '</b><span>Dias mobilizado</span></div>' +
      '<div class="eh-kpi"><b>' + anos.length + '</b><span>Anos com atuação</span></div>' +
      '<div class="eh-kpi"><b>' + clis.length + '</b><span>Clientes atendidos</span></div>' +
      '<div class="eh-kpi"><b>' + (t.n_negativos || 0) + '</b><span>Obs. negativas</span></div></div>';
    if (!total) { h += '<div class="eh-msg">Nenhum período mobilizado encontrado para este técnico.</div>'; return h; }
    h += '<div class="eh-grid"><div><div class="eh-sub">Dias por ano</div>';
    anos.forEach(function (a) {
      var d = t.dias_ano[a];
      h += '<div class="eh-barra"><span>' + esc(a) + '</span><div class="eh-trilho"><div class="eh-fill" style="width:' + (max ? Math.max(3, Math.round(d * 100 / max)) : 0) + '%"></div></div><b style="text-align:right">' + fmt(d) + ' d</b></div>';
    });
    h += '</div><div><div class="eh-sub">Atendimento por cliente (% dos dias)</div><div class="eh-pilha">';
    clis.forEach(function (c, i) {
      var p = porCli[c] * 100 / total;
      h += '<div title="' + esc(c) + ': ' + fmt(porCli[c]) + ' dias (' + p.toFixed(1).replace('.', ',') + '%)" style="width:' + p + '%;background:' + CORES[i % CORES.length] + '"></div>';
    });
    h += '</div><div class="eh-leg">';
    clis.forEach(function (c, i) {
      h += '<span><i style="background:' + CORES[i % CORES.length] + '"></i>' + esc(c) + ' · ' + (porCli[c] * 100 / total).toFixed(1).replace('.', ',') + '%</span>';
    });
    h += '</div></div></div>';
    h += '<div class="eh-sub">Dias por ano e por cliente</div><div class="eh-wrap"><table class="eh-tab"><thead><tr><th>Ano</th>';
    clis.forEach(function (c) { h += '<th class="num">' + esc(c) + '</th>'; });
    h += '<th class="num">Total</th></tr></thead><tbody>';
    anos.forEach(function (a) {
      var o = (t.dias_ano_cliente || {})[a] || {};
      h += '<tr><td>' + esc(a) + '</td>';
      clis.forEach(function (c) { h += '<td class="num">' + (o[c] ? fmt(o[c]) : '—') + '</td>'; });
      h += '<td class="num"><b>' + fmt(t.dias_ano[a]) + '</b></td></tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="eh-sub">Observações negativas (histórico)</div>';
    if (!(t.n_negativos > 0)) h += '<div class="eh-msg">Nenhuma observação negativa registrada.</div>';
    else if (!verNeg) h += '<div class="eh-msg">Há ' + t.n_negativos + ' observação(ões) registrada(s). O detalhe é visível só para ADMIN e EDITOR.</div>';
    else {
      h += '<div class="eh-wrap"><table class="eh-tab"><thead><tr><th>Data</th><th>Parque</th><th>Motivo / observação</th></tr></thead><tbody>';
      t.negativos.forEach(function (n) { h += '<tr><td style="white-space:nowrap">' + esc(n.data) + '</td><td>' + esc(n.parque) + '</td><td>' + esc(n.motivo) + '</td></tr>'; });
      h += '</tbody></table></div>';
    }
    return h;
  }

  function mostrar(lista, verNeg) {
    var res = $('#ehRes'), sug = $('#ehSug');
    sug.innerHTML = '';
    if (!lista.length) { res.innerHTML = '<div class="eh-msg">Nenhum técnico encontrado com esse nome ou matrícula.</div>'; return; }
    if (lista.length > 1) {
      lista.forEach(function (t, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'eh-chip' + (i === 0 ? ' on' : '');
        b.textContent = t.nome + ' · MAT ' + (t.mats || [t.mat]).join('/');
        b.addEventListener('click', function () {
          [].forEach.call(sug.children, function (x) { x.classList.remove('on'); });
          b.classList.add('on');
          res.innerHTML = renderTecnico(t, verNeg);
        });
        sug.appendChild(b);
      });
    }
    res.innerHTML = renderTecnico(lista[0], verNeg);
  }

  function buscar(q) {
    q = String(q || '').trim();
    var res = $('#ehRes'), sug = $('#ehSug');
    if (q.length < 2 && !/^\d+$/.test(q)) { res.innerHTML = ''; sug.innerHTML = ''; return; }
    var id = ++PEDIDO;
    res.innerHTML = '<div class="eh-msg">Buscando…</div>';
    post({ modo: 'historico', q: q }).then(function (r) {
      if (id !== PEDIDO) return;
      if (negado(r)) { res.innerHTML = '<div class="eh-msg">Seu perfil não tem acesso ao histórico dos técnicos.</div>'; return; }
      if (r.vazio) { res.innerHTML = '<div class="eh-msg">Histórico ainda não carregado.</div>'; return; }
      CLI = r.clientes || CLI; GERADO = r.gerado || GERADO; notaFonte();
      mostrar(r.tecnicos || [], !!r.verNegativos);
    }).catch(function () { if (id === PEDIDO) res.innerHTML = '<div class="eh-msg">Não foi possível consultar agora. Tente de novo em instantes.</div>'; });
  }

  function notaFonte() {
    var el = $('#ehNota');
    if (el && GERADO) el.textContent = 'Fonte: Diário de Bordo (mobilizações e desmobilizações) · dados de ' + (dataBr(GERADO) || GERADO) + '.';
  }

  function tabelaRank(lista, titulo) {
    var h = '<div><div class="eh-sub">' + titulo + '</div><div class="eh-wrap"><table class="eh-tab"><thead><tr><th>Pos.</th><th>Técnico</th><th>IRATA</th><th class="num">Dias</th></tr></thead><tbody>';
    lista.forEach(function (t, i) {
      h += '<tr data-mat="' + esc(t.mat) + '"><td>' + (i + 1) + '</td><td>' + esc(t.nome) + '</td><td>' + esc(t.classificacao || '—') + '</td><td class="num"><b>' + fmt(t.dias_total) + '</b></td></tr>';
    });
    return h + '</tbody></table></div></div>';
  }

  function ranking() {
    var box = $('#ehRankBox');
    post({ modo: 'historico', ranking: true }).then(function (r) {
      if (negado(r)) { box.className = 'eh-msg'; box.textContent = 'Seu perfil não tem acesso ao ranking.'; return; }
      if (r.vazio || !r.ranking) { box.textContent = 'Histórico ainda não carregado.'; return; }
      GERADO = r.gerado || GERADO; notaFonte();
      var rk = r.ranking.filter(function (t) { return t.dias_total > 0; });
      var n12 = rk.filter(function (t) { return t.classificacao === 'N1' || t.classificacao === 'N2'; }).sort(function (a, b) { return b.dias_total - a.dias_total; }).slice(0, 20);
      var n3 = rk.filter(function (t) { return t.classificacao === 'N3'; }).sort(function (a, b) { return b.dias_total - a.dias_total; }).slice(0, 5);
      box.className = 'eh-rank';
      box.innerHTML = tabelaRank(n12, 'Top 20 · técnicos N1/N2') + tabelaRank(n3, 'Top 5 · técnicos N3');
      box.addEventListener('click', function (e) {
        var tr = e.target.closest ? e.target.closest('tr[data-mat]') : null;
        if (!tr) return;
        var inp = $('#ehIn');
        inp.value = tr.getAttribute('data-mat');
        buscar(inp.value);
        $('#ehBusca').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }).catch(function () { box.textContent = 'Não foi possível carregar o ranking agora.'; });
  }

  function iniciar() {
    if (!window.EWAuth || !montarCards()) return;
    injetarCss();
    var inp = $('#ehIn'), t = null;
    inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { buscar(inp.value); }, 350); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(t); buscar(inp.value); } });
    ranking();
    setTimeout(renumerar, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
