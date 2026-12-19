/* Caixa de notificações do Portal Administrativo (todos os setores).
   Fonte: ?acao=avaliacoes (só leitura, sem notas). Some sozinha quando o setor avalia (recarrega a cada 5 min). */
(function(){
  var URL_AV='https://script.google.com/macros/s/AKfycbyIT6qWi8CXQog8eQ6EHg65_CDVc1JPevbCGUj9wziNuhHDhyWXmOXvk-9shPrNwuxe/exec?acao=avaliacoes';
  function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();}
  /* Base pessoa -> setores (primeiro nome; confirmada pelo Robson em 19/12/2026). [] = sem notificação. Editar aqui. */
  var POR_NOME={herlanderson:['OPERACIONAL','ENGENHARIA'],john:['EHS'],jamile:['EHS'],janaina:['RH E DP'],williana:['RH E DP'],pollyana:['RH E DP'],
    thayna:['ALMOXARIFADO'],jonas:['ALMOXARIFADO'],jadson:['ALMOXARIFADO'],manoel:['ALMOXARIFADO'],sandoval:['FROTA'],tarcisio:['MEDICAO'],rebeca:['MEDICAO'],joao:['LOGISTICA'],
    braulle:['ENGENHARIA'],maria:['ENGENHARIA'],sabrina:['ENGENHARIA'],ramiro:['ENGENHARIA'],francisco:['OPERACIONAL'],rafael:['OPERACIONAL'],
    tiago:[],talyanna:[],carlos:[]};
  /* Base função -> setor (palavras-chave; só para quem não está acima, ex.: pessoa nova). */
  var POR_FUNCAO=[[/LOGIST/,'LOGISTICA'],[/ALMOXARIF/,'ALMOXARIFADO'],[/SEG.*TRAB|TRAB.*SEG|TEC\.? SEG/,'EHS'],[/GESTAO DOCUMENTAL|\bRH\b/,'RH E DP'],[/\bENG|QUALIDADE/,'ENGENHARIA'],[/OPERA|SUPERVISOR|LIDER DE HUB/,'OPERACIONAL'],[/FROTA|MANUTEN/,'FROTA'],[/MEDICAO/,'MEDICAO']];
  var VE_TUDO=/DIRETOR (ADMINISTRATIVO|OPERACIONAL)|COORDENADOR DE OPERA/;
  function meuSetor(inf){
    var n=norm((inf.nome||'')).split(/\s+/)[0].toLowerCase(), f=norm(inf.funcao||'');
    if(VE_TUDO.test(f)||String(inf.perfil||'').toLowerCase()==='admin') return '*';
    if(Object.prototype.hasOwnProperty.call(POR_NOME,n)) return POR_NOME[n];
    for(var i=0;i<POR_FUNCAO.length;i++) if(POR_FUNCAO[i][0].test(f)) return [POR_FUNCAO[i][1]];
    return [];
  }
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  var box=document.createElement('div');box.id='ewNotif';box.style.cssText='position:fixed;right:16px;bottom:16px;z-index:9999;max-width:340px;font-family:inherit;display:none';document.body.appendChild(box);
  var itens=[],min=false;
  function desenha(){
    if(!itens.length){box.style.display='none';return;}
    box.style.display='block';
    if(min){box.innerHTML='<button id="ewNMax" style="background:#0B2A3F;color:#fff;border:0;border-radius:20px;padding:10px 16px;cursor:pointer;box-shadow:0 4px 16px #0006;font-weight:700">\uD83D\uDD14 Notifica\u00e7\u00f5es ('+itens.length+')</button>';box.querySelector('#ewNMax').onclick=function(){min=false;desenha();};return;}
    box.innerHTML='<div style="background:#fff;color:#0B2A3F;border-radius:14px;box-shadow:0 8px 28px #0005;border:1px solid #cfdde8;overflow:hidden"><div style="background:#0B2A3F;color:#fff;padding:10px 14px;display:flex;justify-content:space-between;align-items:center"><b style="font-size:13px">\uD83D\uDD14 Notifica\u00e7\u00f5es \u00b7 '+itens.length+'</b><button id="ewNMin" aria-label="Fechar" style="background:none;border:0;color:#fff;font-size:18px;cursor:pointer">\u00d7</button></div><div style="padding:6px 14px;max-height:50vh;overflow:auto">'+itens.map(function(x){return '<div class="ewn" style="cursor:pointer;padding:8px 0;border-bottom:1px solid #eef3f7;font-size:13px"><b>'+esc(x.t)+'</b><div style="color:#5b6b78;font-size:12px">'+esc(x.d)+'</div></div>';}).join('')+'</div></div>';
    box.querySelector('#ewNMin').onclick=function(){min=true;desenha();};
    Array.prototype.forEach.call(box.querySelectorAll('.ewn'),function(e){e.onclick=function(){var m=document.querySelector('.menu-item[data-view="portal-administrativo"]');if(m)m.click();};});
  }
  function carrega(){
    var inf=null;try{inf=window.EWAuth&&EWAuth.token()&&EWAuth.info();}catch(e){}
    if(!inf){itens=[];desenha();return;}
    var set=meuSetor(inf);
    if(set!=='*'&&!set.length){itens=[];desenha();return;}
    fetch(URL_AV).then(function(r){return r.json();}).then(function(d){
      var out=[];
      ((d&&d.projetos)||[]).forEach(function(p){
        var pend=(p.setores||[]).filter(function(s){return !s.ok&&(set==='*'||set.indexOf(norm(s.setor))>=0);});
        if(!pend.length) return;
        var dias=p.dias!=null?' \u00b7 h\u00e1 '+p.dias+' dias':'';
        out.push({t:'Avaliar projeto conclu\u00eddo: '+(p.parque||p.codigo||'Projeto'),d:(set==='*'?pend.map(function(s){return s.setor;}).join(', ')+' aguardando':'Seu setor est\u00e1 devendo a avalia\u00e7\u00e3o')+dias,dias:p.dias||0});
      });
      out.sort(function(a,b){return b.dias-a.dias;});
      itens=out;desenha();
    }).catch(function(){});
  }
  window.addEventListener('load',function(){setTimeout(carrega,1200);setInterval(carrega,300000);});
})();
