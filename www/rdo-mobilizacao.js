/* rdo-mobilizacao.js - 30/12/2026: faixa "Mobilização" nos cards dos Blocos 2 e 3 da Reunião Diária.
 * v1.31.0: o projeto passa sozinho do Bloco 3 para o 2 quando sai da Documentação/EHS na Mobilização (quem move é o
 * portal). No Bloco 3 a faixa mostra as etapas até ali; no Bloco 2, as demais partes, item a item, e o botão que abre o card.
 * Mostra o que a Mobilização de Equipes (Portal Administrativo) já concluiu, o que falta por setor e o que foi
 * pedido (REQ de material e troca de técnico). A faixa é só leitura: nada é gravado na planilha da Reunião.
 * v1.32.0: mudou a equipe ou os projetos aqui, avisa o portal, que lê a Reunião e atualiza a Mobilização em cerca de 1 minuto.
 * Fonte: GET ?acao=mobAndamento do /exec do portal (sem nomes nem matrículas). Casa pelo ParkID do projeto.
 * NOVO = concluído ou pedido desde o último dia útil. Portal sem resposta: fica a última leitura, ou o card como antes.
 * Para desligar: remova o <script src="rdo-mobilizacao.js"> da página. */
(function () {
  'use strict';
  if (window.__rdoMob) return; window.__rdoMob = true;
  var URL_PORTAL = 'https://script.google.com/macros/s/AKfycbyIT6qWi8CXQog8eQ6EHg65_CDVc1JPevbCGUj9wziNuhHDhyWXmOXvk-9shPrNwuxe/exec';
  var URL_CARD = 'https://extremewind-ferramentas-de-campo.github.io/administrativo/modulos/mobilizacao.html#mob-';
  var INTERVALO = 120000, ESPERA_AVISO = 15000;
  var blocos = ['b2', 'b3'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var etapas = [], porta = 0, porParque = {}, gerado = '', lidoEm = 0, agendado = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function dia(em) { var m = /^\d{4}-(\d{2})-(\d{2})/.exec(em || ''); return m ? m[2] + '/' + m[1] : ''; }
  function ultimoDiaUtil() {
    var d = new Date();
    do { d.setDate(d.getDate() - 1); } while (d.getDay() === 0 || d.getDay() === 6);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function novo(em) { return em && em.slice(0, 10) >= ultimoDiaUtil() ? '<em>NOVO</em>' : ''; }

  function etapaHtml(m, nome, i) {
    var feita = i < m.etapa, atual = i === m.etapa, em = feita ? m.concluidas[i] : '';
    var dica = feita ? nome + ' concluída' + (em ? ' em ' + dia(em) : '') : atual ? 'Etapa atual, desde ' + dia(m.desde) : 'Ainda não começou';
    return '<li class="' + (feita ? 'ok' : atual ? 'atual' : '') + '" title="' + esc(dica) + '">' + (feita ? '✓ ' : '') + esc(nome) +
      (em ? ' <small>' + dia(em) + '</small>' + novo(em) : '') + '</li>';
  }
  function pedidoHtml(p) {
    return '<span class="ped">' + (p.tipo === 'TROCA' ? 'Troca de técnico pedida: <b>' : 'Material pedido: <b>') + esc(p.codigo) + '</b>' +
      (dia(p.em) ? ' em ' + dia(p.em) : '') + ', ' + esc(p.situacao) + novo(p.em) + '</span>';
  }
  function parteHtml(p, i, m) {
    var n = porta + i, feita = n < m.etapa;
    return '<section class="' + (feita ? 'ok' : n === m.etapa ? 'atual' : '') + '"><h4>' + (feita ? '✓ ' : '') + esc(p.etapa) +
      (feita && m.concluidas[n] ? ' <small>' + dia(m.concluidas[n]) + '</small>' + novo(m.concluidas[n]) : '') + '</h4>' +
      p.itens.map(function (it) {
        var ok = it.total > 0 && it.ok >= it.total;
        return '<div class="' + (it.bloqueados ? 'blo' : ok ? 'sim' : '') + '"><span>' + esc(it.nome) + '</span><b>' +
          (it.bloqueados ? Number(it.bloqueados) + ' bloqueado' + (it.bloqueados > 1 ? 's' : '') : ok ? '✓ ' + esc(it.texto || '') : it.total > 1 ? Number(it.ok) + ' de ' + Number(it.total) : 'falta') + '</b></div>';
      }).join('') + '</section>';
  }
  function etapasHtml(m) {
    var ate = m.partes && m.partes.length ? 0 : porta || etapas.length;   /* antes da porta: só as etapas do Bloco 3 */
    return ate ? '<ol>' + etapas.slice(0, ate).map(function (nome, i) { return etapaHtml(m, nome, i); }).join('') + '</ol>'
      : '<span>' + esc(etapas[porta - 1]) + ' concluída' + (m.concluidas[porta - 1] ? ' em ' + dia(m.concluidas[porta - 1]) : '') + '</span>';
  }
  function faixaHtml(m) {
    var falta = m.faltam.map(function (f) { return esc(f.setor) + ' <b>' + Number(f.total) + '</b>'; }).join(' · ');
    return '<div class="l1"><strong>Mobilização <small>' + esc(m.codigo) + '</small></strong>' + etapasHtml(m) +
        (m.id ? '<a href="' + URL_CARD + Number(m.id) + '" target="_blank" rel="noopener">Abrir na Mobilização</a>' : '') + '</div>' +
      (m.partes && m.partes.length ? '<div class="partes">' + m.partes.map(function (p, i) { return parteHtml(p, i, m); }).join('') + '</div>' : '') +
      '<div class="l2">' +
        (falta ? '<span>Falta marcar: ' + falta + '</span>' : '<span>Nada pendente até esta etapa</span>') +
        (m.bloqueios ? '<span class="blq">' + Number(m.bloqueios) + (m.bloqueios > 1 ? ' itens bloqueados' : ' item bloqueado') + '</span>' : '') +
        m.pedidos.map(pedidoHtml).join('') + '</div>';
  }

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '.rdmob{padding:8px 16px;border-bottom:1px solid var(--line);background:var(--panel);color:var(--text);font-size:12px;line-height:1.45}' +
      '.rdmob .l1,.rdmob .l2{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px}' +
      '.rdmob .l2{margin-top:6px;color:var(--muted)}.rdmob .l2 b{color:var(--text)}' +
      '.rdmob strong{font-size:12.5px}.rdmob small{font-weight:600;opacity:.8;font-size:11px}' +
      '.rdmob ol{display:flex;flex-wrap:wrap;gap:5px;list-style:none;margin:0;padding:0}' +
      '.rdmob li{border:1px solid var(--line);border-radius:999px;padding:2px 10px;color:var(--muted);white-space:nowrap}' +
      '.rdmob li.ok{background:rgba(46,155,87,.2);border-color:rgba(46,155,87,.6);color:var(--text)}' +
      '.rdmob li.atual{border:2px solid #3477C3;color:var(--text);font-weight:700}' +
      '.rdmob em{font-style:normal;font-weight:700;font-size:10px;background:#F2B84B;color:#1A2733;border-radius:4px;padding:1px 5px;margin-left:6px}' +
      '.rdmob a{margin-left:auto;color:var(--text);border:1px solid var(--line);border-radius:6px;padding:3px 10px;font-weight:700;text-decoration:none}' +
      '.rdmob .partes{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-top:8px}' +
      '.rdmob section{border:1px solid var(--line);border-radius:8px;padding:7px 10px}' +
      '.rdmob section.ok{border-color:rgba(46,155,87,.6)}.rdmob section.atual{border:2px solid #3477C3}' +
      '.rdmob h4{margin:0 0 4px;font-size:12.5px;font-weight:700;color:var(--text)}' +
      '.rdmob section div{display:flex;justify-content:space-between;gap:10px;color:var(--muted)}.rdmob section div b{white-space:nowrap}' +
      '.rdmob .sim b{color:#2E9B57}.rdmob .blo b{background:#B3261E;color:#fff;border-radius:4px;padding:0 6px}' +
      '.rdmob .blq{background:#B3261E;color:#fff;border-radius:4px;padding:1px 7px;font-weight:700}';
    document.head.appendChild(s);
  }

  /* O cronograma refaz o card inteiro a cada mudança; a faixa volta para depois do topo. */
  function pintar() {
    blocos.forEach(function (b) {
      b.querySelectorAll('.panel[data-parkid]').forEach(function (painel) {
        var m = porParque[painel.dataset.parkid], topo = painel.querySelector('.rdc .topo'), faixa = painel.querySelector('.rdmob');
        if (!m || !topo) { if (faixa) faixa.remove(); return; }
        if (faixa && faixa.__html === m.html && faixa.previousElementSibling === topo) return;
        if (faixa) faixa.remove();
        faixa = document.createElement('div');
        faixa.className = 'rdmob';
        faixa.title = 'Portal Administrativo > Mobilização de Equipes, lido às ' + gerado.slice(11);
        faixa.innerHTML = faixa.__html = m.html;
        topo.after(faixa);
      });
    });
  }
  function agendar() {
    if (agendado) return;
    agendado = requestAnimationFrame(function () { agendado = 0; pintar(); });
  }

  async function carregar() {
    if (document.hidden || Date.now() - lidoEm < INTERVALO || !blocos.some(function (b) { return b.offsetParent; })) return;
    lidoEm = Date.now();
    try {
      var j = await (await fetch(URL_PORTAL + '?acao=mobAndamento', { cache: 'no-store' })).json();
      if (!j || !j.ok || !Array.isArray(j.projetos)) throw new Error('resposta sem projetos');
      etapas = j.etapas; porta = Number(j.porta) || 0; gerado = String(j.gerado || '');
      var mapa = {};
      j.projetos.forEach(function (m) { m.html = faixaHtml(m); mapa[m.parkId] = m; });
      porParque = mapa;
      pintar();
    } catch (err) {
      console.error('Falha ao carregar o andamento da Mobilização (portal):', err);   /* mantém a leitura anterior */
    }
  }

  /* Junta as mudanças seguidas num aviso só. O portal ocupado, ou que acabou de ler, recebe outro aviso depois.
     Se tudo falhar, a leitura automática do portal (15 min) resolve. */
  var avisoEm = 0;
  function avisarPortal(tentativas) {
    clearTimeout(avisoEm);
    avisoEm = setTimeout(async function () {
      var j = null;
      try { j = await (await fetch(URL_PORTAL, { method: 'POST', body: JSON.stringify({ acao: 'mobAvisoRD' }) })).json(); }
      catch (err) { console.error('Falha ao avisar a Mobilização (portal):', err); }
      if (tentativas > 1 && (!j || !j.ok || j.pulou || j.ocupado)) avisarPortal(tentativas - 1);
      else lidoEm = 0;                                  /* a faixa busca o resultado */
    }, ESPERA_AVISO);
  }
  function mudaEquipe(p) {
    return p && ((p.action === 'updateCell' && ((p.sheet === 'RD_Equipe' && p.field === 'Val1') || (p.sheet === 'RD_Parques' && p.field === 'Bloco'))) ||
      (p.action === 'addRow' && (p.sheet === 'RD_Equipe' || p.sheet === 'RD_Parques')) || p.action === 'deletePark');
  }
  function vigiarGravacoes() {
    var orig = window.apiPost;
    if (typeof orig !== 'function') return;
    window.apiPost = function (payload) {
      var pr = orig.apply(this, arguments);
      if (mudaEquipe(payload)) Promise.resolve(pr).then(function (r) { if (r && r.ok !== false) avisarPortal(3); }, function () { /* quem gravou trata o erro */ });
      return pr;
    };
  }

  css();
  vigiarGravacoes();
  blocos.forEach(function (b) { new MutationObserver(agendar).observe(b, { childList: true, subtree: true }); });
  carregar();
  setInterval(carregar, 3000);   /* só pede ao portal com o Bloco 2 ou 3 na tela, e no máximo a cada 2 minutos */
})();
