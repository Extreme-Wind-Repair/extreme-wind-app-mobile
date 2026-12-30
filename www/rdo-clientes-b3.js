/* rdo-clientes-b3.js - 30/12/2026: Bloco 3 (Aprovação de Documentações) em lista, agrupado por cliente.
   Ordem: GE, Siemens, Nordex, outros fabricantes. Em cada cliente, primeiro as trocas e os técnicos soltos, depois os projetos na ordem de sempre.
   Técnico solto em aprovação em mais de um cliente fica num grupo próprio, no fim.
   Muda a ordem dos cards na página, então o cronômetro e a reunião guardada seguem a mesma ordem.
   O topoTec do rdo-substituir.js, que levava todas as trocas para o topo, deixa o Bloco 3 com este arquivo e continua valendo nos outros blocos.
   Para desligar: tirar a linha do <script> na dashboard-reuniao-diaria.html; volta a ordem antiga. */
(function () {
  'use strict';
  var b3 = document.getElementById('b3');
  if (!b3) return;
  var ORDEM = ['GE', 'SIEMENS', 'NORDEX'], VARIOS = '~VARIOS', SEM = '~SEM';
  var NOMES = {}; NOMES[VARIOS] = 'Mais de um cliente'; NOMES[SEM] = 'Sem cliente';

  var css = document.createElement('style');
  css.textContent =
    '.ew-cli{display:flex;align-items:center;gap:12px;margin:26px 0 12px;padding:0 0 8px;border-bottom:3px solid var(--brand,#00679A);font:800 20px Montserrat,Arial,sans-serif;color:inherit}' +
    '.ew-cli:first-child{margin-top:4px}' +
    '.ew-cli img{height:32px;width:auto;max-width:90px;border-radius:5px;background:#fff}' +
    '.ew-cli span{font-size:15px;font-weight:600;opacity:.8}';
  document.head.appendChild(css);

  function chave(v) { return String(v || '').trim().toUpperCase(); }
  function solto(id) { return /^b3-(tec|troca)-/.test(String(id || '')); }
  function clienteDo(p) {
    if (!p) return SEM;
    if (chave(p.Fabricante)) return chave(p.Fabricante);
    try {   /* o técnico solto guarda os clientes no cronograma */
      var c = JSON.parse(p.Cronograma || '{}');
      if (c.tipo === 'tec-todos' && c.clis && c.clis.length) return c.clis.length === 1 ? chave(c.clis[0]) : VARIOS;
    } catch (e) { }
    return SEM;
  }
  function posicao(k) { var i = ORDEM.indexOf(k); return i >= 0 ? i : (k === SEM ? 99 : k === VARIOS ? 98 : 50); }

  function titulo(k, n) {
    var L = typeof LOGOS !== 'undefined' ? LOGOS : {}, nome = Object.keys(L).find(function (x) { return chave(x) === k; });
    var h = document.createElement('h2');
    h.className = 'ew-cli';
    h.dataset.cli = k + '|' + n;
    if (nome) { var i = document.createElement('img'); i.src = L[nome]; i.alt = ''; h.appendChild(i); }
    h.appendChild(document.createTextNode(nome || NOMES[k] || k));
    var s = document.createElement('span'); s.textContent = '(' + n + ')'; h.appendChild(s);
    return h;
  }

  function ordenar() {
    var porId = {}, grupos = {}, filhos = Array.prototype.slice.call(b3.children);
    ((typeof DATA !== 'undefined' && DATA && DATA.parques) || []).forEach(function (p) { porId[p.ParkID] = p; });
    filhos.forEach(function (e) {
      if (!e.matches('.panel[data-parkid]')) return;
      var k = clienteDo(porId[e.dataset.parkid]), g = grupos[k] = grupos[k] || { soltos: [], projetos: [] };
      (solto(e.dataset.parkid) ? g.soltos : g.projetos).push(e);
    });
    var certo = [];
    Object.keys(grupos).sort(function (a, b) { return posicao(a) - posicao(b) || a.localeCompare(b); }).forEach(function (k) {
      var c = grupos[k].soltos.concat(grupos[k].projetos), id = k + '|' + c.length;
      certo.push(filhos.find(function (e) { return e.className === 'ew-cli' && e.dataset.cli === id; }) || titulo(k, c.length));
      certo = certo.concat(c);
    });
    filhos.forEach(function (e) { if (e.className === 'ew-cli' && certo.indexOf(e) < 0) e.remove(); });
    /* só mexe no que está fora do lugar: não tira o foco de quem está digitando num card */
    var ref = b3.firstElementChild;
    certo.forEach(function (e) {
      if (e === ref) ref = ref.nextElementSibling;
      else b3.insertBefore(e, ref);
    });
  }
  window.ewB3PorCliente = ordenar;

  b3.addEventListener('change', function (ev) {
    if (!ev.target.matches('[data-field="Fabricante"]')) return;
    var e = ev.target.closest('.panel[data-parkid]');
    setTimeout(function () { ordenar(); e.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 0);
  });
  new MutationObserver(ordenar).observe(b3, { childList: true });
  ordenar();
})();
