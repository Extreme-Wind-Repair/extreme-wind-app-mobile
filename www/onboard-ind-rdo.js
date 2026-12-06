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
var ST={ano:ANO_IMPL,bloco:'todos',cli:'todos',dados:null,erro:null,carregando:false,ult:0,sig:'',falha:false,timer:null};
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
      ev.push(Object.assign({},base,{ind:'ret',mot:r.mot||'Sem motivo informado',etapa:et||'—',y:q?q.y:ANO_IMPL,m:q?q.m:MES_IMPL,v:1,key:pk+'|TECNICO_RETIRADO|'+(r.nome||'')+'|ret'+ri}));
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
  var ev=[],cards=[],ks={};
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
    else if(t==='TECNICO_RETIRADO'){ev.push(Object.assign({},base,{ind:'ret',mot:l.detalhe||'Sem motivo informado',etapa:String(l.etapa||'').replace(/^[\d.]+\s*/,'')||'—',y:y,m:mo,v:1,key:k}));ks[k]=1}
  });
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

var CSS='<style>.ri .fl{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:16px}.ri .fl label{display:flex;flex-direction:column;gap:3px;font:700 10px Montserrat;text-transform:uppercase;color:var(--cinza)}.ri .fl select{font:600 13px "Open Sans";padding:6px 8px;border:1px solid var(--nevoa);border-radius:8px;background:var(--panel,#fff);color:var(--grafite);min-width:150px}.ri h3.ih{font:800 15px Montserrat;color:var(--noite);margin:22px 0 4px}.ri h3.ih::after{content:"";display:block;width:36px;height:3px;background:var(--ceu);margin-top:4px;border-radius:2px}.ri .it{font-size:12px;color:var(--cinza);margin-bottom:8px}.ri .tw{overflow-x:auto;margin-bottom:6px}.ri table{min-width:760px;font-size:12px}.ri th{font:700 10px Montserrat;text-transform:uppercase;color:var(--cinza);text-align:center;padding:5px 4px;white-space:nowrap}.ri th:first-child,.ri td:first-child{text-align:left;position:sticky;left:0;background:var(--panel,#fff);min-width:170px;max-width:230px;white-space:normal}.ri td{text-align:center;padding:5px 4px;border-top:1px solid var(--gelo)}.ri td.z{color:#b7c3cf}.ri td.t,.ri th.t{font-weight:800;background:var(--gelo);color:var(--noite)}.ri tr.ac td{font-weight:800;color:var(--noite);background:var(--gelo)}.ri tr.tt td{font-weight:800}.ri .vz{border:2px dashed var(--nevoa);border-radius:12px;padding:18px;text-align:center;color:var(--cinza);font-size:12px}.ri .sub2{font:700 11px Montserrat;color:var(--extreme);text-transform:uppercase;margin:12px 0 4px}</style>';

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
  var conc=ev('conc'),atr=ev('atr'),rep=ev('rep'),ret=ev('ret'),pz=ev('prazo');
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

  /* 1 projetos criados */
  h+='<h3 class="ih">1 · Projetos criados (data de abertura do card)</h3><div class="it">Por cliente</div>'
   +tabela('Cliente',linhasSoma(soma(cards,'cli')),{acum:1});
  h+='<div class="it">Por bloco</div>'+tabela('Bloco',linhasSoma(soma(cards,'bloco'),['Bloco 2','Bloco 3']),{semTotal:1});

  /* 2 volume por etapa */
  h+='<h3 class="ih">2 · Volume por etapa</h3><div class="it">Etapas concluídas por mês (aprovações e entregas), por etapa</div>'
   +tabela('Etapa',linhasSoma(soma(conc,'etapa'),ETORD),{acum:1});
  h+='<div class="it">Etapas concluídas por mês, por cliente</div>'+tabela('Cliente',linhasSoma(soma(conc,'cli')),{semTotal:0});
  var etapas=ordena(Array.from(new Set(snap.map(function(s){return s.etapa}))),ETORD.concat(['Concluído'])),cl=Array.from(new Set(snap.map(function(s){return s.cli}))).sort();
  h+='<div class="it">Onde os técnicos estão hoje (situação atual, não depende de ano)</div>';
  if(!snap.length)h+='<div class="vz">Sem técnicos nos cronogramas.</div>';
  else{h+='<div class="tw"><table><tr><th>Etapa atual</th>'+cl.map(function(c){return'<th>'+esc(c)+'</th>'}).join('')+'<th class="t">Total</th></tr>';
    etapas.forEach(function(e){var l=cl.map(function(c){return snap.filter(function(s){return s.etapa===e&&s.cli===c}).length});h+='<tr><td>'+esc(e)+'</td>'+l.map(function(v){return'<td class="'+(v?'':'z')+'">'+(v||'·')+'</td>'}).join('')+'<td class="t">'+tot(l)+'</td></tr>'});
    h+='</table></div>'}

  /* 3 atrasos */
  h+='<h3 class="ih">3 · Atrasos (mês do prazo vencido)</h3><div class="it">Etapas atrasadas: concluídas depois do prazo ou ainda abertas com o prazo vencido. Por cliente</div>'
   +tabela('Cliente',linhasSoma(soma(atr,'cli')),{acum:1})
   +'<div class="it">Por etapa</div>'+tabela('Etapa',linhasSoma(soma(atr,'etapa'),ETORD),{semTotal:0})
   +'<div class="it">Dias de atraso médios por cliente (concluídas + abertas até hoje)</div>'+tabelaMedia(media(atr,'cli',function(x){return x.dias}));

  /* 4 reprovacoes */
  h+='<h3 class="ih">4 · Reprovações</h3><div class="it">Por cliente</div>'+tabela('Cliente',linhasSoma(soma(rep,'cli')),{acum:1})
   +'<div class="it">Por etapa reprovada</div>'+tabela('Etapa',linhasSoma(soma(rep,'etapa'),ETORD),{semTotal:0});

  /* 5 prazo */
  h+='<h3 class="ih">5 · Prazo médio real × previsto</h3><div class="it">Etapas concluídas com data real, em dias corridos desde o início da etapa. Etapas com data estimada ou sem data ficam de fora.</div>';
  var et2=ordena(Array.from(new Set(pz.map(function(x){return x.etapa}))),ETORD);
  if(!pz.length)h+='<div class="vz">Sem etapas concluídas com data real no período.</div>';
  else{h+='<div class="tw"><table><tr><th>Etapa</th><th>Previsto (dias)</th><th>Real (dias)</th><th>Diferença</th><th>Etapas</th></tr>';
    et2.forEach(function(e){var a=pz.filter(function(x){return x.etapa===e}),p=tot(a.map(function(x){return x.prev}))/a.length,r=tot(a.map(function(x){return x.real}))/a.length;h+='<tr><td>'+esc(e)+'</td><td>'+fmtD(p)+'</td><td>'+fmtD(r)+'</td><td style="font-weight:800;color:'+(r>p?'var(--risco,#c0392b)':'var(--extreme)')+'">'+(r>p?'+':'')+fmtD(r-p)+'</td><td>'+a.length+'</td></tr>'});
    h+='</table></div><div class="it">Desvio médio (real − previsto, em dias) por mês e cliente</div>'+tabelaMedia(media(pz,'cli',function(x){return x.real-x.prev}),1)}

  /* 6 exclusoes */
  h+='<h3 class="ih">6 · Exclusões (técnicos retirados do processo)</h3><div class="it">Por motivo</div>'
   +tabela('Motivo',linhasSoma(soma(ret,'mot'),MOT),{acum:1})
   +'<div class="it">Por cliente</div>'+tabela('Cliente',linhasSoma(soma(ret,'cli')),{semTotal:0});
  var cm=Array.from(new Set(ret.map(function(x){return x.cli}))).sort(),mm=ordena(Array.from(new Set(ret.map(function(x){return x.mot}))),MOT);
  if(ret.length){h+='<div class="it">Motivo × cliente (total no ano)</div><div class="tw"><table><tr><th>Motivo</th>'+cm.map(function(c){return'<th>'+esc(c)+'</th>'}).join('')+'<th class="t">Total</th></tr>';
    mm.forEach(function(m){var l=cm.map(function(c){return ret.filter(function(x){return x.mot===m&&x.cli===c}).length});h+='<tr><td>'+esc(m)+'</td>'+l.map(function(v){return'<td class="'+(v?'':'z')+'">'+(v||'·')+'</td>'}).join('')+'<td class="t">'+tot(l)+'</td></tr>'});
    h+='</table></div>'}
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
