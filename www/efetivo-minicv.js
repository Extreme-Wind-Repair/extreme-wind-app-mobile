/* Mini Currículos — Controle de Efetivo. Dados: efetivo-minicv-dados.js (gerado de _scripts/minicv_gerar.py).
 * Regras: estadias seguidas no mesmo parque somem em uma (intervalo <=3 dias); <30 dias não entra;
 * projeto em andamento conta até hoje; só cursos válidos; experiência anterior = declarada (não verificada).
 * Sem CPF/telefone/e-mail/salário/ASO. Tipo de serviço: RDO quando existe; senão classificado pelo RH (salvo neste navegador). */
(function () {
  if (typeof MINICV_DATA === 'undefined') return;
  var D = MINICV_DATA.tecnicos, HOJE = new Date().toISOString().slice(0, 10), KEY = 'ew_minicv_tipos';
  var TIPOS = ['Reparo', 'Inspeção', 'MCU', 'Misto'];
  var tipos = {}; try { tipos = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(tipos)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dd(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }
  function br(d) { return d ? d.split('-').reverse().join('/') : ''; }
  function dur(d) { return d >= 60 ? Math.floor(d / 30) + ' meses' + (d % 30 >= 15 ? ' e meio' : '') : d + ' dias'; }
  function pk(p, c) { return (p + '|' + c).toUpperCase(); }

  function projetos(t) {
    var L = [];
    t.est.slice().sort(function (a, b) { return a[2] < b[2] ? -1 : 1; }).forEach(function (e) {
      var u = L[L.length - 1], fim = e[3] || HOJE;
      if (u && u.p === e[0] && u.c === e[1] && dd(u.fim, e[2]) <= 3) { if (fim > u.fim) u.fim = fim; e[4].forEach(function (s) { if (u.s.indexOf(s) < 0) u.s.push(s); }); if (!e[3]) u.on = true; }
      else L.push({ p: e[0], c: e[1], ini: e[2], fim: fim, on: !e[3], s: e[4].slice() });
    });
    L.forEach(function (x) { x.d = dd(x.ini, x.fim) + 1; });
    return L.filter(function (x) { return x.d >= 30; }).reverse();
  }
  function servico(x) {
    if (x.s.length) return { t: x.s.join(' + '), f: 'RDO' };
    var m = tipos[pk(x.p, x.c)]; return m ? { t: m, f: 'RH' } : { t: '', f: '' };
  }
  function doc(t, p) {
    var P = projetos(t), h = '<div class="mc-doc"><h2>' + esc(t.n) + '</h2><div class="mc-sub">' + esc(t.fn || '') + (t.nv ? ' · ' + esc(t.nv) : '') + ' · Extreme Wind Blade Services</div>';
    h += '<h3>Projetos atendidos na Extreme Wind</h3>';
    if (!P.length) h += '<p class="mc-v">Sem projeto com 30 dias ou mais registrado.</p>';
    else h += '<table><tr><th>Projeto / Cliente</th><th>Período</th><th>Tempo</th><th>Serviço</th></tr>' + P.map(function (x) {
      var s = servico(x); return '<tr><td><b>' + esc(x.p) + '</b><br><small>' + esc(x.c) + '</small></td><td>' + br(x.ini) + ' – ' + (x.on ? 'em andamento' : br(x.fim)) + '</td><td>' + dur(x.d) + '</td><td>' + (s.t ? esc(s.t) : '<span class="mc-na">a classificar</span>') + '</td></tr>';
    }).join('') + '</table>';
    h += '<h3>Cursos e certificações válidos</h3>';
    h += t.cur.length ? '<ul>' + t.cur.map(function (c) { return '<li>' + esc(c[0]) + ' <small>(válido até ' + br(c[1]) + ')</small></li>'; }).join('') + '</ul>' : '<p class="mc-v">Nenhum registrado como válido.</p>';
    var a = t.ant || {}, has = a.fn || a.rep || a.oem;
    h += '<h3>Experiência anterior <small>(declarada no currículo, não verificada)</small></h3>';
    h += has ? '<ul>' + (a.fn && a.fn !== 'OUTRA' ? '<li>Função anterior: ' + esc(a.fn) + '</li>' : '') + (a.rep ? '<li>Experiência em reparo: ' + esc(a.rep) + ' meses</li>' : '') + (a.oem ? '<li>Fabricantes/pás: ' + esc(a.oem) + '</li>' : '') + '</ul>' : '<p class="mc-v">Não informada.</p>';
    return h + '</div>';
  }

  var css = '#mc-btn{display:block;width:100%;margin:14px 0;padding:22px;font:700 20px Montserrat,Arial;letter-spacing:.5px;color:#fff;background:linear-gradient(135deg,#055384,#3477C3);border:1px solid #9CC7E8;border-radius:12px;cursor:pointer}#mc-btn:hover{filter:brightness(1.12)}#mc-btn small{display:block;font:400 12px "Open Sans",Arial;opacity:.85;margin-top:4px}' +
    '#mc-ov{position:fixed;inset:0;background:#03456Fee;z-index:99999;display:none;overflow:auto;color:#E1EEF6;font:14px "Open Sans",Arial}#mc-ov.on{display:block}.mc-w{max-width:1100px;margin:0 auto;padding:18px}' +
    '.mc-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.mc-top h1{flex:1;margin:0;font:700 22px Montserrat,Arial}.mc-b{background:#3477C3;color:#fff;border:0;border-radius:8px;padding:9px 14px;cursor:pointer;font-weight:600}.mc-b.g{background:#4A6791}' +
    '.mc-g{display:grid;grid-template-columns:300px 1fr;gap:16px;margin-top:14px}@media(max-width:800px){.mc-g{grid-template-columns:1fr}}' +
    '#mc-q{width:100%;padding:9px;border-radius:8px;border:1px solid #4A6791;background:#055384;color:#fff;box-sizing:border-box}#mc-l{margin-top:8px;max-height:70vh;overflow:auto}#mc-l div{padding:8px 10px;border-radius:6px;cursor:pointer}#mc-l div:hover,#mc-l .s{background:#055384}#mc-l small{display:block;color:#9CC7E8}' +
    '.mc-doc{background:#fff;color:#1a2a3a;padding:26px;border-radius:10px}.mc-doc h2{margin:0;color:#055384;font:700 22px Montserrat,Arial}.mc-sub{color:#4A6791;margin-bottom:6px}.mc-doc h3{color:#055384;border-bottom:2px solid #9CC7E8;padding-bottom:3px;margin-top:20px;font:700 14px Montserrat,Arial}.mc-doc table{width:100%;border-collapse:collapse}.mc-doc th{background:#E1EEF6;text-align:left}.mc-doc th,.mc-doc td{padding:6px 8px;border-bottom:1px solid #E1EEF6;vertical-align:top}.mc-na{color:#b45309}.mc-v{color:#667}' +
    '.mc-cat{background:#055384;border-radius:10px;padding:14px}.mc-cat table{width:100%;border-collapse:collapse}.mc-cat td{padding:5px;border-bottom:1px solid #4A6791}.mc-cat select{background:#03456F;color:#fff;border:1px solid #4A6791;border-radius:6px;padding:4px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ov = document.createElement('div'); ov.id = 'mc-ov';
  ov.innerHTML = '<div class="mc-w"><div class="mc-top"><h1>Mini Currículos</h1><button class="mc-b g" id="mc-tcat">Classificar serviço dos projetos</button><button class="mc-b" id="mc-pdf">Gerar PDF / Imprimir</button><button class="mc-b g" id="mc-x">Fechar</button></div>' +
    '<div class="mc-g"><div><input id="mc-q" placeholder="Buscar técnico..."><div id="mc-l"></div></div><div id="mc-r"></div></div></div>';
  var cur = null, modo = 'doc';
  function lista() {
    var q = document.getElementById('mc-q').value.toUpperCase();
    document.getElementById('mc-l').innerHTML = D.filter(function (t) { return t.n.indexOf(q) >= 0; }).map(function (t) { return '<div data-m="' + esc(t.m) + '" class="' + (cur && cur.m === t.m ? 's' : '') + '">' + esc(t.n) + '<small>' + esc(t.fn || '') + ' · ' + projetos(t).length + ' projetos</small></div>'; }).join('');
  }
  function render() {
    var r = document.getElementById('mc-r');
    if (modo === 'cat') {
      var M = {}; D.forEach(function (t) { projetos(t).forEach(function (x) { var k = pk(x.p, x.c); if (!M[k]) M[k] = { p: x.p, c: x.c, rdo: !!x.s.length }; else if (x.s.length) M[k].rdo = true; }); });
      var ks = Object.keys(M).sort();
      r.innerHTML = '<div class="mc-cat"><p>Tipo usado quando o RDO não informa. Salvo neste navegador (<b>ainda não compartilhado</b> entre computadores).</p><table>' + ks.map(function (k) { var m = M[k]; return '<tr><td>' + esc(m.p) + '<br><small>' + esc(m.c) + '</small></td><td><select data-k="' + esc(k) + '"><option value="">—</option>' + TIPOS.map(function (t) { return '<option' + (tipos[k] === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></td><td>' + (m.rdo ? '<small>tem RDO</small>' : '') + '</td></tr>'; }).join('') + '</table></div>';
    } else r.innerHTML = cur ? doc(cur) : '<p style="padding:30px;color:#9CC7E8">Escolha um técnico na lista.</p>';
  }
  document.body.appendChild(ov);
  ov.addEventListener('click', function (e) {
    var d = e.target.closest('#mc-l div'); if (d) { cur = D.filter(function (t) { return t.m === d.dataset.m; })[0]; modo = 'doc'; lista(); render(); }
    if (e.target.id === 'mc-x') ov.classList.remove('on');
    if (e.target.id === 'mc-tcat') { modo = modo === 'cat' ? 'doc' : 'cat'; render(); }
    if (e.target.id === 'mc-pdf') {
      if (!cur) return alert('Escolha um técnico.');
      var w = window.open('', '_blank'); if (!w) return alert('Libere pop-ups para gerar o PDF.');
      w.document.write('<html><head><meta charset="utf-8"><title>Mini Currículo - ' + esc(cur.n) + '</title><style>body{font:13px Arial;margin:24px}' + css.match(/\.mc-doc[^}]*}/g).join('').replace(/padding:26px;border-radius:10px/, 'padding:0') + '</style></head><body>' + doc(cur) + '</body></html>'); w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
    }
  });
  ov.addEventListener('change', function (e) { var k = e.target.dataset && e.target.dataset.k; if (k) { if (e.target.value) tipos[k] = e.target.value; else delete tipos[k]; save(); } });
  ov.addEventListener('input', function (e) { if (e.target.id === 'mc-q') lista(); });

  var b = document.createElement('button'); b.id = 'mc-btn'; b.innerHTML = 'MINI CURRÍCULOS<small>' + D.length + ' técnicos · projetos, cursos válidos e experiência anterior · pronto para enviar a clientes</small>';
  b.onclick = function () { ov.classList.add('on'); lista(); render(); };
  var tabs = document.querySelector('.tabs');
  if (tabs && tabs.parentNode) tabs.parentNode.insertBefore(b, tabs); else document.body.insertBefore(b, document.body.firstChild);
})();
