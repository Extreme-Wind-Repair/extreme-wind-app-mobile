/* Gantt por técnico (Controle de Equipes) - 30/12/2026.
   Projeto atual = Bloco 1; próximos = Blocos 2 e 3. Regra: sem outra equipe nos Blocos 2/3, fica livre no dia seguinte ao término.
   Bloco 1/2: campo Data = término previsto. Bloco 3: Data = início, Duracao = prazo. Só leitura. Para desligar: remover a tag <script>. */
(function(){
'use strict';
var API='https://script.google.com/macros/s/AKfycbwIsF277Wg6QTnUDVU019h5QDzowR3ShJEdBVeNixVmWM8b_Wp-chTO0dNrcV3FVmY/exec';
var UFP={'b1-02':'PI','b1-03':'PI','b2-03':'PI','b2-04':'PI','b1-06':'BA','b1-07':'RN','b1-08':'BA','b1-09':'RN','b3-01':'RN','b3-02':'BA','b2-05':'RS','b3-03':'RS','b3-08':'Nuevo León (MX)','b3-09':'Nuevo León (MX)','b3-vm-santana-e2':'RS','b3-vm-serra-do-mel':'RN','b3-vm-uniao-ventos-e1':'RN','b3-vm-uniao-ventos-e2':'RN'};
var BASE=['Ativo','Aguardando convocação','Reserva','Backup','BDH - Aguardando em Casa'];
var DIA=864e5, TEC=[], SEM=0, aberto={};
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
 (d.parques||[]).forEach(function(p){
  if(p.Placeholder||!String(p.NomeParque||'').trim()||!/^b[123]$/.test(p.Bloco))return;
  var ini=null,fim=null,dt=data(p.Data);
  if(p.Bloco==='b3'){ini=dt;fim=somar(dt,p.Duracao);}else fim=dt;
  var col=colNome(p),visto={};
  (d.equipe||[]).forEach(function(r){if(String(r.ParkID)!==String(p.ParkID))return;var n=String(r[col]||'').trim();if(!n)return;var t=achar(n);
   if(!t){SEM++;return;}if(visto[t.mat])return;visto[t.mat]=1;
   t.al.push({b:p.Bloco,nome:String(p.NomeParque),uf:ufProj(p),ini:ini,fim:fim,vencido:p.Bloco!=='b3'&&fim&&fim<hoje(),cliente:String(p.Cliente||'')});});
 });
 lista.forEach(function(t){
  t.al.sort(function(a,b){return (a.b==='b1'?0:1)-(b.b==='b1'?0:1)||((a.ini||a.fim||0)-(b.ini||b.fim||0));});
  if(!t.al.length){t.livre=hoje();t.sit='ja';return;}
  if(t.al.some(function(a){return !a.fim;})){t.livre=null;t.sit='sem';return;}
  if(t.al.some(function(a){return a.vencido;})){t.livre=null;t.sit='venc';return;}
  var max=Math.max.apply(null,t.al.map(function(a){return +a.fim;}));t.livre=new Date(max+DIA+36e5);t.sit='data';
 });
 TEC=lista.filter(function(t){return t.al.length||BASE.indexOf(t.status)>-1;});
}

var CSS='#ganttTec{margin-bottom:20px;padding:16px 16px 12px;color:var(--text)}#ganttTec h2{margin:0 0 4px}#ganttTec .gt-nota{font-size:11.5px;color:var(--muted);margin-bottom:8px}'+
'#ganttTec .gt-f{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}#ganttTec .gt-f label{font-size:10.5px;color:var(--muted);display:flex;flex-direction:column;gap:2px}'+
'#ganttTec input,#ganttTec select,#ganttTec button{font:12px inherit;padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--text)}'+
'#ganttTec .gt-q{overflow:auto;max-height:560px;border:1px solid var(--line);border-radius:8px}#ganttTec table{border-collapse:separate;border-spacing:0;width:100%;min-width:900px;table-layout:fixed;font-size:11.5px}'+
'#ganttTec th,#ganttTec td{border-bottom:1px solid var(--line);padding:0;background:var(--card)}#ganttTec thead th{position:sticky;top:0;z-index:3;padding:6px 2px;font-size:10.5px;color:var(--muted)}'+
'#ganttTec .gt-n{width:250px;position:sticky;left:0;z-index:2;text-align:left;padding:4px 8px;border-right:1px solid var(--line);cursor:pointer}#ganttTec thead .gt-n{z-index:4;cursor:default}'+
'#ganttTec .gt-n b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ganttTec .gt-n small{color:var(--muted)}#ganttTec .gt-l{width:84px;text-align:center;font-weight:700}'+
'#ganttTec .gt-t{position:relative;height:34px}#ganttTec .gt-b{position:absolute;top:7px;height:20px;border-radius:4px;overflow:hidden;white-space:nowrap;font-size:10px;font-weight:700;line-height:20px;padding:0 4px;box-sizing:border-box;background:#1C8CE8;color:#fff}'+
'#ganttTec .gt-b.prev{background:#9CC7E8;color:#0B1A26}#ganttTec .gt-b.venc{background:#C0392B;color:#fff}#ganttTec .gt-h{position:absolute;top:0;bottom:0;width:2px;background:#F28C28}#ganttTec .gt-d td{padding:8px 10px;font-size:12px}';

function caixa(){
 var c=$('ganttTec');if(c)return c;
 var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
 c=document.createElement('div');c.id='ganttTec';c.className='grid-gantt card';
 var ref=$('ganttCampo');if(ref)ref.parentNode.insertBefore(c,ref.nextSibling);else document.body.appendChild(c);
 var h=hoje(),a=new Date(h.getFullYear(),h.getMonth(),1),z=new Date(h.getFullYear(),h.getMonth()+6,0);
 function f(rot,html){return '<label>'+rot+html+'</label>';}
 c.innerHTML='<h2>Planejamento por técnico</h2><div class="gt-nota" id="gtNota">Carregando…</div><div class="gt-f">'+
  f('Nome (separe vários por vírgula)','<input id="gtNome" type="search" size="26">')+f('De','<input id="gtDe" type="date" value="'+iso(a)+'">')+f('Até','<input id="gtAte" type="date" value="'+iso(z)+'">')+
  f('Livre até a data','<input id="gtLivre" type="date">')+f('UF onde mora','<select id="gtUf"></select>')+f('UF do atendimento','<select id="gtUfP"></select>')+
  f('Status','<select id="gtSt"></select>')+f('Nível','<select id="gtNv"></select>')+f('Projeto','<select id="gtPr"></select>')+f('&nbsp;','<button type="button" id="gtLimpa">Limpar filtros</button>')+
  '</div><div class="gt-q"><table><thead id="gtHead"></thead><tbody id="gtBody"></tbody></table></div>';
 c.addEventListener('input',desenhar);
 $('gtLimpa').onclick=function(){['gtNome','gtLivre','gtUf','gtUfP','gtSt','gtNv','gtPr'].forEach(function(i){$(i).value='';});$('gtDe').value=iso(a);$('gtAte').value=iso(z);desenhar();};
 $('gtBody').addEventListener('click',function(e){var n=e.target.closest('.gt-n');if(!n)return;var m=n.getAttribute('data-m');aberto[m]=!aberto[m];desenhar();});
 return c;
}
function opcoes(id,vals){var s=$(id),v=s.value;var u=vals.filter(function(x,i){return x&&vals.indexOf(x)===i;}).sort(function(a,b){return a.localeCompare(b,'pt-BR');});
 s.innerHTML='<option value="">Todos</option>'+u.map(function(x){return '<option>'+esc(x)+'</option>';}).join('');s.value=v;}
function todas(k){var r=[];TEC.forEach(function(t){t.al.forEach(function(a){r.push(a[k]);});});return r;}

function desenhar(){
 if(!$('gtBody'))return;
 var de=data($('gtDe').value),ate=data($('gtAte').value);if(!de||!ate||ate<=de)return;
 var fimJ=+ate+DIA,tot=fimJ-de,h=hoje(),nomes=$('gtNome').value.split(',').map(nz).filter(Boolean),lv=data($('gtLivre').value);
 var uf=$('gtUf').value,ufp=$('gtUfP').value,st=$('gtSt').value,nv=$('gtNv').value,pr=$('gtPr').value;
 var L=TEC.filter(function(t){
  if(nomes.length&&!nomes.some(function(n){return nz(t.nome).indexOf(n)>-1;}))return false;
  if(uf&&t.uf!==uf||st&&t.status!==st||nv&&t.nivel!==nv)return false;
  if(ufp&&!t.al.some(function(a){return a.uf===ufp;}))return false;
  if(pr&&!t.al.some(function(a){return a.nome===pr;}))return false;
  if(lv&&!(t.livre&&t.livre<=lv))return false;return true;});
 L.sort(function(a,b){return (a.al.length?0:1)-(b.al.length?0:1)||(a.livre?+a.livre:9e15)-(b.livre?+b.livre:9e15)||a.nome.localeCompare(b.nome,'pt-BR');});
 function pct(x){return Math.max(0,Math.min(100,(x-de)/tot*100));}
 var meses='',m=new Date(de.getFullYear(),de.getMonth(),1);
 while(m<=ate){var p=new Date(m.getFullYear(),m.getMonth()+1,1),x=pct(m),w=pct(p)-x;if(w>0)meses+='<span style="position:absolute;left:'+x+'%;width:'+w+'%;overflow:hidden">'+('0'+(m.getMonth()+1)).slice(-2)+'/'+String(m.getFullYear()).slice(-2)+'</span>';m=p;}
 $('gtHead').innerHTML='<tr><th class="gt-n">Técnico ('+L.length+')</th><th><div style="position:relative;height:14px">'+meses+'</div></th><th class="gt-l">Livre em</th></tr>';
 $('gtBody').innerHTML=L.map(function(t){
  var barras=t.al.map(function(a){var i=a.ini||(a.b==='b1'?de:h),f=a.vencido?h:(a.fim||somar(i,'2'));if(+f+DIA<=de||i>=fimJ)return '';var x=pct(i),w=pct(+f+DIA)-x;
   return '<div class="gt-b'+(a.vencido?' venc':a.b==='b1'?'':' prev')+'" style="left:'+x+'%;width:'+w+'%" title="'+esc(a.nome+' | '+a.uf+' | '+br(a.ini)+' a '+br(a.fim))+'">'+esc(a.nome)+'</div>';}).join('');
  if(h>=de&&h<fimJ)barras+='<div class="gt-h" style="left:'+pct(h)+'%"></div>';
  var livre=t.sit==='ja'?'já livre':t.sit==='sem'?'sem término':t.sit==='venc'?'<span style="color:#C0392B">término vencido</span>':br(t.livre);
  var linha='<tr><td class="gt-n" data-m="'+esc(t.mat)+'"><b title="'+esc(t.nome)+'">'+esc(t.nome)+'</b><small>'+esc([t.uf,t.nivel,t.status].filter(Boolean).join(' · '))+'</small></td><td><div class="gt-t">'+barras+'</div></td><td class="gt-l">'+livre+'</td></tr>';
  if(aberto[t.mat])linha+='<tr class="gt-d"><td colspan="3">'+(t.al.length?t.al.map(function(a){return '<div><b>'+(a.b==='b1'?'Atual':'Próximo (Bloco '+a.b.slice(1)+')')+':</b> '+esc(a.nome)+(a.uf?' · '+esc(a.uf):'')+' · início '+br(a.ini)+' · término previsto '+br(a.fim)+'</div>';}).join(''):'Sem projeto nos Blocos 1, 2 ou 3.')+'</td></tr>';
  return linha;}).join('')||'<tr><td colspan="3" style="padding:12px">Nenhum técnico com esses filtros.</td></tr>';
}

function carregar(){
 var A=window.EWAuth;if(!A||!A.post){setTimeout(carregar,1200);return;}
 caixa();
 Promise.all([fetch(API+'?_='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}),A.post({action:'indicarEquipes',modo:'statusListar'})]).then(function(r){
  var s=r[1];if(!s||!s.ok){$('gtNota').textContent='Sem acesso aos dados dos técnicos com este login.';return;}
  montar(r[0],s.tecnicos);
  opcoes('gtUf',TEC.map(function(t){return t.uf;}));opcoes('gtSt',TEC.map(function(t){return t.status;}));opcoes('gtNv',TEC.map(function(t){return t.nivel;}));
  opcoes('gtUfP',todas('uf'));opcoes('gtPr',todas('nome'));
  $('gtNota').textContent='Azul: projeto atual (Bloco 1). Azul claro: próximos (Blocos 2 e 3). Vermelho: término vencido. Sem outra equipe nos Blocos 2/3, o técnico fica livre no dia seguinte ao término. Clique no nome para ver o detalhe.'+(SEM?' Nomes em equipe não reconhecidos na lista: '+SEM+'.':'');
  desenhar();
 }).catch(function(){if($('gtNota'))$('gtNota').textContent='Não foi possível carregar. Recarregue a página.';});
}
carregar();setInterval(carregar,10*60*1000);
})();
