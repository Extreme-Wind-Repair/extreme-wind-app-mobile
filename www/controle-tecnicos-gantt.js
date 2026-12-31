/* Gantt por técnico (Controle de Equipes) - 30/12/2026.
   Projeto atual = Bloco 1; próximos = Blocos 2 e 3. Regra: sem outra equipe nos Blocos 2/3, fica livre no dia seguinte ao término.
   Bloco 1/2: campo Data = término previsto. Bloco 3: Data = início, Duracao = prazo. Só leitura. Para desligar: remover a tag <script>. */
(function(){
'use strict';
var API='https://script.google.com/macros/s/AKfycbwIsF277Wg6QTnUDVU019h5QDzowR3ShJEdBVeNixVmWM8b_Wp-chTO0dNrcV3FVmY/exec';
var UFP={'b1-02':'PI','b1-03':'PI','b2-03':'PI','b2-04':'PI','b1-06':'BA','b1-07':'RN','b1-08':'BA','b1-09':'RN','b3-01':'RN','b3-02':'BA','b2-05':'RS','b3-03':'RS','b3-08':'Nuevo León (MX)','b3-09':'Nuevo León (MX)','b3-vm-santana-e2':'RS','b3-vm-serra-do-mel':'RN','b3-vm-uniao-ventos-e1':'RN','b3-vm-uniao-ventos-e2':'RN'};
var BASE=['Ativo','Aguardando convocação','Reserva','Backup','BDH - Aguardando em Casa'];
var DIA=864e5, pergunta={}, OCULTOS=0, TEC=[], SEM=0, aberto={}, F={gtUf:{},gtUfP:{},gtSt:{},gtNv:{},gtPr:{}}, verPr=false;
function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function nz(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();}
function data(s){s=String(s||'').trim();var m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return new Date(+m[1],m[2]-1,+m[3]);m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);if(!m)return null;return new Date(m[3].length===2?2000+ +m[3]:+m[3],m[2]-1,+m[1]);}
function somar(d,txt){var m=String(txt||'').match(/(\d+(?:[.,]\d+)?)\s*(dia|sem|m[eê]s|ano)?/i);if(!m||!d)return null;var n=parseFloat(m[1].replace(',','.')),u=(m[2]||'m').toLowerCase(),x=new Date(d);
 if(u==='dia')x.setDate(x.getDate()+Math.round(n));else if(u==='sem')x.setDate(x.getDate()+Math.round(n*7));else if(u==='ano')x.setFullYear(x.getFullYear()+Math.round(n));else{x.setMonth(x.getMonth()+Math.floor(n));x.setDate(x.getDate()+Math.round((n%1)*30));}return x;}
function br(d){return d?('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2)+'/'+String(d.getFullYear()).slice(-2):'-';}
function hoje(){var d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate());}
function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function ufProj(p){var v=String(p.Estado||'').trim()||UFP[p.ParkID]||'';if(!v){var m=String(p.NomeParque||'').match(/^\s*(PI|RN|BA|CE|PE|PB|RS|MA|SC)\b/);if(m)v=m[1];}return v;}
function colNome(p){var c=String(p.ColunasEquipe||'Nome').split(',');for(var i=0;i<c.length;i++)if(/^\s*nome/i.test(c[i]))return 'Val'+(i+1);return 'Val1';}

function montar(d,tecs){
 var lista=Object.keys(tecs).map(function(k){var a=tecs[k];return {mat:String(a[0]),nome:String(a[1]),nivel:String(a[2]||''),uf:String(a[3]||''),status:String(a[4]||''),al:[]};});
 var porNome={};lista.forEach(function(t){porNome[nz(t.nome)]=t;});
 function achar(n){var k=nz(n);if(!k)return null;if(porNome[k])return porNome[k];var p=k.split(' ');if(p.length<2)return false;
  var c=lista.filter(function(t){var w=nz(t.nome).split(' ');return w[0]===p[0]&&p.every(function(x){return w.indexOf(x)>-1;});});return c.length===1?c[0]:false;}
 SEM=0;
 var TR=/^\s*TROCA\s*[·:\-]\s*/i,base={},trocas=[];
 (d.parques||[]).forEach(function(p){
  if(p.Placeholder||!String(p.NomeParque||'').trim()||!/^b[123]$/.test(p.Bloco))return;
  if(TR.test(p.NomeParque)){trocas.push(p);return;}
  var ini=null,fim=null,dt=data(p.Data);
  if(p.Bloco!=='b1'){ini=mobil(p)||dt;fim=somar(dt,p.Duracao);}else fim=dt;
  var col=colNome(p),visto={},eq=base[nz(p.NomeParque)]={p:p,col:col,fim:fim,m:visto};
  (d.equipe||[]).forEach(function(r){if(String(r.ParkID)!==String(p.ParkID))return;var n=String(r[col]||'').trim();if(!n)return;var t=achar(n);
   if(!t){SEM++;return;}if(visto[t.mat])return;visto[t.mat]=t;
   t.al.push({b:p.Bloco,nome:String(p.NomeParque),uf:ufProj(p),ini:ini,fim:fim,vencido:p.Bloco!=='b3'&&fim&&fim<hoje(),cliente:String(p.Cliente||'')});});
 });
 /* Cards "TROCA · <equipe>": quem sai fica livre na data do card; quem entra assume a equipe nessa data até o término dela. */
 trocas.forEach(function(p){
  var nome=String(p.NomeParque).replace(TR,''),eq=base[nz(nome)],dt=data(p.Data),col=colNome(p);
  (d.equipe||[]).forEach(function(r){if(String(r.ParkID)!==String(p.ParkID))return;var n=String(r[col]||'').trim();if(!n)return;var t=achar(n);
   if(!t){SEM++;return;}
   var obs=Object.keys(r).filter(function(k){return /^Val/.test(k);}).map(function(k){return String(r[k]||'');}).join(' | ');
   var m=obs.match(/no lugar d[eoa]\s+([^(|]+)/i),sai=null;
   if(m&&eq){var w=nz(m[1]).split(' ');var c=Object.keys(eq.m).map(function(k){return eq.m[k];}).filter(function(x){var z=nz(x.nome).split(' ');return x!==t&&w.every(function(y){return z.indexOf(y)>-1;});});if(c.length===1)sai=c[0];}
   if(sai)sai.saida={data:dt,entra:t.nome};
   if(sai)sai.al.forEach(function(a,i){if(a.nome!==String(eq.p.NomeParque))return;
     if(!dt){a.nota='troca sem data: entra '+t.nome;return;}
     if(dt<=hoje()){sai.al.splice(i,1);return;}
     a.fim=new Date(+dt-DIA+36e5);a.vencido=false;a.nota='sai em '+br(dt)+', entra '+t.nome;});
   if(eq&&eq.m[t.mat])return;
   var alvo=eq?eq.p:p;
   t.al.push({b:'b3',nome:String(alvo.NomeParque),uf:ufProj(alvo),ini:mobil(p)||dt,fim:eq?eq.fim:(dt?somar(dt,p.Duracao):null),vencido:false,cliente:String(alvo.Cliente||''),
     nota:(sai?'entra no lugar de '+sai.nome:'entra pela troca')+(dt?' em '+br(dt):' (sem data)')});
   if(eq)eq.m[t.mat]=t;
  });
 });
 lista.forEach(function(t){
  t.al.sort(function(a,b){return (a.b==='b1'?0:1)-(b.b==='b1'?0:1)||((a.ini||a.fim||0)-(b.ini||b.fim||0));});
  if(!t.al.length){t.livre=hoje();t.sit='ja';return;}
  if(t.al.some(function(a){return !a.fim;})){t.livre=null;t.sit='sem';return;}
  if(t.al.some(function(a){return a.vencido;})){t.livre=null;t.sit='venc';return;}
  var max=Math.max.apply(null,t.al.map(function(a){return +a.fim;}));t.livre=new Date(max+DIA+36e5);t.sit='data';
 });
 /* Indisponível que ainda consta em equipe (o substituto não assumiu) fica no final, em vermelho; sem equipe, sai. */
 OCULTOS=lista.filter(function(t){return t.status==='Indisponível'&&!t.al.length;}).length;
 TEC=lista.filter(function(t){return t.al.length||(t.status!=='Indisponível'&&(t.saida||BASE.indexOf(t.status)>-1));});
}

/* Blocos 2 e 3 comecam na mobilizacao da Reuniao Diaria (mesma regra do Gantt de campo). */
function mobil(p){var m=window.ewMob?window.ewMob(p):'';return m?new Date(+m.slice(0,4),+m.slice(5,7)-1,+m.slice(8,10)):null;}
var CSS='#ganttTec{margin-bottom:20px;padding:16px 16px 12px;color:var(--text)}#ganttTec h2{margin:0 0 4px}#ganttTec .gt-nota{font-size:11.5px;color:var(--muted);margin-bottom:8px}'+
'#ganttTec .gt-f{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}#ganttTec .gt-f label{font-size:10.5px;color:var(--muted);display:flex;flex-direction:column;gap:2px}'+
'#ganttTec input,#ganttTec select,#ganttTec button{font:12px inherit;padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--text)}'+
'#ganttTec .gt-q{overflow:auto;max-height:560px;border:1px solid var(--line);border-radius:8px}#ganttTec table{border-collapse:separate;border-spacing:0;width:100%;min-width:900px;table-layout:fixed;font-size:11.5px}'+
'#ganttTec th,#ganttTec td{border-bottom:1px solid var(--line);padding:0;background:var(--card)}#ganttTec thead th{position:sticky;top:0;z-index:3;padding:6px 2px;font-size:10.5px;color:var(--muted)}'+
'#ganttTec .gt-n{width:250px;position:sticky;left:0;z-index:2;text-align:left;padding:4px 8px;border-right:1px solid var(--line);cursor:pointer}#ganttTec thead .gt-n{z-index:4;cursor:default}'+
'#ganttTec .gt-n b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ganttTec .gt-n small{color:var(--muted)}#ganttTec .gt-l{width:84px;text-align:center;font-weight:700}#ganttTec .gt-off .gt-n b,#ganttTec .gt-off small,#ganttTec .gt-x{color:#FF6B5E}#ganttTec .gt-off .gt-b{background:#C0392B;color:#fff}#ganttTec .gt-i{width:150px;text-align:center;font-size:11px;padding:3px}'+
'#ganttTec .gt-t{position:relative;height:34px}#ganttTec .gt-b{position:absolute;top:7px;height:20px;border-radius:4px;overflow:hidden;white-space:nowrap;font-size:10px;font-weight:700;line-height:20px;padding:0 4px;box-sizing:border-box;background:#1C8CE8;color:#fff}'+
'#ganttTec .gt-b.prev{background:#9CC7E8;color:#0B1A26}#ganttTec .gt-b.venc{background:#C0392B;color:#fff}#ganttTec .gt-h{position:absolute;top:0;bottom:0;width:2px;background:#F28C28}#ganttTec .gt-d td{padding:8px 10px;font-size:12px}'+
'#ganttTec .gt-g{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:6px}#ganttTec .gt-g>span{font-size:10.5px;color:var(--muted);width:112px}'+
'#ganttTec button{cursor:pointer;border-radius:16px;padding:4px 11px;font-size:11.5px}#ganttTec button.on{background:#F28C28 !important;border-color:#F28C28 !important;color:#fff !important;font-weight:700}';

function caixa(){
 var c=$('ganttTec');if(c)return c;
 var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
 c=document.createElement('div');c.id='ganttTec';c.className='grid-gantt card';
 var ref=$('ganttCampo');if(ref)ref.parentNode.insertBefore(c,ref.nextSibling);else document.body.appendChild(c);
 var h=hoje(),a=new Date(h.getFullYear(),h.getMonth(),1),z=new Date(h.getFullYear(),h.getMonth()+6,0);
 function f(rot,html){return '<label>'+rot+html+'</label>';}
 function g(rot,id,html){return '<div class="gt-g"><span>'+rot+'</span><div class="gt-g" style="margin:0;flex:1" id="'+id+'">'+(html||'')+'</div></div>';}
 function bt(a,v,t){return '<button type="button" data-'+a+'="'+v+'">'+t+'</button>';}
 c.innerHTML='<h2>Planejamento por técnico</h2><div class="gt-nota" id="gtNota">Carregando…</div><div class="gt-f">'+
  f('Nome (separe vários por vírgula)','<input id="gtNome" type="search" size="30">')+f('De','<input id="gtDe" type="date" value="'+iso(a)+'">')+f('Até','<input id="gtAte" type="date" value="'+iso(z)+'">')+
  f('Livre até a data','<input id="gtLivre" type="date">')+f('&nbsp;','<button type="button" id="gtLimpa">Limpar filtros</button>')+'</div>'+
  g('Período','gtPer',bt('per',3,'3 meses')+bt('per',6,'6 meses')+bt('per',12,'12 meses'))+
  g('Fica livre','gtQd',bt('qd',0,'Hoje')+bt('qd',15,'em 15 dias')+bt('qd',30,'em 30 dias')+bt('qd',60,'em 60 dias'))+
  g('Status','gtSt')+g('Nível','gtNv')+g('UF onde mora','gtUf')+g('UF do atendimento','gtUfP')+
  g('Projeto','gtPrG','<button type="button" id="gtVerPr">Escolher projeto ▾</button><div class="gt-g" id="gtPr" style="display:none;margin:0;width:100%"></div>')+
  '<div id="gtMsg" style="font-size:12px;font-weight:700;margin:4px 0"></div><div class="gt-q"><table><thead id="gtHead"></thead><tbody id="gtBody"></tbody></table></div>';
 c.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var d=b.dataset;
  if(d.ind){responder(d.m,d.ind);return;}
  if(b.id==='gtVerPr'){verPr=!verPr;$('gtPr').style.display=verPr?'flex':'none';return;}
  if(b.id==='gtLimpa'){Object.keys(F).forEach(function(k){F[k]={};});$('gtNome').value='';$('gtLivre').value='';$('gtDe').value=iso(a);$('gtAte').value=iso(z);}
  else if(d.per){$('gtDe').value=iso(a);$('gtAte').value=iso(new Date(a.getFullYear(),a.getMonth()+ +d.per,0));}
  else if(d.qd!==undefined){var x=hoje();x.setDate(x.getDate()+ +d.qd);$('gtLivre').value=$('gtLivre').value===iso(x)?'':iso(x);}
  else if(d.g){if(F[d.g][d.v])delete F[d.g][d.v];else F[d.g][d.v]=1;}
  marcar();desenhar();});
 c.addEventListener('input',function(){marcar();desenhar();});
 $('gtBody').addEventListener('click',function(e){var n=e.target.closest('.gt-n');if(!n)return;var m=n.getAttribute('data-m');aberto[m]=!aberto[m];desenhar();});
 return c;
}
function opcoes(id,vals){var u=vals.filter(function(x,i){return x&&vals.indexOf(x)===i;}).sort(function(a,b){return a.localeCompare(b,'pt-BR');});
 $(id).innerHTML=u.map(function(x){return '<button type="button" data-g="'+id+'" data-v="'+esc(x)+'">'+esc(x)+'</button>';}).join('');}
function marcar(){
 var c=$('ganttTec'),h=hoje(),lv=$('gtLivre').value;
 [].forEach.call(c.querySelectorAll('button[data-g]'),function(b){b.classList.toggle('on',!!F[b.dataset.g][b.dataset.v]);});
 [].forEach.call(c.querySelectorAll('button[data-qd]'),function(b){var x=new Date(h);x.setDate(x.getDate()+ +b.dataset.qd);b.classList.toggle('on',lv===iso(x));});
 var a=new Date(h.getFullYear(),h.getMonth(),1);
 [].forEach.call(c.querySelectorAll('button[data-per]'),function(b){b.classList.toggle('on',$('gtDe').value===iso(a)&&$('gtAte').value===iso(new Date(a.getFullYear(),a.getMonth()+ +b.dataset.per,0)));});
 var n=Object.keys(F.gtPr).length;$('gtVerPr').textContent=n?'Projetos escolhidos: '+n+' ▾':'Escolher projeto ▾';$('gtVerPr').classList.toggle('on',!!n);
}
/* Quem é substituído: pergunta "ficará indisponível?". Sim grava o status no portal (a sincronização leva para a VAGAS). */
function chave(t){return 'gtNao:'+t.mat+':'+(t.saida&&t.saida.data?iso(t.saida.data):'sd');}
function respondeuNao(t){try{return localStorage.getItem(chave(t))==='1';}catch(e){return false;}}
function celulaInd(t){
 if(t.status==='Indisponível')return '<b class="gt-x">Indisponível</b>';
 if(!t.saida)return '';
 var m=esc(t.mat),p=pergunta[t.mat];
 function b(a,txt){return '<button type="button" data-ind="'+a+'" data-m="'+m+'">'+txt+'</button>';}
 if(p==='salvando')return 'Salvando…';
 if(p&&p!=='abrir')return '<span style="color:#C0392B">'+esc(p)+'</span><br>'+b('abrir','Tentar de novo');
 if(p==='abrir'){var onde=t.al.map(function(a){return a.nome;}).join(', ');
  return '<b>Ficará indisponível?</b>'+(onde?'<br><small style="color:#C0392B">Ainda consta em: '+esc(onde)+'</small>':'')+'<br>'+b('sim','Sim')+' '+b('nao','Não');}
 if(respondeuNao(t))return '<small>Segue disponível</small> '+b('abrir','rever');
 return b('abrir','Indisponível?');
}
function responder(mat,a){
 var t=TEC.filter(function(x){return x.mat===mat;})[0];if(!t||!t.saida)return;
 if(a==='abrir'){try{localStorage.removeItem(chave(t));}catch(e){}pergunta[mat]='abrir';return desenhar();}
 if(a==='nao'){try{localStorage.setItem(chave(t),'1');}catch(e){}delete pergunta[mat];return desenhar();}
 var onde=t.al.map(function(x){return x.nome;}).join(', ');
 var motivo=('Substituído'+(t.saida.data?' em '+br(t.saida.data):'')+' por '+t.saida.entra+' (Gantt)'+(onde?'. Ciente de que consta em: '+onde:'')).slice(0,200);
 pergunta[mat]='salvando';desenhar();
 if(window.EWAuth._bloq)delete window.EWAuth._bloq['indicarEquipes|statusSalvar'];
 window.EWAuth.post({action:'indicarEquipes',modo:'statusSalvar',mat:String(mat),status:'Indisponível',motivo:motivo}).then(function(r){
  if(!r||r.ok!==true)throw new Error(r&&r.motivo==='NEGADO'?'sem permissão':(r&&(r.error||r.motivo))||'sem resposta');
  delete pergunta[mat];t.status='Indisponível';if(!t.al.length){TEC=TEC.filter(function(x){return x.mat!==mat;});OCULTOS++;}desenhar();
  $('gtMsg').textContent=t.nome+' marcado como Indisponível. A VAGAS é atualizada na próxima sincronização.';
 }).catch(function(e){pergunta[mat]='Não salvou: '+(e&&e.message);desenhar();});
}
function todas(k){var r=[];TEC.forEach(function(t){t.al.forEach(function(a){r.push(a[k]);});});return r;}

function desenhar(){
 if(!$('gtBody'))return;
 var de=data($('gtDe').value),ate=data($('gtAte').value);if(!de||!ate||ate<=de)return;
 var fimJ=+ate+DIA,tot=fimJ-de,h=hoje(),nomes=$('gtNome').value.split(',').map(nz).filter(Boolean),lv=data($('gtLivre').value);
 function sel(g,v){return !Object.keys(F[g]).length||!!F[g][v];}
 function alg(g,k,t){return !Object.keys(F[g]).length||t.al.some(function(a){return F[g][a[k]];});}
 var L=TEC.filter(function(t){
  if(nomes.length&&!nomes.some(function(n){return nz(t.nome).indexOf(n)>-1;}))return false;
  if(!sel('gtUf',t.uf)||!sel('gtSt',t.status)||!sel('gtNv',t.nivel)||!alg('gtUfP','uf',t)||!alg('gtPr','nome',t))return false;
  if(lv&&!(t.livre&&t.livre<=lv))return false;return true;});
 L.sort(function(a,b){return (a.status==='Indisponível'?1:0)-(b.status==='Indisponível'?1:0)||(a.al.length?0:1)-(b.al.length?0:1)||(a.livre?+a.livre:9e15)-(b.livre?+b.livre:9e15)||a.nome.localeCompare(b.nome,'pt-BR');});
 function pct(x){return Math.max(0,Math.min(100,(x-de)/tot*100));}
 var meses='',m=new Date(de.getFullYear(),de.getMonth(),1);
 while(m<=ate){var p=new Date(m.getFullYear(),m.getMonth()+1,1),x=pct(m),w=pct(p)-x;if(w>0)meses+='<span style="position:absolute;left:'+x+'%;width:'+w+'%;overflow:hidden">'+('0'+(m.getMonth()+1)).slice(-2)+'/'+String(m.getFullYear()).slice(-2)+'</span>';m=p;}
 $('gtHead').innerHTML='<tr><th class="gt-n">Técnico ('+L.length+')</th><th><div style="position:relative;height:14px">'+meses+'</div></th><th class="gt-l">Livre em</th><th class="gt-i">Substituído</th></tr>';
 $('gtBody').innerHTML=L.map(function(t){
  var barras=t.al.map(function(a){var i=a.ini||(a.b==='b1'?de:h),f=a.vencido?h:(a.fim||somar(i,'2'));if(+f+DIA<=de||i>=fimJ)return '';var x=pct(i),w=pct(+f+DIA)-x;
   return '<div class="gt-b'+(a.vencido?' venc':a.b==='b1'?'':' prev')+'" style="left:'+x+'%;width:'+w+'%" title="'+esc(a.nome+' | '+a.uf+' | '+br(a.ini)+' a '+br(a.fim)+(a.nota?' | '+a.nota:''))+'">'+esc(a.nome)+'</div>';}).join('');
  if(h>=de&&h<fimJ)barras+='<div class="gt-h" style="left:'+pct(h)+'%"></div>';
  var livre=t.sit==='ja'?'já livre':t.sit==='sem'?'sem término':t.sit==='venc'?'<span style="color:#C0392B">término vencido</span>':br(t.livre);
  var linha='<tr'+(t.status==='Indisponível'?' class="gt-off"':'')+'><td class="gt-n" data-m="'+esc(t.mat)+'"><b title="'+esc(t.nome)+'">'+esc(t.nome)+'</b><small>'+esc([t.uf,t.nivel,t.status].filter(Boolean).join(' · '))+'</small></td><td><div class="gt-t">'+barras+'</div></td><td class="gt-l">'+livre+'</td><td class="gt-i">'+celulaInd(t)+'</td></tr>';
  if(aberto[t.mat])linha+='<tr class="gt-d"><td colspan="4">'+(t.al.length?t.al.map(function(a){return '<div><b>'+(a.b==='b1'?'Atual':'Próximo (Bloco '+a.b.slice(1)+')')+':</b> '+esc(a.nome)+(a.uf?' · '+esc(a.uf):'')+' · início '+br(a.ini)+' · término previsto '+br(a.fim)+(a.nota?' · <b>'+esc(a.nota)+'</b>':'')+'</div>';}).join(''):'Sem projeto nos Blocos 1, 2 ou 3.')+'</td></tr>';
  return linha;}).join('')||'<tr><td colspan="4" style="padding:12px">Nenhum técnico com esses filtros.</td></tr>';
}

var ultima=0;
/* Datas vêm sempre dos cards dos Blocos 1, 2 e 3: relê a cada 2 min, no botão Atualizar e ao voltar para a tela. */
function reler(forcar){if(document.hidden||(!forcar&&Date.now()-ultima<30000))return;carregar();}
function gatilhos(c){
 document.addEventListener('visibilitychange',function(){reler();});
 window.addEventListener('focus',function(){reler();});
 document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('button');if(b&&b.textContent.trim()==='Atualizar')reler(true);},true);
 if(window.IntersectionObserver)new IntersectionObserver(function(l){if(l[l.length-1].isIntersecting)reler();}).observe(c);
}
function carregar(){
 var A=window.EWAuth;if(!A||!A.post){setTimeout(carregar,1200);return;}
 var novo=!$('ganttTec'),c=caixa();ultima=Date.now();if(novo)gatilhos(c);
 Promise.all([fetch(API+'?_='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}),A.post({action:'indicarEquipes',modo:'statusListar'})]).then(function(r){
  var s=r[1];if(!s||!s.ok){$('gtNota').textContent='Sem acesso aos dados dos técnicos com este login.';return;}
  montar(r[0],s.tecnicos);
  opcoes('gtUf',TEC.map(function(t){return t.uf;}));opcoes('gtSt',TEC.map(function(t){return t.status;}));opcoes('gtNv',TEC.map(function(t){return t.nivel;}));
  opcoes('gtUfP',todas('uf'));opcoes('gtPr',todas('nome'));
  $('gtNota').textContent='Azul: projeto atual (Bloco 1). Azul claro: próximos (Blocos 2 e 3), a partir da data de mobilização. Vermelho: término vencido. Sem outra equipe nos Blocos 2/3, o técnico fica livre no dia seguinte ao término. Trocas (cards TROCA): quem sai fica livre na data da troca; quem entra assume a partir dela. Clique no nome para ver o detalhe.'+(OCULTOS?' Indisponíveis fora do gráfico: '+OCULTOS+'.':'')+(SEM?' Nomes em equipe não reconhecidos na lista: '+SEM+'.':'');
  marcar();desenhar();
 }).catch(function(){if($('gtNota'))$('gtNota').textContent='Não foi possível carregar. Recarregue a página.';});
}
carregar();setInterval(function(){reler();},2*60*1000);
})();
