/* Mini Currículos — Controle de Efetivo.
 * Os dados NÃO ficam neste arquivo nem no site: são buscados no servidor (Apps Script, ação onboardMiniCV) depois do login.
 * Regras: estadias seguidas no mesmo parque somem em uma (intervalo <=3 dias); <15 dias não entra;
 * projeto em andamento conta até hoje; só cursos válidos; experiência anterior vem da CTPS digital.
 * Serviço: RDO quando existe > regra fixa (Oitis/GE 2024) > catálogo do RH (neste navegador) > IRATA = Reparo Externo (Cordas)
 * > sem IRATA = Inspeção / Reparo Interno / Reparo Piso. Nunca mostra "a classificar". Sem CPF/telefone/e-mail/salário/ASO. */
(function () {
  var D = null, SERV = {}, podeEd = false, estado = 'nao', HOJE = new Date().toISOString().slice(0, 10), KEY = 'ew_minicv_tipos';
  var TIPOS = ['Reparo', 'Reparo Externo (Cordas)', 'Reparo + Tower Light (Cordas)', 'Reparo Interno', 'Reparo Piso', 'Inspeção', 'MCU', 'Misto'];
  var FIXO = { 'OITIS/PI|GE|2024': 'Reparo + Tower Light (Cordas)' };
  var tipos = {}; try { tipos = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(tipos)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dd(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }
  function br(d) { return d ? d.split('-').reverse().join('/') : ''; }
  function dur(d) { return d >= 60 ? Math.floor(d / 30) + ' meses' + (d % 30 >= 15 ? ' e meio' : '') : d + ' dias'; }
  function pk(p, c) { return (p + '|' + c).toUpperCase(); }
  function irata(t) { return /^N[123]$/i.test(t.nv || ''); }

  /* "Reparo (Cordas)" do RDO -> rótulo do currículo */
  function rdoRot(x) {
    var m = /^(Reparo|Inspeção|SBI|Vórtex) \((Cordas|Interno|Solo)\)$/.exec(x);
    if (!m) return x;
    if (m[1] === 'Reparo') return m[2] === 'Cordas' ? 'Reparo Externo (Cordas)' : m[2] === 'Interno' ? 'Reparo Interno' : 'Reparo Piso';
    return m[1] + ' (' + (m[2] === 'Solo' ? 'Piso' : m[2]) + ')';
  }

  function projetos(t) {
    var L = [];
    t.est.slice().sort(function (a, b) { return a[2] < b[2] ? -1 : 1; }).forEach(function (e) {
      var u = L[L.length - 1], fim = e[3] || HOJE;
      if (u && u.p === e[0] && u.c === e[1] && dd(u.fim, e[2]) <= 3) { if (fim > u.fim) u.fim = fim; e[4].forEach(function (s) { if (u.s.indexOf(s) < 0) u.s.push(s); }); if (!e[3]) u.on = true; }
      else L.push({ p: e[0], c: e[1], ini: e[2], fim: fim, on: !e[3], s: e[4].slice() });
    });
    L.forEach(function (x) { x.d = dd(x.ini, x.fim) + 1; });
    return L.filter(function (x) { return x.d >= 15; }).reverse();
  }
  function servico(x, t) {
    if (x.s.length) return x.s.join(' + ');
    var k = pk(x.p, x.c), sv = SERV[k + '|' + x.ini.slice(0, 4)] || SERV[k + '|'] || SERV[k + '|undefined'];
    if (sv) return sv;
    var f = FIXO[k + '|' + x.ini.slice(0, 4)]; if (f) return f;
    var m = tipos[k]; if (m) return m;
    return irata(t) ? 'Reparo Externo (Cordas)' : 'Inspeção / Reparo Interno / Reparo Piso';
  }
  function doc(t) {
    var P = projetos(t), CV = t.cur.filter(function (c) { return c[1] >= HOJE; });
    var h = '<div class="mc-doc"><h2>' + esc(t.n) + '</h2><div class="mc-sub">' + esc(t.fn || '') + (t.nv ? ' · ' + esc(t.nv) : '') + ' · Extreme Wind Blade Services</div>';
    h += '<h3>Projetos atendidos na Extreme Wind</h3>';
    if (!P.length) h += '<p class="mc-v">Sem projeto com 15 dias ou mais registrado.</p>';
    else h += '<table><tr><th>Projeto / Cliente</th><th>Período</th><th>Tempo</th><th>Serviço</th></tr>' + P.map(function (x) {
      return '<tr><td><b>' + esc(x.p) + '</b><br><small>' + esc(x.c) + '</small></td><td>' + br(x.ini) + ' – ' + (x.on ? 'em andamento' : br(x.fim)) + '</td><td>' + dur(x.d) + '</td><td>' + esc(servico(x, t)) + '</td></tr>';
    }).join('') + '</table>';
    h += '<h3>Cursos e certificações válidos</h3>';
    h += CV.length ? '<ul>' + CV.map(function (c) { return '<li>' + esc(c[0]) + ' <small>(válido até ' + br(c[1]) + ')</small></li>'; }).join('') + '</ul>' : '<p class="mc-v">Nenhum registrado como válido.</p>';
    h += '<h3>Experiência anterior <small>(CTPS digital)</small></h3>';
    h += t.ant.length ? '<ul>' + t.ant.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '<p class="mc-v">Sem experiência anterior registrada.</p>';
    return h + '</div>';
  }

  var css = '#mc-btn{display:block;width:100%;margin:14px 0;padding:22px;font:700 20px Montserrat,Arial;letter-spacing:.5px;color:#fff;background:linear-gradient(135deg,#055384,#3477C3);border:1px solid #9CC7E8;border-radius:12px;cursor:pointer}#mc-btn:hover{filter:brightness(1.12)}#mc-btn small{display:block;font:400 12px "Open Sans",Arial;opacity:.85;margin-top:4px}' +
    '#mc-ov{position:fixed;inset:0;background:#03456Fee;z-index:99999;display:none;overflow:auto;color:#E1EEF6;font:14px "Open Sans",Arial}#mc-ov.on{display:block}.mc-w{max-width:1100px;margin:0 auto;padding:18px}' +
    '.mc-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.mc-top h1{flex:1;margin:0;font:700 22px Montserrat,Arial}.mc-b{background:#3477C3;color:#fff;border:0;border-radius:8px;padding:9px 14px;cursor:pointer;font-weight:600}.mc-b.g{background:#4A6791}' +
    '.mc-g{display:grid;grid-template-columns:300px 1fr;gap:16px;margin-top:14px}@media(max-width:800px){.mc-g{grid-template-columns:1fr}}' +
    '#mc-q{width:100%;padding:9px;border-radius:8px;border:1px solid #4A6791;background:#055384;color:#fff;box-sizing:border-box}#mc-l{margin-top:8px;max-height:70vh;overflow:auto}#mc-l div{padding:8px 10px;border-radius:6px;cursor:pointer}#mc-l div:hover,#mc-l .s{background:#055384}#mc-l small{display:block;color:#9CC7E8}' +
    '.mc-doc{background:#fff;color:#1a2a3a;padding:26px;border-radius:10px}.mc-doc h2{margin:0;color:#055384;font:700 22px Montserrat,Arial}.mc-sub{color:#4A6791;margin-bottom:6px}.mc-doc h3{color:#055384;border-bottom:2px solid #9CC7E8;padding-bottom:3px;margin-top:20px;font:700 14px Montserrat,Arial}.mc-doc table{width:100%;border-collapse:collapse}.mc-doc th{background:#E1EEF6;text-align:left}.mc-doc th,.mc-doc td{padding:6px 8px;border-bottom:1px solid #E1EEF6;vertical-align:top}.mc-v{color:#667}' +
    '.mc-cat{background:#055384;border-radius:10px;padding:14px}.mc-cat table{width:100%;border-collapse:collapse}.mc-cat td{padding:5px;border-bottom:1px solid #4A6791}.mc-cat select{background:#03456F;color:#fff;border:1px solid #4A6791;border-radius:6px;padding:4px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ov = document.createElement('div'); ov.id = 'mc-ov';
  ov.innerHTML = '<div class="mc-w"><div class="mc-top"><h1>Mini Currículos</h1><button class="mc-b g" id="mc-tcat">Ajustar serviço dos projetos</button><button class="mc-b" id="mc-pdf">Gerar PDF / Imprimir</button><button class="mc-b g" id="mc-x">Fechar</button></div>' +
    '<div class="mc-g"><div><input id="mc-q" placeholder="Buscar técnico..."><div id="mc-l"></div></div><div id="mc-r"></div></div></div>';
  var cur = null, modo = 'doc';
  function lista() {
    var q = document.getElementById('mc-q').value.toUpperCase(), l = document.getElementById('mc-l');
    if (estado !== 'ok') { l.innerHTML = '<div style="cursor:default">' + (estado === 'carregando' ? 'Carregando…' : estado === 'negado' ? 'Seu perfil não tem acesso.' : estado === 'semtoken' ? 'Entre no portal para ver os mini currículos.' : 'Não foi possível carregar. Entre de novo e tente outra vez.') + '</div>'; return; }
    l.innerHTML = D.filter(function (t) { return t.n.indexOf(q) >= 0; }).map(function (t) { return '<div data-m="' + esc(t.m) + '" class="' + (cur && cur.m === t.m ? 's' : '') + '">' + esc(t.n) + '<small>' + esc(t.fn || '') + ' · ' + projetos(t).length + ' projetos</small></div>'; }).join('');
  }
  function render() {
    var r = document.getElementById('mc-r');
    if (estado !== 'ok') { r.innerHTML = ''; return; }
    if (modo === 'cat') {
      var M = {}; D.forEach(function (t) { projetos(t).forEach(function (x) { var k = pk(x.p, x.c); if (!M[k]) M[k] = { p: x.p, c: x.c, rdo: !!x.s.length }; else if (x.s.length) M[k].rdo = true; }); });
      var ks = Object.keys(M).sort();
      r.innerHTML = '<div class="mc-cat"><p>Serviço usado quando o RDO não informa. Sem ajuste, vale a regra padrão (IRATA = Reparo Externo em cordas). ' + (podeEd ? 'Salvo no servidor: vale para todos.' : 'Somente quem edita o Onboard pode alterar.') + '</p><table>' + ks.map(function (k) { var m = M[k]; return '<tr><td>' + esc(m.p) + '<br><small>' + esc(m.c) + '</small></td><td><select data-k="' + esc(k) + '"' + (podeEd ? '' : ' disabled') + '><option value="">— padrão —</option>' + TIPOS.map(function (t) { return '<option' + ((SERV[k + '|'] || tipos[k]) === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></td><td>' + (m.rdo ? '<small>tem RDO</small>' : '') + '</td></tr>'; }).join('') + '</table></div>';
    } else r.innerHTML = cur ? doc(cur) : '<p style="padding:30px;color:#9CC7E8">Escolha um técnico na lista.</p>';
  }
  document.body.appendChild(ov);

  /* O HTML do Efetivo é regenerado por automação e pode não trazer o ew-auth.js: carrega aqui, se faltar. */
  function comAuth(cb) {
    if (window.EWAuth) return cb();
    var s = document.createElement('script'); s.src = 'ew-auth.js?v=20261217';
    s.onload = cb; s.onerror = cb; document.head.appendChild(s);
  }
  function carregar() {
    if (estado === 'carregando' || estado === 'ok') return;
    estado = 'carregando'; lista();
    comAuth(carregar2);
  }
  function carregar2() {
    if (!window.EWAuth || !window.EWAuth.token()) { estado = 'semtoken'; lista(); return; }
    window.EWAuth.post({ action: 'onboardMiniCV' }).then(function (r) {
      if (!r || !r.ok) { estado = r && r.motivo === 'NEGADO' ? 'negado' : 'erro'; lista(); return; }
      var M = {};
      (r.tecnicos || []).forEach(function (x) { M[x[0]] = { m: x[0], n: x[1], nv: x[2] || '', fn: x[3] || '', st: x[4] || '', cur: [], est: [], ant: [] }; });
      (r.anterior || []).forEach(function (x) { var t = M[x[0]]; if (t) t.ant.push((x[1] || '?') + (x[2] ? ' · ' + x[2] : '') + ' · ' + (x[3] || '?') + ' a ' + (x[4] || 'atual')); });
      (r.cursos || []).forEach(function (x) { var t = M[x[0]]; if (t) t.cur.push([x[1], x[2]]); });
      (r.servicos || []).forEach(function (x) { SERV[x[0] + '|' + x[1]] = x[2]; }); podeEd = r.podeEditar === true;
      (r.estadias || []).forEach(function (x) { var t = M[x[0]]; if (t) t.est.push([x[1], x[2], x[3], x[4], (x[5] || '').split(' + ').filter(Boolean).map(rdoRot)]); });
      D = Object.keys(M).map(function (k) { return M[k]; }).sort(function (a, b) { return a.n.localeCompare(b.n, 'pt-BR'); });
      estado = 'ok'; lista(); render();
    }).catch(function () { estado = 'erro'; lista(); });
  }

  ov.addEventListener('click', function (e) {
    var d = e.target.closest('#mc-l div[data-m]'); if (d && D) { cur = D.filter(function (t) { return t.m === d.dataset.m; })[0]; modo = 'doc'; lista(); render(); }
    if (e.target.id === 'mc-x') ov.classList.remove('on');
    if (e.target.id === 'mc-tcat') { modo = modo === 'cat' ? 'doc' : 'cat'; render(); }
    if (e.target.id === 'mc-pdf') {
      if (!cur) return alert('Escolha um técnico.');
      var w = window.open('', '_blank'); if (!w) return alert('Libere pop-ups para gerar o PDF.');
      w.document.write('<html><head><meta charset="utf-8"><title>Mini Currículo - ' + esc(cur.n) + '</title><style>body{font:13px Arial;margin:24px}' + css.match(/\.mc-doc[^}]*}/g).join('').replace(/padding:26px;border-radius:10px/, 'padding:0') + '</style></head><body>' + doc(cur) + '</body></html>'); w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
    }
  });
  ov.addEventListener('change', function (e) {
    var k = e.target.dataset && e.target.dataset.k; if (!k || !podeEd) return;
    var v = e.target.value; e.target.disabled = true;
    window.EWAuth.post({ action: 'onboardMiniCVServico', chave: k, ano: '', servico: v }).then(function (r) {
      e.target.disabled = false;
      if (r && r.ok) { if (v) SERV[k + '|'] = v; else delete SERV[k + '|']; delete tipos[k]; save(); }
      else { alert('Não foi possível salvar o serviço (sem permissão ou sessão vencida).'); render(); }
    }).catch(function () { e.target.disabled = false; alert('Sem conexão com o servidor.'); render(); });
  });
  ov.addEventListener('input', function (e) { if (e.target.id === 'mc-q') lista(); });

  var b = document.createElement('button'); b.id = 'mc-btn'; b.innerHTML = 'MINI CURRÍCULOS<small>projetos, cursos válidos e experiência anterior · pronto para enviar a clientes</small>';
  b.onclick = function () { ov.classList.add('on'); carregar(); lista(); render(); };
  var tabs = document.querySelector('.tabs');
  if (tabs && tabs.parentNode) tabs.parentNode.insertBefore(b, tabs); else document.body.insertBefore(b, document.body.firstChild);
})();
