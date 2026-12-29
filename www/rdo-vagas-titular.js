/* rdo-vagas-titular.js (v1.28.0, 29/12/2026, Robson)
   Status de quem deixou de ser titular. Arquivo separado de propósito: o rdo-equipes.js é recopiado do Dropbox
   a cada 10 min (tools/espelho_front.py) e qualquer ajuste feito nele no GitHub seria apagado.

   1) Aba "Vagas": mostra a lista "deixou de ser titular" que o servidor já calcula (statusListar -> sugestoes)
      e que nenhuma tela mostrava. Cada linha tem o status sugerido e um botão "Aplicar". Nada é aplicado sozinho.
   2) Troca manual de status: o freio do EWAuth (feito contra laços automáticos) não segura mais um clique de
      pessoa, e o motivo real da recusa aparece na tela no lugar de "Não salvou (falha)".
   3) RDVagasStatus.perguntar(): usado pelo "Substituir técnico" para pedir o novo status de quem sai.
   Para desligar tudo: remova a linha <script src="rdo-vagas-titular.js"> do dashboard-reuniao-diaria.html. */
(function () {
  'use strict';
  var CHAVE_SALVAR = 'indicarEquipes|statusSalvar';
  var MOTIVOS = {
    TENTE_MAIS_TARDE: 'o servidor está ocupado agora; tente de novo em alguns segundos',
    SEM_REDE: 'sem conexão com o servidor',
    RESPOSTA_INVALIDA: 'o servidor respondeu algo inesperado',
    ERRO_INTERNO: 'erro no servidor',
    SESSAO: 'sessão expirada; entre de novo no Painel'
  };
  var ult = { sug: [], tec: {}, opcoes: [], edita: false, em: 0 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function hoje() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); }

  /* texto legível para uma recusa sem "error" (o servidor às vezes só manda o código em "motivo") */
  function explicar(r) {
    if (!r || r.ok === true || r.error || r.motivo === 'NEGADO') return r;
    r.error = MOTIVOS[r.motivo] || (r.motivo ? 'servidor: ' + r.motivo : 'o servidor não respondeu');
    return r;
  }

  function salvarStatus(mat, status, motivo) {
    delete window.EWAuth._bloq[CHAVE_SALVAR];   // clique de pessoa: um pedido por clique, o freio não se aplica
    return window.EWAuth.post({ action: 'indicarEquipes', modo: 'statusSalvar', mat: String(mat), status: status, motivo: motivo }).then(function (r) {
      explicar(r);
      if (!r || r.ok !== true) throw new Error(r && r.motivo === 'NEGADO' ? 'sem permissão para alterar status' : (r && r.error) || 'o servidor não respondeu');
      return r;
    });
  }

  /* embrulha o EWAuth.post uma vez: guarda a última lista e trata as trocas manuais de status */
  function embrulhar() {
    var A = window.EWAuth;
    if (!A || !A.post || A.post._rdvt) return !!(A && A.post && A.post._rdvt);
    var orig = A.post;
    var novo = function (corpo) {
      var modo = corpo && corpo.action === 'indicarEquipes' ? corpo.modo : '';
      if (modo === 'statusSalvar') delete A._bloq[CHAVE_SALVAR];
      return orig.apply(A, arguments).then(function (r) {
        if (modo === 'statusSalvar') explicar(r);
        if (modo === 'statusListar' && r && r.ok === true && Array.isArray(r.tecnicos)) guardar(r);
        return r;
      });
    };
    novo._rdvt = true;
    A.post = novo;
    return true;
  }

  function guardar(r) {
    var tec = {};
    r.tecnicos.forEach(function (t) { tec[String(t[0])] = { mat: String(t[0]), nome: String(t[1] || ''), status: String(t[4] || ''), aloc: String(t[8] || '') }; });
    ult = { sug: Array.isArray(r.sugestoes) ? r.sugestoes : [], tec: tec, opcoes: r.opcoes || [], edita: !!r.pode_editar, em: Date.now() };
    setTimeout(desenharAviso, 0);   // depois que o rdo-equipes.js redesenhar a tabela
  }

  /* ---------- 1) aviso na aba Vagas ---------- */
  var CSS = '#rdvtAviso{margin:0 0 10px;border:1px solid #f0b429;background:#fff8e6;border-radius:8px;padding:8px 12px;font-size:13px;color:#1E2B38}' +
    '#rdvtAviso summary{cursor:pointer;font-weight:700}#rdvtAviso p{margin:6px 0;color:#5b6573}' +
    '#rdvtAviso table{width:100%;border-collapse:collapse;margin-top:6px}#rdvtAviso td,#rdvtAviso th{padding:4px 6px;border-bottom:1px solid #f3dfa8;text-align:left;vertical-align:middle}' +
    '#rdvtAviso th{font-size:11px;text-transform:uppercase;color:#7a6a3a}#rdvtAviso select,#rdvtAviso input{font-size:12.5px;padding:3px 5px;max-width:100%}' +
    '#rdvtAviso button{font:600 12px sans-serif;padding:4px 10px;border-radius:6px;border:1px solid #1d6f42;background:#1d6f42;color:#fff;cursor:pointer}#rdvtAviso button:disabled{opacity:.6;cursor:default}' +
    '#rdvtAviso .rdvt-err{color:#b42318;font-weight:600}#rdvtAviso .rdvt-ok{color:#1d6f42;font-weight:600}#rdvtAviso .rdvt-rdo{color:#b42318;font-size:11.5px}' +
    '.rdvt-ask{margin-top:10px;padding:10px;border:1px solid #f0b429;background:#fff8e6;border-radius:8px;text-align:left}.rdvt-ask select,.rdvt-ask input{width:100%;margin:4px 0 6px;padding:6px;font-size:13px;box-sizing:border-box}';
  function css() { if (document.getElementById('rdvtCss')) return; var s = document.createElement('style'); s.id = 'rdvtCss'; s.textContent = CSS; document.head.appendChild(s); }

  function opcoesHtml(lista, sel) { return lista.map(function (o) { return '<option' + (o === sel ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join(''); }

  function pendentes() {   // só o que ainda vale: o status de hoje continua igual ao que o servidor viu
    return ult.sug.filter(function (s) { var t = ult.tec[String(s.mat)]; return t && (!s.de || t.status === s.de) && t.status !== s.para; });
  }

  function desenharAviso() {
    var pg = document.getElementById('vagas'), res = pg && pg.querySelector('#rdoeqVRes');
    if (!res) return;
    var box = document.getElementById('rdvtAviso'), L = pendentes();
    if (!L.length) { if (box) box.remove(); return; }
    css();
    var aberto = box ? box.open : false;
    if (!box) { box = document.createElement('details'); box.id = 'rdvtAviso'; res.parentNode.insertBefore(box, res); }
    var ops = ult.opcoes.filter(function (o) { return o !== 'Desligado'; });   // Desligado apaga a linha da VAGAS: só pela tabela, com confirmação
    var h = '<summary>⚠ ' + L.length + ' técnico' + (L.length > 1 ? 's deixaram' : ' deixou') + ' de ser titular e continua' + (L.length > 1 ? 'm' : '') + ' com o status antigo</summary>' +
      '<p>O sistema põe o titular de projeto em "Aguardando convocação", mas não muda o status quando ele sai do projeto. Confira cada um e aplique o status certo. Nada muda sem o clique em "Aplicar".</p>' +
      '<table><thead><tr><th>Mat.</th><th>Técnico</th><th>Status hoje</th><th>Novo status</th><th>Motivo</th><th></th></tr></thead><tbody>';
    L.forEach(function (s) {
      var t = ult.tec[String(s.mat)], m = String(s.mat);
      h += '<tr data-rdvt="' + esc(m) + '"><td>' + esc(m) + '</td><td>' + esc(t.nome) + (t.aloc ? '<div class="rdvt-rdo">Ainda aparece no RDO: ' + esc(t.aloc) + '</div>' : '') + '</td><td>' + esc(t.status) + '</td>' +
        (ult.edita
          ? '<td><select data-k="s">' + opcoesHtml(ops, s.para) + '</select></td><td><input data-k="m" maxlength="200" value="' + esc('Deixou de ser titular (conferido em ' + hoje() + ')') + '"></td><td><button type="button" data-ap="' + esc(m) + '">Aplicar</button><div data-msg></div></td>'
          : '<td>' + esc(s.para) + '</td><td>' + esc(s.motivo || '') + '</td><td><small>Somente consulta</small></td>') + '</tr>';
    });
    box.innerHTML = h + '</tbody></table>';
    box.open = aberto;
    box.onclick = function (e) {
      var b = e.target.closest ? e.target.closest('button[data-ap]') : null; if (!b) return;
      var tr = b.closest('tr'), msg = tr.querySelector('[data-msg]'), mat = b.getAttribute('data-ap');
      var st = tr.querySelector('select').value, mo = tr.querySelector('input').value;
      b.disabled = true; msg.className = ''; msg.textContent = 'Salvando…';
      salvarStatus(mat, st, mo).then(function (r) {
        msg.className = 'rdvt-ok'; msg.textContent = 'Salvo ✓';
        if (ult.tec[mat]) ult.tec[mat].status = r.status || st;
        var vt = document.querySelector('.rdoeq-vtab');
        setTimeout(function () { if (vt) vt.click(); else desenharAviso(); }, 900);   // recarrega a tabela e o aviso
      }).catch(function (er) { b.disabled = false; msg.className = 'rdvt-err'; msg.textContent = 'Não salvou: ' + er.message; });
    };
  }

  /* ---------- 3) pergunta para o "Substituir técnico" ---------- */
  var SUGERE = { 'Indisponibilidade do técnico': 'Indisponível', 'Convocado para outro Projeto Extreme': '', 'Desligamento': '' };
  function acharTecnico(nome) {
    var n = norm(String(nome || '').replace(/^\s*\d+\s*[·-]\s*/, '').split(/\s[—–-]\s|\s\(/)[0]), mm = /^\s*(\d+)\s*[·-]/.exec(String(nome || ''));
    if (mm && ult.tec[mm[1]]) return ult.tec[mm[1]];
    var achados = Object.keys(ult.tec).map(function (k) { return ult.tec[k]; }).filter(function (t) { return norm(t.nome) === n; });
    if (achados.length === 1) return achados[0];
    var parc = Object.keys(ult.tec).map(function (k) { return ult.tec[k]; }).filter(function (t) { var a = norm(t.nome); return n && (a.indexOf(n) === 0 || n.indexOf(a) === 0); });
    return parc.length === 1 ? parc[0] : null;   // homônimo ou nome curto demais: não adivinha
  }
  function carregarLista() {
    if (Object.keys(ult.tec).length && Date.now() - ult.em < 120000) return Promise.resolve();   // lista com até 2 min serve
    return window.EWAuth.post({ action: 'indicarEquipes', modo: 'statusListar' }).then(function () { });
  }

  /* el: onde desenhar; nome: quem saiu (texto do card); motivo: um dos motivos do Substituir; projeto: nome do parque */
  function perguntar(el, nome, motivo, projeto) {
    if (!el || !window.EWAuth || !window.EWAuth.post) return;
    css();
    var div = document.createElement('div'); div.className = 'rdvt-ask'; div.textContent = 'Conferindo o status de quem saiu…'; el.appendChild(div);
    div.addEventListener('click', function (e) { e.stopPropagation(); });   // a janela do Substituir fecha com qualquer clique nela
    carregarLista().then(function () {
      var t = acharTecnico(nome);
      if (!t) { div.innerHTML = '<b>Status de quem saiu</b><p>Não achei ' + esc(nome) + ' na lista de técnicos (nome repetido ou diferente). Ajuste o status dele na aba Vagas.</p>'; return; }
      if (!ult.edita) { div.innerHTML = '<b>Status de ' + esc(t.nome) + ':</b> ' + esc(t.status) + '. Seu perfil não altera status; avise quem cuida da aba Vagas.'; return; }
      if (motivo === 'Desligamento') { div.innerHTML = '<b>' + esc(t.nome) + ' (mat. ' + esc(t.mat) + ')</b><p>Desligamento: marque "Desligado" na aba Vagas. Lá o portal pede confirmação, porque a linha dele é apagada da planilha VAGAS.</p>'; return; }
      var sug = SUGERE[motivo] || t.status, ops = ult.opcoes.filter(function (o) { return o !== 'Desligado'; });
      div.innerHTML = '<b>' + esc(t.nome) + ' (mat. ' + esc(t.mat) + ') está como "' + esc(t.status) + '".</b><p style="margin:4px 0">Qual o status dele agora?' + (motivo === 'Convocado para outro Projeto Extreme' ? ' Se ele já está em outro projeto, deixe como está.' : '') + '</p>' +
        '<select>' + opcoesHtml(ops, sug) + '</select><input maxlength="200" value="' + esc(motivo + (projeto ? ' (saiu de ' + projeto + ' em ' + hoje() + ')' : '')) + '">' +
        '<button type="button" class="rds-btn okb">Salvar status</button><div data-msg style="margin-top:4px"></div>';
      var b = div.querySelector('button'), msg = div.querySelector('[data-msg]');
      b.onclick = function () {
        var st = div.querySelector('select').value;
        if (st === t.status) { msg.textContent = 'Status mantido: ' + st + '.'; return; }
        b.disabled = true; msg.style.color = ''; msg.textContent = 'Salvando…';
        salvarStatus(t.mat, st, div.querySelector('input').value).then(function (r) {
          t.status = r.status || st; msg.style.color = '#1d6f42'; msg.textContent = 'Salvo ✓ ' + t.nome + ' agora está como "' + t.status + '".';
        }).catch(function (er) { b.disabled = false; msg.style.color = '#b42318'; msg.textContent = 'Não salvou: ' + er.message + '. Dá para ajustar na aba Vagas.'; });
      };
    }).catch(function () { div.innerHTML = 'Não consegui conferir o status agora. Ajuste na aba Vagas.'; });
  }

  window.RDVagasStatus = { perguntar: perguntar, versao: 1 };

  /* o EWAuth pode chegar depois: tenta por até 15 s */
  var n = 0; (function tentar() { if (embrulhar() || ++n > 30) return; setTimeout(tentar, 500); })();
})();
