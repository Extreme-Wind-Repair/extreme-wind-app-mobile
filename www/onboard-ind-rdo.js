/* Indicadores dos Blocos 2 e 3 da Reuniao Diaria (RDO) para o Extreme Onboard > 4 · Documental > Indicadores.
   Fonte: mesma planilha do RDO (aba RD_Parques, coluna Cronograma) lida pelo Apps Script, somente leitura.
   Regras definidas pelo Robson (05/12/2026):
   - Indicadores por mes, com linha de acumulado no ano, e divididos por cliente (e por etapa quando faz sentido).
   - Projetos criados = mes da data de abertura do card; os demais = mes da data do evento.
   - Evento sem data registrada (ou data estimada) = Dezembro/2026 (mes de implantacao).
   - Nunca inventar numero: so conta o que existe nos cards ou no historico RD_Eventos.
   - Historico (RD_Eventos, gravado pelo Apps Script a cada acao nos Blocos 2 e 3) prevalece sobre o calculo pelos cards quando o mesmo evento existe nos dois; assim nada se perde quando o card sai dos Blocos 2 e 3. */
(function(){
var API='https://script.google.com/macros/s/AKfycbwIsF277Wg6QTnUDVU019h5QDzowR3ShJEdBVeNixVmWM8b_Wp-chTO0dNrcV3FVmY/exec';
var MES=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
var MOT=['Convocado para outro Projeto Extreme','Desligamento','Indisponibilidade do técnico'];
var ANO_IMPL=2026,MES_IMPL=11;
var ETN=function(k,ge){return [ge?'Aprovação Data Life':'Aprovação Prevent (Tdoc)','Abertura no sistema do cliente','Documentação técnico / veículo',ge?'E-mail para o cliente':'Análise por e-mail','Aprovação do cliente','Agendamento da integração','Mobilização','Liberado para integração'][k]||('Etapa '+k)};
var ETORD=['Aprovação Prevent (Tdoc)','Aprovação Data Life','Abertura no sistema do cliente','Documentação técnico / veículo','Análise por e-mail','E-mail para o cliente','Aprovação do cliente','Agendamento da integração','Mobilização','Liberado para integração'];
var ST={ano:ANO_IMPL,bloco:'todos',cli:'todos',ind:'conc',divEx:'mot',hide:{},dados:null,erro:null,carregando:false,ult:0,sig:'',falha:false,timer:null};
var AUTO_MS=60000; /* atualizacao automatica a cada 60 s enquanto a pagina de indicadores esta aberta e visivel */
var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var ISO=/^(\d{4})-(\d{2})-(\d{2})$/;
function pd(s){var m=ISO.exec(String(s||''));return m?{y:+m[1],m:+m[2]-1,t:Date.UTC(+m[1],+m[2]-1,+m[3])}:null}
function dd(a,b){return Math.round((b-a)/864e5)}
function hoje(){var d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())}

/* ---------- extracao de eventos ---------- */
function extrair(j){
  var ev=[],snap=[],cards=[],H=hoje();
  (j.parques||[]).forEach(function(p){
    if(p.Bloco!=='b2'&&p.Bloco!=='b3'||!p.Cronograma)return;
    var c;try{c=typeof p.Cronograma==='string'?JSON.parse(p.Cronograma):p.Cronograma}catch(e){return}
    if(!c||typeof c!=='object')return;
    var ge=/^ge$/i.test(String(p.Fabricante||'').trim()),cli=String(p.Cliente||'').trim()||'Sem cliente',bl=p.Bloco==='b2'?'Bloco 2':'Bloco 3';
    var pk=String(p.ParkID||p.NomeParque||''),base={cli:cli,bloco:bl,parque:p.NomeParque};
    var ab=pd(c.abertura);
    cards.push(Object.assign({},base,{y:ab?ab.y:ANO_IMPL,m:ab?ab.m:MES_IMPL,key:pk+'|CARD_ABERTO||card'}));
    var tecs=c.tec||{};
    Object.keys(tecs).forEach(function(nome){
      var t=tecs[nome],et=t.et||[],prevFim=ab?ab.t:null,atual=null;
      et.forEach(function(e,i){
        var nm=ETN(e.k,ge),pz=pd(e.prazo),fe=e.feito,ini=pd(e.ini);
        var ini_t=ini?ini.t:prevFim;
        if(e.st==='rep'){
          var nx=et[i+1],dn=nx&&pd(nx.ini);
          ev.push(Object.assign({},base,{ind:'rep',etapa:nm,y:dn?dn.y:ANO_IMPL,m:dn?dn.m:MES_IMPL,v:1,key:pk+'|ETAPA_REPROVADA|'+nome+'|'+e.id}));
          return;
        }
        if(fe){
          var f=pd(fe),sd=!f||e.est;
          var dY=sd?ANO_IMPL:f.y,dM=sd?MES_IMPL:f.m;
          ev.push(Object.assign({},base,{ind:'conc',etapa:nm,y:dY,m:dM,v:1,key:pk+'|ETAPA_CONCLUIDA|'+nome+'|'+e.id}));
          if(!sd){
            if(ini_t!=null&&pz)ev.push(Object.assign({},base,{ind:'prazo',etapa:nm,y:f.y,m:f.m,real:dd(ini_t,f.t),prev:dd(ini_t,pz.t),v:1,key:pk+'|PRAZO|'+nome+'|'+e.id}));
            if(pz&&f.t>pz.t)ev.push(Object.assign({},base,{ind:'atr',etapa:nm,y:pz.y,m:pz.m,dias:dd(pz.t,f.t),aberto:0,v:1,key:pk+'|ATRASO|'+nome+'|'+e.id}));
          }
          prevFim=f?f.t:prevFim;
        }else{
          if(!atual)atual=nm;
          if(pz&&H>pz.t)ev.push(Object.assign({},base,{ind:'atr',etapa:nm,y:pz.y,m:pz.m,dias:dd(pz.t,H),aberto:1,v:1}));
        }
      });
      snap.push(Object.assign({},base,{etapa:atual||'Concluído'}));
    });
    (c.ret||[]).forEach(function(r,ri){
      var q=pd(r.quando),et=String(r.etapa||'').replace(/^[\d.]+\s*/,'');
      ev.push(Object.assign({},base,{ind:'ret',tec:String(r.nome||'').trim()||'—',mot:r.mot||'Sem motivo informado',etapa:et||'—',y:q?q.y:ANO_IMPL,m:q?q.m:MES_IMPL,v:1,key:pk+'|TECNICO_RETIRADO|'+(r.nome||'')+'|ret'+ri}));
    });
  });
  return {ev:ev,snap:snap,cards:cards};
}

/* ---------- historico RD_Eventos ---------- */
/* Converte as linhas da aba RD_Eventos nos mesmos registros usados pelos cards. Para a mesma chave
   (parque|tipo|tecnico|etapa) vale a linha gravada por ultimo (correcao de data nao duplica). */
function doLog(linhas,D){
  var ult={};
  (linhas||[]).forEach(function(l){
    var ch=String(l.chave||'').split('|');if(ch.length<4)return;
    var k=ch.slice(0,4).join('|'),h=String(l.data_hora||'');
    if(!ult[k]||h>=String(ult[k].data_hora||''))ult[k]=l;
  });
  var ev=[],cards=[],ks={},exc=[],rest={};
  Object.keys(ult).forEach(function(k){
    var l=ult[k];if(l.bloco!=='b2'&&l.bloco!=='b3')return;
    var m=/^(\d{4})-(\d{2})$/.exec(String(l.mes||''));if(!m)return;
    var y=+m[1],mo=+m[2]-1,cli=String(l.cliente_final||'').trim()||'Sem cliente',bl=l.bloco==='b2'?'Bloco 2':'Bloco 3';
    var base={cli:cli,bloco:bl,parque:l.parque,log:1},t=String(l.tipo||'');
    if(t==='CARD_ABERTO'){cards.push(Object.assign({},base,{y:y,m:mo,key:k}));ks[k]=1}
    else if(t==='ETAPA_CONCLUIDA'){
      ev.push(Object.assign({},base,{ind:'conc',etapa:l.etapa,y:y,m:mo,v:1,key:k}));ks[k]=1;
      var dias=+l.dias_atraso,pz=pd(l.prazo),ka=k.replace('|ETAPA_CONCLUIDA|','|ATRASO|');
      if(dias>0&&pz){ev.push(Object.assign({},base,{ind:'atr',etapa:l.etapa,y:pz.y,m:pz.m,dias:dias,aberto:0,v:1,key:ka}));ks[ka]=1}
      var ini=pd(l.inicio),fe=pd(l.data_evento),kp=k.replace('|ETAPA_CONCLUIDA|','|PRAZO|');
      if(ini&&fe&&pz&&String(l.estimado||'')!=='SIM'){ev.push(Object.assign({},base,{ind:'prazo',etapa:l.etapa,y:fe.y,m:fe.m,real:dd(ini.t,fe.t),prev:dd(ini.t,pz.t),v:1,key:kp}));ks[kp]=1}
    }
    else if(t==='ETAPA_REPROVADA'){ev.push(Object.assign({},base,{ind:'rep',etapa:l.etapa,y:y,m:mo,v:1,key:k}));ks[k]=1}
    else if(t==='PROJETO_EXCLUIDO'){exc.push({l:l,k:k,y:y,m:mo,cli:cli,bl:bl})}
    else if(t==='PROJETO_RESTAURADO'){var pid=String(l.park_id||''),hh=String(l.data_hora||'');if(!rest[pid]||hh>rest[pid])rest[pid]=hh}
    else if(t==='TECNICO_RETIRADO'){ev.push(Object.assign({},base,{ind:'ret',tec:String(l.tecnico||'').trim()||'—',mot:l.detalhe||'Sem motivo informado',etapa:String(l.etapa||'').replace(/^[\d.]+\s*/,'')||'—',y:y,m:mo,v:1,key:k}));ks[k]=1}
  });
  exc.forEach(function(o){var pid=String(o.l.park_id||'');if(rest[pid]&&rest[pid]>=String(o.l.data_hora||''))return;ev.push({cli:o.cli,bloco:o.bl,parque:o.l.parque,log:1,ind:'proj',esp:String(o.l.especialista||'').trim().toUpperCase()||'Sem especialista',y:o.y,m:o.m,v:1,key:o.k});ks[o.k]=1});
  var nao=function(x){return !(x.key&&ks[x.key])};
  return {ev:D.ev.filter(nao).concat(ev),cards:D.cards.filter(nao).concat(cards),snap:D.snap,nLog:Object.keys(ult).length};
}

/* ---------- agregacao ---------- */
function filtra(a){return a.filter(function(x){return(ST.bloco==='todos'||x.bloco===ST.bloco)&&(ST.cli==='todos'||x.cli===ST.cli)})}
function noAno(a){return a.filter(function(x){return x.y===ST.ano})}
function soma(a,key,val){ // {linha:[12 meses]}
  var o={};a.forEach(function(x){var k=x[key];(o[k]=o[k]||new Array(12).fill(0))[x.m]+=val?val(x):1});return o}
function media(a,key,val){var o={};a.forEach(function(x){var k=x[key],r=(o[k]=o[k]||{s:new Array(12).fill(0),n:new Array(12).fill(0)});r.s[x.m]+=val(x);r.n[x.m]++});return o}
function ordena(keys,fixa){if(fixa)return fixa.filter(function(k){return keys.indexOf(k)>=0}).concat(keys.filter(function(k){return fixa.indexOf(k)<0}).sort());return keys}
function tot(arr){return arr.reduce(function(a,b){return a+b},0)}

var CSS='<style>.ri .fl{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:16px}.ri .fl label{display:flex;flex-direction:column;gap:3px;font:700 10px Montserrat;text-transform:uppercase;color:var(--cinza)}.ri .fl select{font:600 13px "Open Sans";padding:6px 8px;border:1px solid var(--nevoa);border-radius:8px;background:var(--panel,#fff);color:var(--grafite);min-width:150px}.ri h3.ih{font:800 15px Montserrat;color:var(--noite);margin:22px 0 4px}.ri h3.ih::after{content:"";display:block;width:36px;height:3px;background:var(--ceu);margin-top:4px;border-radius:2px}.ri .it{font-size:12px;color:var(--cinza);margin-bottom:8px}.ri .tw{overflow-x:auto;margin-bottom:6px}.ri table{min-width:760px;font-size:12px}.ri th{font:700 10px Montserrat;text-transform:uppercase;color:var(--cinza);text-align:center;padding:5px 4px;white-space:nowrap}.ri th:first-child,.ri td:first-child{text-align:left;position:sticky;left:0;background:var(--panel,#fff);min-width:170px;max-width:230px;white-space:normal}.ri td{text-align:center;padding:5px 4px;border-top:1px solid var(--gelo)}.ri td.z{color:#b7c3cf}.ri td.t,.ri th.t{font-weight:800;background:var(--gelo);color:var(--noite)}.ri tr.ac td{font-weight:800;color:var(--noite);background:var(--gelo)}.ri tr.tt td{font-weight:800}.ri .vz{border:2px dashed var(--nevoa);border-radius:12px;padding:18px;text-align:center;color:var(--cinza);font-size:12px}.ri .sub2{font:700 11px Montserrat;color:var(--extreme);text-transform:uppercase;margin:12px 0 4px}.ri .cgw{overflow-x:auto;margin:4px 0 6px}.ri svg.cg{width:100%;min-width:560px;height:auto;display:block}.ri .gl{stroke:var(--gelo,#E1EEF6);stroke-width:1}.ri .gl.ax{stroke:var(--nevoa,#9CC7E8)}.ri .tk{font:600 10px "Open Sans";fill:var(--cinza,#5E6B7A)}.ri .vl{font:700 10px Montserrat;fill:var(--grafite,#1E2B38)}.ri .lg{display:flex;gap:6px 14px;flex-wrap:wrap;margin:6px 0}.ri .lgi{display:inline-flex;align-items:center;gap:6px;font:600 12px "Open Sans";color:var(--grafite,#1E2B38);background:none;border:0;padding:2px 4px;cursor:default}.ri button.lgi{cursor:pointer}.ri .lgi i{width:10px;height:10px;border-radius:3px;display:inline-block}.ri .lgi.off{opacity:.4;text-decoration:line-through}.ri .hbs{margin:6px 0}.ri .hb{display:flex;align-items:center;gap:10px;margin:4px 0}.ri .hl{flex:0 0 190px;font:600 12px "Open Sans";color:var(--grafite,#1E2B38);text-align:right}.ri .ht{flex:1;display:flex;align-items:center;gap:2px;min-width:0}.ri .hs{height:16px;border-radius:3px;min-width:3px}.ri .ht b{font:700 12px Montserrat;color:var(--noite,#03456F);margin-left:6px;white-space:nowrap}.ri details.vt{margin:6px 0 4px}.ri details.vt summary{cursor:pointer;font:700 11px Montserrat;text-transform:uppercase;color:var(--extreme,#016596)}.ri .sel{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:4px 0}.ri .sel select{font:600 13px "Open Sans";padding:5px 8px;border:1px solid var(--nevoa,#9CC7E8);border-radius:8px;background:var(--panel,#fff);color:var(--grafite,#1E2B38)}.ri .pz{display:flex;align-items:center;gap:10px;margin:6px 0}.ri .pz .pb{flex:1;display:flex;flex-direction:column;gap:3px}.ri .pz .pb span{display:block;height:9px;border-radius:3px}.ri .pz .pv{flex:0 0 250px;white-space:nowrap;font:600 12px "Open Sans";color:var(--grafite,#1E2B38)}#rdoTip{position:fixed;z-index:99999;pointer-events:none;background:#1E2B38;color:#fff;font:600 12px "Open Sans";padding:7px 10px;border-radius:8px;line-height:1.5;box-shadow:0 4px 14px rgba(0,0,0,.25);display:none;white-space:nowrap}</style>';

function tabela(cab1,linhas,opt){
  opt=opt||{};var fm=opt.fm||function(v){return v};
  if(!linhas.length)return '<div class="vz">Sem registros no período.</div>';
  var h='<div class="tw"><table><tr><th>'+esc(cab1)+'</th>'+MES.map(function(m){return'<th>'+m+'</th>'}).join('')+'<th class="t">'+(opt.cabTot||'Total no ano')+'</th></tr>';
  var colT=new Array(12).fill(0),colN=new Array(12).fill(0);
  linhas.forEach(function(l){
    h+='<tr><td>'+esc(l.k)+'</td>'+l.v.map(function(v){return'<td class="'+(v?'':'z')+'">'+(v?fm(v):'·')+'</td>'}).join('')+'<td class="t">'+(l.tot!=null?fm(l.tot):'·')+'</td></tr>';
    l.v.forEach(function(v,i){colT[i]+=v||0});
  });
  if(!opt.semTotal&&linhas.length>1){
    h+='<tr class="tt"><td>Total</td>'+colT.map(function(v){return'<td class="'+(v?'':'z')+'">'+(v?fm(v):'·')+'</td>'}).join('')+'<td class="t">'+fm(tot(colT))+'</td></tr>';
  }
  if(opt.acum){var a=0;h+='<tr class="ac"><td>Acumulado no ano</td>'+colT.map(function(v){a+=v;return'<td>'+a+'</td>'}).join('')+'<td class="t">'+a+'</td></tr>'}
  return h+'</table></div>';
}
function linhasSoma(m,fixa){return ordena(Object.keys(m),fixa).map(function(k){return {k:k,v:m[k],tot:tot(m[k])}}).sort(fixa?function(){return 0}:function(a,b){return b.tot-a.tot})}
function fmtD(v){return (Math.round(v*10)/10).toString().replace('.',',')}

/* ---------- graficos (SVG puro, sem biblioteca) ---------- */
/* Paleta categorica validada (validate_palette.js, modo claro): Azul Ceu da marca + 6 tons; cor segue a entidade (cliente), nunca a posicao no filtro. */
var CAT=['#3477C3','#f47230','#00b894','#f2a600','#6a4ce2','#ee7fac','#008a17'],OUTROS='#9aa5b1';
var CLI_ORD=[];
function corCli(c){var i=CLI_ORD.indexOf(c);return i>=0&&i<CAT.length?CAT[i]:OUTROS}
function mensal(a){var r=new Array(12).fill(0);a.forEach(function(x){r[x.m]++});return r}
function niceTop(max){if(max<=4)return 4;var x=max/4,p=Math.pow(10,Math.floor(Math.log(x)/Math.LN10)),f=x/p,m=f<=1?1:f<=2?2:f<=5?5:10;return m*p*4}
function legenda(id,series,tog){return '<div class="lg">'+series.map(function(s){var off=tog&&ST.hide[id+'|'+s.n];return '<'+(tog?'button type="button" onclick="rdoIndTog(\''+id+'\',this.dataset.n)"':'span')+' class="lgi'+(off?' off':'')+'" data-n="'+esc(s.n)+'"><i style="background:'+s.c+'"></i>'+esc(s.n)+'</'+(tog?'button':'span')+'>'}).join('')+'</div>'}
function barSvg(id,cats,series,stack,alt){
  var W=760,H=205,L=34,R=6,T=16,B=24,pw=W-L-R,ph=H-T-B,n=cats.length;
  var vis=series.filter(function(s){return !ST.hide[id+'|'+s.n]}),max=0;
  cats.forEach(function(_,i){var v=stack?vis.reduce(function(a,s){return a+(s.v[i]||0)},0):Math.max.apply(null,vis.map(function(s){return s.v[i]||0}).concat([0]));if(v>max)max=v});
  if(!max)return '<div class="vz">Sem registros no período.</div>';
  var top=niceTop(max),gw=pw/n,h='<div class="cgw"><svg class="cg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(alt)+'">';
  for(var t=0;t<=4;t++){var y=T+ph-ph*t/4;h+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" class="gl'+(t?'':' ax')+'"/><text x="'+(L-6)+'" y="'+(y+3)+'" class="tk" text-anchor="end">'+(top*t/4)+'</text>'}
  cats.forEach(function(c,i){
    var x0=L+gw*i,tip=[],tot=0;
    vis.forEach(function(s){if(s.v[i]){tip.push(s.n+': '+s.v[i]);tot+=s.v[i]}});
    if(stack){var bw=Math.min(30,gw*.62),x=x0+(gw-bw)/2,y=T+ph;
      vis.forEach(function(s){var v=s.v[i]||0;if(!v)return;var hg=ph*v/top;y-=hg;h+='<rect x="'+x.toFixed(1)+'" y="'+(y+1).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(hg-2,1).toFixed(1)+'" rx="3" fill="'+s.c+'"/>'});
      if(tot)h+='<text x="'+(x0+gw/2).toFixed(1)+'" y="'+(y-4).toFixed(1)+'" class="vl" text-anchor="middle">'+tot+'</text>';
      if(tot&&vis.length>1)tip.push('Total: '+tot);
    }else{var k=vis.length||1,bw2=Math.min(14,gw*.78/k),x2=x0+(gw-bw2*k)/2;
      vis.forEach(function(s,j){var v=s.v[i]||0;if(!v)return;var hg=ph*v/top;h+='<rect x="'+(x2+j*bw2).toFixed(1)+'" y="'+(T+ph-hg).toFixed(1)+'" width="'+(bw2-1.5).toFixed(1)+'" height="'+hg.toFixed(1)+'" rx="3" fill="'+s.c+'"/>'})}
    h+='<text x="'+(x0+gw/2).toFixed(1)+'" y="'+(H-8)+'" class="tk" text-anchor="middle">'+esc(c)+'</text>';
    h+='<rect class="hit" x="'+x0.toFixed(1)+'" y="'+T+'" width="'+gw.toFixed(1)+'" height="'+ph+'" fill="transparent" data-tip="'+esc(c+'/'+ST.ano+'\n'+(tip.length?tip.join('\n'):'Sem registros'))+'"/>';
  });
  return h+'</svg></div>';
}
function serieCli(a){ // series empilhadas por cliente, cor fixa por cliente; alem de 7 clientes agrupa em Outros
  var o={},ou=new Array(12).fill(0),temOu=false;
  a.forEach(function(x){var i=CLI_ORD.indexOf(x.cli);if(i>=0&&i<CAT.length){(o[x.cli]=o[x.cli]||new Array(12).fill(0))[x.m]++}else{ou[x.m]++;temOu=true}});
  var r=Object.keys(o).sort(function(p,q){return CLI_ORD.indexOf(p)-CLI_ORD.indexOf(q)}).map(function(k){return {n:k,c:corCli(k),v:o[k]}});
  if(temOu)r.push({n:'Outros',c:OUTROS,v:ou});return r}
function serieMot(a){
  var ks=ordena(Array.from(new Set(a.map(function(x){return x.mot}))),MOT),o={};
  a.forEach(function(x){(o[x.mot]=o[x.mot]||new Array(12).fill(0))[x.m]++});
  return ks.map(function(k,i){return {n:k,c:CAT[i%CAT.length],v:o[k]}})}
function hbarEmp(rows,series,alt){ // linhas = etapas, segmentos = clientes
  var mx=Math.max.apply(null,rows.map(function(r){return r.t}).concat([1]));
  return '<div class="hbs" role="img" aria-label="'+esc(alt)+'">'+rows.map(function(r){
    return '<div class="hb"><div class="hl">'+esc(r.k)+'</div><div class="ht">'+r.seg.map(function(s){return '<span class="hs" style="flex:0 0 '+(100*s.v/mx).toFixed(2)+'%;background:'+s.c+'" data-tip="'+esc(r.k+'\n'+s.n+': '+s.v)+'"></span>'}).join('')+'<b>'+r.t+'</b></div></div>'}).join('')+'</div>'}
function det(titulo,html){return '<details class="vt"><summary>'+esc(titulo)+'</summary>'+html+'</details>'}

/* ---------- pagina ---------- */
function render(){
  var box=document.getElementById('rdoIndBox');if(!box)return;
  if(ST.carregando){box.innerHTML='<div class="vz">Carregando dados da Reunião Diária…</div>';return}
  if(ST.erro){box.innerHTML='<div class="vz">Não consegui ler os dados da Reunião Diária agora ('+esc(ST.erro)+'). <button class="btn sm sec" onclick="rdoIndCarregar(true)">Tentar de novo</button></div>';return}
  var D=ST.dados;if(!D){box.innerHTML='';return}
  var allCli=[],yrs={};D.cards.concat(D.ev).forEach(function(x){if(allCli.indexOf(x.cli)<0)allCli.push(x.cli);yrs[x.y]=1});yrs[ANO_IMPL]=1;allCli.sort();
  var anos=Object.keys(yrs).map(Number).sort();
  var f=function(a){return noAno(filtra(a))};
  var cards=f(D.cards),ev=function(ind){return f(D.ev.filter(function(x){return x.ind===ind}))};
  var conc=ev('conc'),atr=ev('atr'),rep=ev('rep'),ret=ev('ret'),pz=ev('prazo'),proj=ev('proj');
  var snap=filtra(D.snap);
  var atrAb=atr.filter(function(x){return x.aberto});
  var mReal=pz.length?tot(pz.map(function(x){return x.real}))/pz.length:null,mPrev=pz.length?tot(pz.map(function(x){return x.prev}))/pz.length:null;
  var h=CSS+'<div class="ri">';
  h+='<div class="fl"><label>Ano<select onchange="rdoIndSet(\'ano\',this.value)">'+anos.map(function(a){return'<option value="'+a+'"'+(a===ST.ano?' selected':'')+'>'+a+'</option>'}).join('')+'</select></label>'
   +'<label>Bloco<select onchange="rdoIndSet(\'bloco\',this.value)">'+[['todos','Blocos 2 e 3'],['Bloco 2','Bloco 2'],['Bloco 3','Bloco 3']].map(function(o){return'<option value="'+o[0]+'"'+(o[0]===ST.bloco?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></label>'
   +'<label>Cliente<select onchange="rdoIndSet(\'cli\',this.value)"><option value="todos">Todos os clientes</option>'+allCli.map(function(c){return'<option'+(c===ST.cli?' selected':'')+'>'+esc(c)+'</option>'}).join('')+'</select></label>'
   +'<button class="btn sm sec" onclick="rdoIndCarregar(true)">Atualizar agora</button><span id="rdoIndHora" class="it" style="margin:0 0 6px"></span></div>';
  h+='<div class="kpis">'
   +'<div class="kpi"><div class="v">'+cards.length+'</div><div class="l">Projetos criados no ano</div></div>'
   +'<div class="kpi"><div class="v">'+snap.length+'</div><div class="l">Técnicos no processo hoje</div></div>'
   +'<div class="kpi a"><div class="v">'+atrAb.length+'</div><div class="l">Etapas atrasadas agora</div></div>'
   +'<div class="kpi r"><div class="v">'+rep.length+'</div><div class="l">Reprovações no ano</div></div>'
   +'<div class="kpi w"><div class="v">'+ret.length+'</div><div class="l">Exclusões no ano</div></div>'
   +'<div class="kpi w"><div class="v">'+(mReal==null?'—':fmtD(mReal)+' d')+'</div><div class="l">Prazo real médio'+(mPrev==null?'':' · previsto '+fmtD(mPrev)+' d')+'</div></div></div>';
  h+='<div class="note">Contagem por mês: projetos criados pela data de abertura do card; os demais indicadores pela data do evento. Evento sem data registrada ou com data estimada entra em Dezembro/2026 (mês de implantação). Só entram cards dos Blocos 2 e 3.</div>';

  CLI_ORD=allCli.slice();
  var IND=[['cards','Projetos criados',cards],['conc','Etapas concluídas',conc],['atr','Atrasos',atr],['rep','Reprovações',rep],['proj','Projetos excluídos',proj],['ret','Técnicos retirados',ret]];

  /* 1 visao geral do mes */
  var serGeral=IND.map(function(x,i){return {n:x[1],c:CAT[i],v:mensal(x[2])}});
  h+='<h3 class="ih">1 · Visão geral do mês</h3><div class="it">Tudo o que aconteceu em cada mês nos Blocos 2 e 3. Clique na legenda para ocultar um indicador.</div>'
   +legenda('ov',serGeral,1)+barSvg('ov',MES,serGeral,false,'Visão geral por mês')
   +det('Ver tabela',tabela('Indicador',serGeral.map(function(s){return {k:s.n,v:s.v,tot:tot(s.v)}}),{semTotal:1}));

  /* 2 por cliente */
  var cur=IND.filter(function(x){return x[0]===ST.ind})[0]||IND[1];
  var sc=serieCli(cur[2]);
  h+='<h3 class="ih">2 · Por cliente</h3><div class="sel"><label class="it" style="margin:0">Indicador <select onchange="rdoIndSet(\'ind\',this.value)">'+IND.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===ST.ind?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select></label></div>'
   +legenda('cl',sc,1)+barSvg('cl',MES,sc,true,cur[1]+' por cliente e mês')
   +det('Ver tabela',tabela('Cliente',linhasSoma(soma(cur[2],'cli')),{acum:1}));

  /* 3 exclusoes e cancelamentos */
  var rkE={};proj.forEach(function(x){var e=x.esp||'Sem especialista';(rkE[e]=rkE[e]||{t:0,c:{}});rkE[e].t++;rkE[e].c[x.cli]=(rkE[e].c[x.cli]||0)+1});
  var clsE=Array.from(new Set(proj.map(function(x){return x.cli}))).sort(function(p,q){return CLI_ORD.indexOf(p)-CLI_ORD.indexOf(q)});
  var rowsE=Object.keys(rkE).map(function(e){var seg=[],ou=0;clsE.forEach(function(c){var v=rkE[e].c[c]||0;if(!v)return;if(CLI_ORD.indexOf(c)<CAT.length)seg.push({n:c,c:corCli(c),v:v});else ou+=v});if(ou)seg.push({n:'Outros',c:OUTROS,v:ou});return {k:e,t:rkE[e].t,seg:seg}}).sort(function(p,q){return q.t-p.t||(p.k<q.k?-1:1)});
  var lgE=clsE.filter(function(c){return CLI_ORD.indexOf(c)<CAT.length}).map(function(c){return {n:c,c:corCli(c)}});if(clsE.some(function(c){return CLI_ORD.indexOf(c)>=CAT.length}))lgE.push({n:'Outros',c:OUTROS});
  h+='<h3 class="ih">3 · Exclusões de projetos (por especialista do cliente)</h3><div class="it">Projetos dos Blocos 2 e 3 excluídos do portal, agrupados pelo especialista do cliente responsável. Total no período: <b>'+proj.length+'</b>.</div>';
  if(!rowsE.length)h+='<div class="vz">Sem projetos excluídos no período.</div>';
  else h+=legenda('pe',lgE,0)+hbarEmp(rowsE,null,'Projetos excluídos por especialista')
   +det('Ver tabela',(function(){var t='<div class="tw"><table><tr><th>Especialista</th><th>Projeto</th><th>Cliente</th><th>Bloco</th><th>Mês</th></tr>';proj.slice().sort(function(a,b){return (a.esp<b.esp?-1:a.esp>b.esp?1:0)||(a.m-b.m)}).forEach(function(x){t+='<tr><td>'+esc(x.esp)+'</td><td>'+esc(x.parque||'')+'</td><td>'+esc(x.cli)+'</td><td>'+esc(x.bloco)+'</td><td>'+MES[x.m]+'/'+x.y+'</td></tr>'});return t+'</table></div>'})());
  /* tecnicos retirados */
  var porMot=ST.divEx==='mot',sx=porMot?serieMot(ret):serieCli(ret);
  h+='<h3 class="ih">Técnicos retirados do processo</h3><div class="sel"><label class="it" style="margin:0">Dividir por <select onchange="rdoIndSet(\'divEx\',this.value)"><option value="mot"'+(porMot?' selected':'')+'>Motivo</option><option value="cli"'+(porMot?'':' selected')+'>Cliente</option></select></label></div>'
   +legenda('ex',sx,1)+barSvg('ex',MES,sx,true,'Exclusões por mês')
   +det('Ver tabela',tabela('Motivo',linhasSoma(soma(ret,'mot'),MOT),{acum:1})+tabela('Cliente',linhasSoma(soma(ret,'cli')),{semTotal:0}));
  /* ranking de especialistas */
  var rt={},mots=ordena(Array.from(new Set(ret.map(function(x){return x.mot}))),MOT);
  ret.forEach(function(x){var t=x.tec||'—';(rt[t]=rt[t]||{t:0,m:{}});rt[t].t++;rt[t].m[x.mot]=(rt[t].m[x.mot]||0)+1});
  var rk=Object.keys(rt).map(function(k){return {k:k,t:rt[k].t,seg:mots.filter(function(m){return rt[k].m[m]}).map(function(m){return {n:m,c:CAT[mots.indexOf(m)%CAT.length],v:rt[k].m[m]}})}}).sort(function(p,q){return q.t-p.t||(p.k<q.k?-1:1)});
  h+='<div class="sub2">Técnicos mais retirados (top 10)</div>';
  if(!rk.length)h+='<div class="vz">Sem exclusões no período.</div>';
  else h+=legenda('rk',mots.map(function(m,i){return {n:m,c:CAT[i%CAT.length]}}),0)+hbarEmp(rk.slice(0,10),null,'Técnicos mais retirados')
   +det('Ver tabela',(function(){var t='<div class="tw"><table><tr><th>Técnico</th>'+mots.map(function(m){return '<th>'+esc(m)+'</th>'}).join('')+'<th class="t">Total</th></tr>';rk.forEach(function(r){t+='<tr><td>'+esc(r.k)+'</td>'+mots.map(function(m){var v=rt[r.k].m[m]||0;return '<td class="'+(v?'':'z')+'">'+(v||'·')+'</td>'}).join('')+'<td class="t">'+r.t+'</td></tr>'});return t+'</table></div>'})());
  h+='<div class="it">Projetos excluídos antes de dezembro/2026 não estão no histórico de eventos; os lançados manualmente aparecem em Dezembro/2026.</div>';

  /* 4 onde os tecnicos estao hoje */
  var etapas=ordena(Array.from(new Set(snap.map(function(x){return x.etapa}))),ETORD.concat(['Concluído']));
  h+='<h3 class="ih">4 · Onde os técnicos estão hoje</h3><div class="it">Situação atual, não depende do ano. Cada barra é uma etapa, dividida por cliente.</div>';
  if(!snap.length)h+='<div class="vz">Sem técnicos nos cronogramas.</div>';
  else{
    var cls=Array.from(new Set(snap.map(function(x){return x.cli}))).sort(function(p,q){return CLI_ORD.indexOf(p)-CLI_ORD.indexOf(q)});
    var rows=etapas.map(function(e){var seg=[],ou=0;cls.forEach(function(c){var v=snap.filter(function(x){return x.etapa===e&&x.cli===c}).length;if(!v)return;if(CLI_ORD.indexOf(c)<CAT.length)seg.push({n:c,c:corCli(c),v:v});else ou+=v});if(ou)seg.push({n:'Outros',c:OUTROS,v:ou});return {k:e,t:tot(seg.map(function(x){return x.v})),seg:seg}}).filter(function(r){return r.t});
    var lg=cls.filter(function(c){return CLI_ORD.indexOf(c)<CAT.length}).map(function(c){return {n:c,c:corCli(c)}});if(cls.some(function(c){return CLI_ORD.indexOf(c)>=CAT.length}))lg.push({n:'Outros',c:OUTROS});
    h+=legenda('hj',lg,0)+hbarEmp(rows,null,'Técnicos por etapa atual')
     +det('Ver tabela','<div class="tw"><table><tr><th>Etapa atual</th>'+cls.map(function(c){return '<th>'+esc(c)+'</th>'}).join('')+'<th class="t">Total</th></tr>'+etapas.map(function(e){var l=cls.map(function(c){return snap.filter(function(x){return x.etapa===e&&x.cli===c}).length});return '<tr><td>'+esc(e)+'</td>'+l.map(function(v){return '<td class="'+(v?'':'z')+'">'+(v||'·')+'</td>'}).join('')+'<td class="t">'+tot(l)+'</td></tr>'}).join('')+'</table></div>');
  }

  /* 5 prazo real x previsto */
  h+='<h3 class="ih">5 · Prazo real × previsto por etapa</h3><div class="it">Dias corridos desde o início da etapa, só etapas concluídas com data real. Barra clara = previsto, barra escura = real.</div>';
  var et2=ordena(Array.from(new Set(pz.map(function(x){return x.etapa}))),ETORD);
  if(!pz.length)h+='<div class="vz">Sem etapas concluídas com data real no período.</div>';
  else{
    var pr=et2.map(function(e){var a=pz.filter(function(x){return x.etapa===e});return {e:e,p:tot(a.map(function(x){return x.prev}))/a.length,r:tot(a.map(function(x){return x.real}))/a.length,n:a.length}});
    var mxp=Math.max.apply(null,pr.map(function(x){return Math.max(x.p,x.r)}).concat([1]));
    h+=legenda('pz',[{n:'Previsto',c:'#9CC7E8'},{n:'Real',c:'#055384'}],0)+'<div class="hbs">'+pr.map(function(x){var d=x.r-x.p;
      return '<div class="pz"><div class="hl">'+esc(x.e)+'</div><div class="pb"><span style="width:'+(100*Math.max(x.p,0)/mxp).toFixed(1)+'%;background:#9CC7E8" data-tip="'+esc(x.e+'\nPrevisto: '+fmtD(x.p)+' d')+'"></span><span style="width:'+(100*Math.max(x.r,0)/mxp).toFixed(1)+'%;background:#055384" data-tip="'+esc(x.e+'\nReal: '+fmtD(x.r)+' d')+'"></span></div><div class="pv">'+fmtD(x.p)+' → '+fmtD(x.r)+' d · '+(d>0?'▲ +':d<0?'▼ ':'= ')+fmtD(d)+' d · '+x.n+' etapa'+(x.n===1?'':'s')+'</div></div>'}).join('')+'</div>'
     +det('Ver tabela',tabelaMedia(media(pz,'cli',function(x){return x.real-x.prev}),1));
  }
  box.innerHTML=h+'</div>';hora();
}
function tabelaMedia(m,sinal){
  var ks=Object.keys(m).sort();if(!ks.length)return '<div class="vz">Sem registros no período.</div>';
  var h='<div class="tw"><table><tr><th>Cliente</th>'+MES.map(function(x){return'<th>'+x+'</th>'}).join('')+'<th class="t">Média no ano</th></tr>';
  ks.forEach(function(k){var r=m[k],S=tot(r.s),N=tot(r.n);h+='<tr><td>'+esc(k)+'</td>'+r.s.map(function(s,i){return r.n[i]?'<td>'+(sinal&&s/r.n[i]>0?'+':'')+fmtD(s/r.n[i])+'</td>':'<td class="z">·</td>'}).join('')+'<td class="t">'+(sinal&&S/N>0?'+':'')+fmtD(S/N)+'</td></tr>'});
  return h+'</table></div>';
}

function hora(){var el=document.getElementById('rdoIndHora');if(!el)return;
  var d=new Date(ST.ult),t=ST.ult?('Atualizado às '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':'+String(d.getSeconds()).padStart(2,'0')):'';
  el.textContent=t+(t?' · ':'')+'automático a cada '+(AUTO_MS/1000)+' s'+(ST.dados&&ST.logOk!==undefined?' · histórico de eventos: '+(ST.logOk?ST.dados.nLog+' registros':'indisponível, usando só os cards'):'')+(ST.falha?' · última tentativa falhou, mostrando os dados anteriores':'');}
function aberta(){return !!document.getElementById('rdoIndBox')}
window.rdoIndSet=function(k,v){ST[k]=k==='ano'?+v:v;render()};
window.rdoIndTog=function(id,n){var k=id+'|'+n;ST.hide[k]=!ST.hide[k];var y=window.scrollY||0;render();window.scrollTo(0,y)};
(function(){var tip=null;
 function T(){if(!tip){tip=document.createElement('div');tip.id='rdoTip';document.body.appendChild(tip)}return tip}
 document.addEventListener('mousemove',function(e){var t=e.target&&e.target.closest?e.target.closest('#rdoIndBox [data-tip]'):null,el=T();
  if(!t){el.style.display='none';return}
  el.innerHTML=esc(t.getAttribute('data-tip')).replace(/\n/g,'<br>');el.style.display='block';
  var x=e.clientX+14,y=e.clientY+14,w=el.offsetWidth,h=el.offsetHeight;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+h>innerHeight-8)y=e.clientY-h-14;el.style.left=x+'px';el.style.top=y+'px'});
 document.addEventListener('scroll',function(){if(tip)tip.style.display='none'},true);
})();
/* silencioso = atualizacao automatica: nao pisca a tela, so redesenha se os dados mudaram, mantem a rolagem e os filtros */
window.rdoIndCarregar=function(force,silencioso){
  if(ST.dados&&!force&&!silencioso){render();return}
  if(ST.busy)return;ST.busy=true;
  if(!silencioso||!ST.dados){ST.carregando=true;ST.erro=null;render()}
  var q=String.fromCharCode(63),t0=Date.now();
  var pLog=fetch(API+q+'acao=eventos&_='+t0,{cache:'no-store'}).then(function(r){return r.ok?r.json():{}}).then(function(j){return j&&j.eventos||[]}).catch(function(){return null});
  fetch(API+q+'_='+t0,{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(j){return pLog.then(function(L){
    var D=extrair(j);ST.logOk=L!==null;if(L!==null)D=doLog(L,D);else D.nLog=0;return D})}).then(function(D){
    var sig=JSON.stringify([D.cards,D.ev,D.snap]);
    ST.busy=false;ST.carregando=false;ST.erro=null;ST.falha=false;ST.ult=Date.now();
    if(sig!==ST.sig||!silencioso){var y=window.scrollY||0;ST.dados=D;ST.sig=sig;render();window.scrollTo(0,y)}
    hora();
  }).catch(function(e){
    ST.busy=false;ST.carregando=false;
    if(silencioso&&ST.dados){ST.falha=true;hora()}else{ST.erro=(e&&e.message)||'erro';render()}
  });
};
function ligaAuto(){
  if(ST.timer)return;
  ST.timer=setInterval(function(){
    if(!aberta()){clearInterval(ST.timer);ST.timer=null;return}
    if(document.hidden)return;
    window.rdoIndCarregar(true,true);
  },AUTO_MS);
}
document.addEventListener('visibilitychange',function(){
  if(!document.hidden&&aberta()&&Date.now()-ST.ult>15000)window.rdoIndCarregar(true,true);
});
window.indRdoView=function(head){
  setTimeout(function(){if(ST.dados)render();window.rdoIndCarregar(true,!!ST.dados);ligaAuto()},0);
  return head+'<div id="rdoIndBox"></div>';
};
})();
