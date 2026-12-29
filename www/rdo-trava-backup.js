/* 29/12/2026 (Robson): TRAVA DO BACKUP - "Backups do projeto" so aceita tecnico da VAGAS (mesma regra do titular).
   Vazio e permitido (remover backup). O servidor tambem recusa (BACKUP_FORA_DA_VAGAS). */
(function () {
  if (window.__ewTravaBackup) return;
  window.__ewTravaBackup = 1;
  var LISTA = [], box = null, alvo = null, mudo = false, antes = new WeakMap();
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function nomeCel(v) { return norm(String(v || '').split(/\s[\u2014\u2013-]\s|\s\(/)[0]); }
  function lista() {
    if (window.__ewOfiLista && window.__ewOfiLista.length) LISTA = window.__ewOfiLista;
    return LISTA;
  }
  function carregar() {
    if (lista().length || !window.EWAuth || !EWAuth.post) return;
    EWAuth.post({ action: 'indicarEquipes', modo: 'nomesOficiais' }).then(function (j) {
      if (j && j.ok && Array.isArray(j.nomes) && j.nomes.length >= 50) { LISTA = j.nomes.map(function (x) { return [String(x[0]), String(x[1])]; }); marcar(); }
    }).catch(function () { });
  }
  function achar(t) { var k = nomeCel(t); return lista().filter(function (x) { return norm(x[1]) === k; })[0]; }
  /* nome curto ("FULANO SILVA N3") que aponta para UM unico tecnico */
  function parcial(t) {
    var ws = nomeCel(String(t || '').replace(/\(.*?\)/g, ' ').replace(/\bN ?[123]\b.*$/i, ' ')).split(' ').filter(Boolean);
    if (ws.length < 2) return null;
    var un = lista().filter(function (x) { var w = norm(x[1]).split(' '); return ws.every(function (p) { return w.some(function (q) { return q.indexOf(p) === 0; }); }); });
    return un.length === 1 ? un[0] : null;
  }
  function vazio(t) { t = String(t || '').trim(); return !t || t === '\u2014' || t === '-'; }
  function ehBackup(el) { return !!(el && el.matches && el.matches('.aprovados-box .ap-text')); }
  function aviso(msg) {
    var d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100000;background:#7a1f1f;color:#fff;padding:10px 16px;border-radius:8px;font:600 13px sans-serif;max-width:640px;box-shadow:0 6px 18px rgba(0,0,0,.45)';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 7000);
  }
  function fechar() { if (box) box.style.display = 'none'; }
  function escolher(nome) {
    var el = alvo; if (!el) return;
    mudo = true;
    el.textContent = nome;
    fechar();
    if (document.activeElement === el) el.blur(); else el.dispatchEvent(new Event('blur'));
    el.dispatchEvent(new Event('input'));
    mudo = false;
  }
  function sugerir(el) {
    var q = norm(el.textContent);
    if (q.length < 2 || !lista().length) { fechar(); return; }
    var ws = q.split(' ');
    var hits = LISTA.filter(function (x) { var n = norm(x[1]); return ws.every(function (w) { return n.indexOf(w) >= 0; }); }).slice(0, 8);
    if (!box) {
      box = document.createElement('div');
      box.style.cssText = 'position:fixed;z-index:99999;background:#0f2235;border:1px solid #2e7d5b;border-radius:6px;font:12px sans-serif;color:#fff;max-width:440px;box-shadow:0 6px 18px rgba(0,0,0,.45)';
      document.body.appendChild(box);
    }
    box.textContent = '';
    if (!hits.length) {
      var v = document.createElement('div');
      v.textContent = 'Nenhum t\u00e9cnico da VAGAS com esse nome.';
      v.style.cssText = 'padding:6px 10px;color:#ffb3b3';
      box.appendChild(v);
    }
    hits.forEach(function (x) {
      var it = document.createElement('div');
      it.textContent = x[0] + ' \u00b7 ' + x[1];
      it.style.cssText = 'padding:6px 10px;cursor:pointer;border-bottom:1px solid #1f3a52';
      it.addEventListener('mousedown', function (ev) { ev.preventDefault(); escolher(x[1]); });
      box.appendChild(it);
    });
    var r = el.getBoundingClientRect();
    box.style.left = Math.max(4, r.left) + 'px';
    box.style.top = (r.bottom + 4) + 'px';
    box.style.display = 'block';
    alvo = el;
  }
  function marcar() {
    if (!lista().length) return;
    document.querySelectorAll('.aprovados-box .ap-text').forEach(function (el) {
      if (el === document.activeElement) return;
      var fora = !vazio(el.textContent) && !achar(el.textContent) && !parcial(el.textContent);
      if (fora === el.classList.contains('ew-bkp-fora')) return;
      el.classList.toggle('ew-bkp-fora', fora);
      el.title = fora ? 'Nome fora da VAGAS ou incompleto: apague e escolha da lista.' : '';
    });
  }
  var st = document.createElement('style');
  st.textContent = '.aprovados-box .ap-name .ap-text.ew-bkp-fora{color:#ff5c5c !important;text-decoration:underline wavy #ff5c5c}';
  document.head.appendChild(st);
  document.addEventListener('focusin', function (e) { if (ehBackup(e.target)) { antes.set(e.target, e.target.textContent); carregar(); } }, true);
  document.addEventListener('input', function (e) { if (!mudo && ehBackup(e.target)) sugerir(e.target); }, true);
  document.addEventListener('blur', function (e) {
    var el = e.target;
    if (!ehBackup(el)) return;
    setTimeout(fechar, 150);
    var t = el.textContent;
    if (vazio(t)) return;
    if (antes.has(el) && antes.get(el) === t) return; /* nada mudou */
    if (achar(t)) { antes.set(el, t); return; }
    var un = parcial(t);
    if (un) { el.textContent = un[1]; antes.set(el, un[1]); return; }
    e.stopImmediatePropagation(); /* nao deixa a pagina gravar */
    el.textContent = antes.has(el) ? antes.get(el) : '';
    aviso(lista().length ? 'Backup s\u00f3 pode ser t\u00e9cnico da VAGAS: escolha um nome da lista.' : 'Lista da VAGAS ainda carregando. Tente de novo em alguns segundos.');
    carregar();
  }, true);
  setTimeout(carregar, 8000);
  setInterval(marcar, 3000);
})();
