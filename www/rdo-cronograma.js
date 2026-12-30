/* RD-CRONOGRAMA v1 (03/12/2026, Robson): novo layout dos Blocos 2 e 3 da Reuniao Diaria.
   - Entra no topo dos cards de b2/b3 (nao altera o Bloco 1). O layout atual continua no card (botao "Ver layout atual") e seus dados seguem sendo gravados.
   - Dados do cronograma: coluna "Cronograma" (JSON) da aba RD_Parques. Campos do cabecalho gravam nas colunas que ja existem (Data, Duracao, Supervisor, Cliente, Cidade, Estado).
   - Tema: usa as variaveis da propria pagina (modo noturno e diurno). Para desligar: remova o <script src="rdo-cronograma.js"> da pagina. */
(function(){
'use strict';
if (window.RDCron) return;
const DIA=864e5;
const G=n=>{try{return (0,eval)(n);}catch(e){return undefined;}};   // acesso aos top-level da pagina (DATA, LOGOS, apiPost...)
const hojeISO=()=>{const d=new Date();return new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())).toISOString().slice(0,10);};
const ms=s=>s?Date.parse(s+'T00:00:00Z'):null;
const adda=(d,n)=>new Date(ms(d)+n*DIA).toISOString().slice(0,10);
const fmt=s=>(s&&s!=='sd')?s.split('-').reverse().join('/'):'—';
const dias=(a,b)=>Math.round((ms(b)-ms(a))/DIA);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const addBiz=(d,n)=>{let c=0,x=d;for(;;){const w=new Date(ms(x)).getUTCDay();if(w!==0&&w!==6){c++;if(c===n)return x;}x=adda(x,1);}};
/* 05/12/2026 (Robson): prazo de aprovação do CLIENTE FINAL (dias úteis) após a aprovação da Prevent, qualquer fabricante. Sem cliente final na lista: 5. Aprovações (Prevent/Data Life/Cliente final) = dias ÚTEIS; etapas da Extreme = dias corridos. */
const PRAZO_CLI=[['AUREN',3],['VOLTALIA',5],['COPEL',7],['CPFL',7],['ENGIE',5],['ELETROSUL',7],['OMEGA',5],['SERENA',5]];
const cliDias=()=>{try{if(!P)return 5;const c=' '+norm(P.p&&P.p.Cliente)+' ';for(const [n,d] of PRAZO_CLI)if(c.indexOf(' '+n+' ')>=0)return d;}catch(e){}return 5;};
const dur=k=>k===3||k===5?1:k===0?2:k===4?cliDias():k===6?3:2;
const BIZ={0:1,4:1}, AUTO={0:1,1:1,2:1,3:1,4:1,5:1,6:1};
const calcPrazo=(k,ini)=>BIZ[k]?addBiz(ini,dur(k)):adda(ini,dur(k)-1);
const ordC=ge=>ge?[0,1,2,3,4,5,6,7]:[1,2,3,0,4,5,6,7];
const dtOf=e=>(e.feito&&e.feito!=='sd')?e.feito:e.prazo;
const f11=e=>!e.st&&e.id==='1.1';
let P=null;   /* estado do card em uso (todas as funcoes abaixo trabalham sobre P) */

/* 18/12: Dupla gravada no card novo (Cronograma n=2). rdo-equipes.js e espelhado do Dropbox a cada 10 min e apaga edicao feita no GitHub; por isso o gancho fica aqui. So age com Formacao=Dupla visivel no Novo projeto. */
(function(){var ok=false;function gancho(){if(ok)return true;if(typeof window.apiPost!=='function')return false;ok=true;var orig=window.apiPost;window.apiPost=function(payload){var pid=null;try{if(payload&&payload.action==='addRow'&&payload.sheet==='RD_Parques'&&payload.template&&String(payload.template.ParkID||'').indexOf('b3-novo-')===0){var f=document.getElementById('rdoeqMFor');if(f&&f.value==='2'&&!f.closest('[hidden]'))pid=payload.template.ParkID;}}catch(e){}var pr=orig.apply(this,arguments);if(!pid)return pr;Promise.resolve(pr).then(function(){var n=0,t=setInterval(function(){n++;var L=(typeof DATA!=='undefined'&&DATA&&DATA.parques)||[];var p=L.filter(function(x){return x.ParkID===pid;})[0];if(p&&p._row){clearInterval(t);var J={};try{J=JSON.parse(p.Cronograma||'{}')||{};}catch(e){}if(J.n===2)return;J.v=1;J.n=2;orig({action:'updateCell',sheet:'RD_Parques',row:p._row,field:'Cronograma',value:JSON.stringify(J)});}else if(n>40)clearInterval(t);},1000);});return pr;};return true;}if(!gancho()){var t=setInterval(function(){if(gancho())clearInterval(t);},500);setTimeout(function(){clearInterval(t);},20000);}})();
const ESTADOS={};   /* ParkID -> estado do card (usado pelo botao Substituir tecnico) */
/* k = tipo da etapa. GE: Data Life primeiro. Demais (Siemens/Nordex): ordem Prevent. */
const ETAPAS=[
 {dica:'2 dias úteis',get t(){return P.ge?'Aprovação Data Life':'Aprovação Prevent (Tdoc)'},get rp(){return P.ge?'na Aprovação Data Life':'na Aprovação Prevent (Tdoc)'},get full(){return (P.ge?'Aprovação Data Life':'Aprovação Prevent (Tdoc)')+' (padrão 2 dias úteis)';}},
 {dica:'2 dias',rp:'na Abertura do portal',t:'Abertura no sistema do cliente',full:'Solicitação de Abertura do Projeto no Sistema do Cliente'},
 {dica:'2 dias',rp:'na Documentação do técnico',t:'Documentação do técnico',full:'Tramitação de Documentação do Técnico'},
 {dica:'1 dia',get rp(){return P.ge?'no E-mail do cliente':'na Solicitação de Análise por e-mail';},get t(){return P.ge?'E-mail para o cliente':'Solicitando Análise por e-mail';},get full(){return P.ge?'Envio de E-mail para o Cliente':'Solicitação de Análise (Prevent) por E-mail';}},
 {rp:'na Aprovação do cliente',t:'Aprovação do cliente',get dica(){return cliDias()+' dias úteis'},get full(){return 'Prazo de Aprovação Cliente Final ('+cliDias()+' dias úteis)';}},
 {dica:'1 dia',rp:'no Agendamento da integração',t:'Agendamento da integração',full:'Solicitação de Agendamento de Integração'},
 {t:'Mobilização (Almox., Frotas, Log.)',dica:'3 dias',full:'Mobilização dos técnicos - Almoxarifado, Frotas e Logística (padrão 3 dias corridos)'},
 {t:'Liberado para integração',dica:'1 dia após a mobilização',final:true,full:'Data Liberado para Integração'}
];
/* ===== estado a partir da pagina ===== */
const API=()=>G('apiPost');
const DATAx=()=>G('DATA');
function idData(id){const m=/^[a-z0-9]+-novo-([a-z0-9]+)-/.exec(id||'');if(!m)return null;const t=parseInt(m[1],36);if(!t||t<1.5e12||t>2.5e12)return null;const d=new Date(t);return new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())).toISOString().slice(0,10);}
function parseBR(s){const m=/^\s*'?(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*$/.exec(String(s||''));if(!m)return '';let y=+m[3];if(y<100)y+=2000;return y+'-'+String(+m[2]).padStart(2,'0')+'-'+String(+m[1]).padStart(2,'0');}
function diasDuracao(t){const m=/(\d+)\s*(dia|semana|m[eê]s)/i.exec(String(t||''));if(!m)return null;const n=+m[1],u=m[2].toLowerCase();return u.startsWith('dia')?n:u.startsWith('sem')?n*7:n*30;}
const nomeLimpo=v=>String(v||'').replace(/\s*[—–-]\s*[A-Z]{2}\s*$/,'').replace(/\s*\(backup\)\s*/i,'').trim();
const nomeCompleto=n=>{const t=nomeLimpo(n).toLowerCase().split(' ').filter(Boolean);const mi=new Set(['de','da','do','das','dos','e']);return t.map((w,i)=>(i>0&&mi.has(w))?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ');};
const CT={mapa:null,fl:null,pend:false}; const TN={mat:null,nome:null,pend:false}; function nivelDe(c,nome){if(!TN.mat)return '';const a=c&&c.mat?TN.mat[String(c.mat)]:'';return a||TN.nome[normN(nomeLimpo(nome))]||'';} function carregarNiveis(){if(TN.mat||TN.pend||window.RDC_PDF)return;const A=window.EWAuth;if(!A||!A.post){setTimeout(carregarNiveis,1500);return;}TN.pend=true;Promise.race([A.post({action:'indicarEquipes',modo:'tecnicos'}).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),8000))]).then(j=>{const rows=(j&&j.ok&&Array.isArray(j.tecnicos))?j.tecnicos:null;if(!rows||!rows.length){TN.tent=(TN.tent||0)+1;if(TN.tent<3)setTimeout(carregarNiveis,60000);return;}const m={},n={};rows.forEach(r=>{const nv=String(r[2]||'').trim().toUpperCase();if(!/^N[123]$/.test(nv))return;m[String(r[0])]=nv;const k=normN(r[1]);if(k)n[k]=nv;});TN.mat=m;TN.nome=n;Object.keys(ESTADOS).forEach(id=>{try{P=ESTADOS[id];render(ESTADOS[id]);}catch(e){}});}).catch(()=>{}).finally(()=>{TN.pend=false;});}
const normN=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z ]/g,' ').replace(/\s+/g,' ').trim();
function foneFmt(d){d=String(d||'').replace(/\D/g,'');if(d.length===11)return '('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7);if(d.length===10)return '('+d.slice(0,2)+') '+d.slice(2,6)+'-'+d.slice(6);return d;}
function acharContato(nome){if(!CT.mapa)return null;const n=normN(nomeLimpo(nome));if(!n)return null;if(CT.mapa[n])return CT.mapa[n];const t=n.split(' ');const k=t[0]+' '+t[t.length-1];const a=CT.fl[k];if(a&&a.length===1)return a[0];if(t.length>=2&&CT.lista){const s=CT.lista.filter(o=>t.every(w=>o.tk.indexOf(w)>=0));if(s.length===1)return s[0];}return null;}
function nomeHtml(nome){const c=acharContato(nome);const full=nomeCompleto(c&&c.nome?c.nome:nome);let h=esc(full);if(c&&c.mat)h='<span class="nm" data-mat="'+esc(c.mat)+'">'+h+'</span>';{const nv=nivelDe(c,nome);if(nv)h+='<span class="irata" title="Nível IRATA" style="margin-left:6px;padding:0 5px;border-radius:4px;background:#1C8CE8;color:#fff;font-size:.8em;font-weight:700">'+nv+'</span>';} if(c&&c.tel&&!window.RDC_PDF){const d=c.tel.replace(/\D/g,'');h+='<span class="fone">&middot; <a href="tel:+55'+d+'" onclick="event.stopPropagation()">'+esc(foneFmt(d))+'</a></span>';}return h;}
function carregarContatos(){if((CT.mapa&&!CT.fb)||CT.pend||window.RDC_PDF)return;const A=window.EWAuth;if(!A||!A.post){setTimeout(carregarContatos,1500);return;}CT.pend=true;
  Promise.race([A.post({action:'indicarEquipes',modo:'contatos'}).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),8000))]).then(async j=>{let rows=(j&&j.ok&&Array.isArray(j.contatos))?j.contatos:null;let fb=false;/* 14/12/2026: se a lista de contatos vier vazia ou falhar, usa a lista de tecnicos (sem telefone) para a busca do Indicar tecnico nao ficar sem ninguem; tenta os contatos de novo a cada 60 s. */if(!rows||!rows.length){try{const NO=G('NOMES_OFICIAIS');const ks=NO?Object.keys(NO):[];if(ks.length){rows=ks.map(n=>['N:'+n,n,'']);fb=true;}}catch(e){}}if(!rows||!rows.length){setTimeout(carregarContatos,15000);return;}if(fb){CT.fb=true;setTimeout(carregarContatos,60000);if(CT.mapa)return;}else CT.fb=false;const m={},fl={};rows.forEach(r=>{const nm=normN(r[1]);if(!nm)return;const o={mat:String(r[0]),nome:String(r[1]),tel:String(r[2]||''),tk:nm.split(' ')};m[nm]=o;const t=nm.split(' ');const k=t[0]+' '+t[t.length-1];(fl[k]=fl[k]||[]).push(o);});CT.mapa=m;CT.fl=fl;CT.lista=Object.keys(m).map(x=>m[x]);Object.keys(ESTADOS).forEach(id=>{try{P=ESTADOS[id];render(ESTADOS[id]);}catch(e){}});}).catch(()=>{}).finally(()=>{CT.pend=false;});}
const curto=n=>{const t=nomeLimpo(n).toLowerCase().split(' ').filter(Boolean);const c=w=>w.charAt(0).toUpperCase()+w.slice(1);return t.length?c(t[0])+(t.length>1?' '+c(t[t.length-1]):''):'';};
function novoTec(nome,esc0,ge){return {nome,esc:esc0,open:false,sub:{},et:ordC(ge).map((k,i)=>({k,id:'1.'+(i+1),prazo:null,feito:null}))};}
function reordenar(t,ge){if(t.et.some(e=>e.st))return;const O=ordC(ge);if(t.et.every((e,i)=>e.k===O[i]))return;t.et.sort((a,b)=>O.indexOf(a.k)-O.indexOf(b.k));t.et.forEach((e,i)=>{e.id='1.'+(i+1);});}
function importarTexto(S,p){
  const txt=[p.OcorrenciaRH,p.Tramitacao,p.Condicao].filter(Boolean).join(' | ');const imp=[];
  const hoje=hojeISO(),y0=+hoje.slice(0,4);
  const dmy=(d,m)=>{let y=y0,iso=y+'-'+String(+m).padStart(2,'0')+'-'+String(+d).padStart(2,'0');if(ms(iso)>ms(hoje)+30*DIA)iso=(y-1)+iso.slice(4);return iso;};
  const br=(d,m)=>String(d).padStart(2,'0')+'/'+String(m).padStart(2,'0');
  const E=(t,k)=>t.et.find(e=>e.k===k&&!e.st);
  const sd=(t,n)=>{for(let i=0;i<n&&i<t.et.length;i++){if(!t.et[i].feito)t.et[i].feito='sd';}};
  const setD=(t,k,iso)=>{const e=E(t,k);if(e&&(!e.feito||e.feito==='sd'))e.feito=iso;};
  const tits=S.tit.map((t,i)=>({t,i})).filter(x=>x.t);
  /* A) titular com OK em Sistema, Smart e Cliente = aprovacao do cliente concluida (etapas 1.1 a 1.5) */
  const okIdx=tits.filter(x=>{const r=S.eq[x.i];return r&&['Val4','Val5','Val6'].every(k=>String(r[k]||'').trim().toUpperCase()==='OK');});
  if(okIdx.length){okIdx.forEach(x=>sd(x.t,5));imp.push('1.1 a 1.5 marcadas como feitas (sem data) para '+okIdx.length+' titular(es) com OK em Sistema/Smart/Cliente: '+okIdx.map(x=>curto(x.t.nome)).join(', '));}
  /* B) integracao agendada = etapas 1.1 a 1.6 feitas */
  if(/INTEGRA[ÇC][ÃA]O\s+AGENDADA/i.test(txt)){tits.forEach(x=>sd(x.t,6));imp.push('1.1 a 1.6 marcadas como feitas (sem data): texto diz "integração agendada"');}
  /* C) documentacao aprovada (Prevent) */
  const mC=!S.ge&&/DOCUMENTA[ÇC][ÃA]O\s+APROVADA(?:\s+EM\s+(\d{1,2})\/(\d{1,2}))?/i.exec(txt);
  if(mC){tits.forEach(x=>{sd(x.t,3);const e=E(x.t,0);if(e&&!e.feito)e.feito='sd';if(mC[1])setD(x.t,0,dmy(mC[1],mC[2]));});imp.push('1.4 Aprovação Prevent (Tdoc): feita'+(mC[1]?' em '+br(mC[1],mC[2]):' (sem data)')+' e 1.1 a 1.3 marcadas como feitas');}
  /* D) abertura de atividade aprovada / aberta */
  const mD=/APROVADO\s+A\s+ABERTURA\s+DE\s+ATIVIDADE\s+EM\s+(\d{1,2})\/(\d{1,2})/i.exec(txt);
  const m1=/ATIVIDADE\s+ABERTA\s+EM\s+(\d{1,2})\/(\d{1,2})/i.exec(txt)||mD;
  const m3=!S.ge&&/E-?MAIL[^|]*?ENVIADO\s+EM\s+(\d{1,2})\/(\d{1,2})/i.exec(txt);
  tits.forEach(x=>{const t=x.t;
    if(m3){setD(t,3,dmy(m3[1],m3[2]));t.et.forEach(e=>{if((e.k===1||e.k===2)&&!e.feito)e.feito='sd';});}
    if(m1)setD(t,1,dmy(m1[1],m1[2]));});
  if(m1)imp.push('1.1 Abertura no sistema do cliente: feita em '+br(m1[1],m1[2]));
  if(m3)imp.push('1.3 Solicitando Análise por e-mail: feita em '+br(m3[1],m3[2])+(!m1?' (1.1 e 1.2 marcadas como feitas, sem data)':''));
  return imp;
}
function montarEstado(p){
  const D=DATAx();let J={};try{J=JSON.parse(p.Cronograma||'{}')||{};}catch(e){J={};}
  const ge=/^ge$/i.test(String(p.Fabricante||'').trim());
  const hoje=hojeISO();
  const S={p,ge,J,jaSalvo:!!(J&&J.tec),n:(J&&J.n===2)?2:3,veic:(J&&J.veic)||null,mob:(J&&J.mob)||null,troca:J?J.troca:undefined,abertura:J.abertura||idData(p.ParkID)||null,semAbertura:false,abEst:!!J.abEst,obs:String(J.obs||''),obsEm:J.obsEm||null,obsLog:Array.isArray(J.ol)?J.ol:[],ret:J.ret||[],integOrig:J.integOrig||null,imp:J.imp||[],vis:0,
    eq:(D.equipe||[]).filter(r=>r.ParkID===p.ParkID).sort((a,b)=>a.Ordem-b.Ordem),
    ap:(D.aprovados||[]).filter(r=>r.ParkID===p.ParkID&&!r.Placeholder&&String(r.Nome||'').trim()).sort((a,b)=>a.Ordem-b.Ordem),tit:[],bkp:[]};
  if(!S.abertura){S.abertura=hoje;S.semAbertura=true;}
  const esc0=ms(adda(S.abertura,2))<ms(hoje)?adda(S.abertura,2):hoje;
  const tecDe=nome=>{const k=norm(nome);const sv=(J.tec||{})[k];const t=sv&&sv.et?{nome:nomeLimpo(nome),esc:sv.esc||esc0,open:false,sub:sv.sub||{},et:sv.et}:novoTec(nomeLimpo(nome),esc0,ge);t.nome=nomeLimpo(nome);reordenar(t,ge);return t;};
  for(let i=0;i<3;i++){const r=S.eq[i];const n=r&&nomeLimpo(r.Val1);S.tit[i]=n?tecDe(n):null;}
  const backs=S.ap.filter(r=>{if(window.RDC_PDF)return true;try{const f=G('backupAlocadoEm');return !(f&&f(r.Nome,p.ParkID));}catch(e){return true;}});
  S.apv=backs;
  for(let j=0;j<3;j++){const r=backs[j];S.bkp[j]=r?tecDe(r.Nome):null;}
  if(!S.jaSalvo){S.imp=importarTexto(S,p);}
  /* 05/12/2026 (Robson): ao abrir/atualizar o portal, os cards dos Blocos 2 e 3 começam SEMPRE recolhidos; só ficam abertos se alguém abrir na sessão (não grava entre acessos). */window.__rdcAb=window.__rdcAb||{};S.min=!window.__rdcAb[p.ParkID];
  return S;
}
let tSave={};let PENDG=0,ULTG=0,SYNCING=false,SYNCN=0,SYNCPAUSA=0;
function salvar(S){
  const p=S.p,J={v:1,abEst:S.abEst?1:0,abertura:S.abertura,tec:{},ret:S.ret,integOrig:S.integOrig,n:S.n,veic:S.veic||null,mob:S.mob||undefined,troca:S.troca,imp:S.imp,obs:S.obs||'',obsEm:S.obsEm||null,ol:S.obsLog||[]};
  [...S.tit,...S.bkp].forEach(t=>{if(t)J.tec[norm(t.nome)]={esc:t.esc,sub:t.sub,et:t.et};});
  p.Cronograma=JSON.stringify(J);S.jaSalvo=true;ULTG=Date.now();
  clearTimeout(tSave[p.ParkID]);
  tSave[p.ParkID]=setTimeout(()=>gravar('RD_Parques',p._row,'Cronograma',p.Cronograma),350);
}
function aviso(msg){let b=document.getElementById('rdcToast');if(!b){b=document.createElement('div');b.id='rdcToast';b.style.cssText='position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#B3261E;color:#fff;padding:10px 16px;border-radius:10px;font:700 12px Montserrat,sans-serif;z-index:9999;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:80vw';document.body.appendChild(b);}b.textContent=msg;b.style.display='block';clearTimeout(b._t);b._t=setTimeout(()=>b.style.display='none',6000);}
async function gravar(sheet,row,field,value){PENDG++;try{return await gravar0(sheet,row,field,value);}finally{PENDG--;ULTG=Date.now();}}
async function gravar0(sheet,row,field,value){
  const f=API();if(!f||!row){return false;}
  try{const r=await f({action:'updateCell',sheet,row,field,value});if(r&&r.ok===false){aviso('Não foi possível gravar "'+field+'": '+(r.error||'erro'));return false;}return true;}catch(e){aviso('Falha de conexão ao gravar "'+field+'".');return false;}
}
async function addLinha(sheet,template){const f=API();try{const r=await f({action:'addRow',sheet,template});return r&&r.result?r.result.newRow:null;}catch(e){aviso('Falha ao incluir linha em '+sheet);return null;}}
async function escreverTit(S,i,nome){const D=DATAx();let r=S.eq[i];if(r){if(await conflito('RD_Equipe',r._row,'Val1',r.Val1))return false;r.Val1=nome;await gravar('RD_Equipe',r._row,'Val1',nome);}else if(nome){const nr=await addLinha('RD_Equipe',{ParkID:S.p.ParkID,Ordem:i+1,Val1:nome});const row={ParkID:S.p.ParkID,Ordem:i+1,Val1:nome,_row:nr};D.equipe.push(row);S.eq[i]=row;}}
async function escreverBkp(S,j,nome){const D=DATAx();let r=S.apv[j];if(r){if(await conflito('RD_Aprovados',r._row,'Nome',r.Nome))return false;r.Nome=nome;await gravar('RD_Aprovados',r._row,'Nome',nome);}else if(nome){const nr=await addLinha('RD_Aprovados',{ParkID:S.p.ParkID,Ordem:999,Nome:nome,Placeholder:false});const row={ParkID:S.p.ParkID,Ordem:999,Nome:nome,Placeholder:false,_row:nr};D.aprovados.push(row);S.apv[j]=row;}}
function campo(S,field,val){
  const p=S.p;let v=val;
  if(field==='Data'&&/^\d{4}-\d{2}-\d{2}$/.test(val)){v=val.split('-').reverse().join('/');p.Data=v;gravar('RD_Parques',p._row,'Data',"'"+v);}
  else{p[field]=v;gravar('RD_Parques',p._row,field,v);try{if(window.RD_BANCO&&(field==='Cliente'||field==='Cidade'||field==='Estado'))window.RD_BANCO.campo(p,field,v);}catch(e){}}
  const pn=S.host.closest('.panel');if(pn){const c=pn.querySelector('.panel-head [data-field="'+field+'"]');if(c)c.textContent=v;}
}
/* ===== calculo ===== */
function calc(tec){
  const hoje=hojeISO();let bloq=false;const out=[];let last=null;
  tec.et.forEach((e,i)=>{
    const _ld=last&&dtOf(last),ini=e.ini||(f11(e)?adda(P.abertura,String(P.p.ParkID||'').indexOf('b3-troca-')===0?0:3):_ld?adda(_ld,1):(last&&last.feito==='sd')?hoje:tec.esc);
    const r={ini,late:false,atraso:0,ativa:false,estado:'c'};
    if(e.st==='rep'){r.estado='x';out.push(r);return;}
    last=e;
    if(e.feito){r.estado='v';}
    else if(!bloq){r.ativa=true;bloq=true;
      if(e.prazo){if(ms(hoje)>ms(e.prazo)){r.late=true;r.atraso=dias(e.prazo,hoje);r.estado='l';}else r.estado='p';}
    }
    out.push(r);
  });
  return out;
}
function backStart(k,end){if(BIZ[k]){let x=end,c=0;for(;;){const w=new Date(ms(x)).getUTCDay();if(w!==0&&w!==6){c++;if(c===dur(k))return x;}x=adda(x,-1);}}return adda(end,-(dur(k)-1));}
function retro(){
  const hoje=hojeISO();let mudou=false,abMin=null;
  [...P.tit,...P.bkp].forEach(t=>{if(!t)return;
    if(!t.et.some(e=>e.feito==='sd'&&!e.st))return;
    let j=t.et.findIndex(e=>e.st!=='rep'&&!e.feito);if(j<0)j=t.et.length;
    let cur=adda(hoje,-1),prim=null;
    for(let i=j-1;i>=0;i--){const e=t.et[i];if(e.st==='rep'||e.k===7)continue;
      if(e.feito==='sd'){e.feito=cur;e.prazo=cur;e.est=1;e.man=true;mudou=true;cur=adda(backStart(e.k,cur),-1);prim=e;}
      else if(e.feito){cur=adda(backStart(e.k,e.feito),-1);}
    }
    let pv=(!P.semAbertura&&!P.abEst)?P.abertura:null;
    t.et.forEach(e=>{if(e.st==='rep'||e.k===7||!e.feito||e.feito==='sd')return;if(e.est&&pv&&ms(e.feito)<ms(pv)){e.feito=pv;e.prazo=pv;}pv=e.feito;});
    const p0=t.et.find(e=>e.st!=='rep');
    if(p0&&p0.est&&f11(p0)){const a=adda(p0.feito,-4);if(!abMin||ms(a)<ms(abMin))abMin=a;}
  });
  if(mudou){
    if(P.semAbertura&&abMin){P.abertura=abMin;P.semAbertura=false;P.abEst=true;}
    const m='Datas das etapas já concluídas estimadas retroativamente pelos prazos padrão, a partir de hoje (marcadas com ~). Edite se souber a data real.';
    if(!P.imp.includes(m))P.imp.push(m);
    P._retro=true;
  }
}
function sincronizar(){P.virt=[];if(String(P.p.ParkID||'').indexOf('b3-troca-')!==0){for(let vi=0;vi<(P.n||3);vi++){if(!P.tit[vi]){const vt=novoTec('',P.abertura,P.ge);vt.virt=true;P.virt.push(vt);}}}
  retro();
  [...P.tit,...P.bkp,...P.virt].forEach(t=>{if(!t)return;let lst=null,ref=null;
    t.et.forEach(e=>{
      if(f11(e))e.prazo=calcPrazo(e.k,adda(P.abertura,String(P.p.ParkID||'').indexOf('b3-troca-')===0?0:3));
      else if(AUTO[e.k]&&!e.st&&!e.man&&lst&&(dtOf(lst)||lst.feito==='sd')){let b=lst.feito==='sd'?(ref||adda(hojeISO(),-1)):dtOf(lst);if(lst.feito==='sd'&&ms(b)<ms(adda(hojeISO(),-1)))b=adda(hojeISO(),-1);e.prazo=calcPrazo(e.k,adda(b,1));}
      if(e.feito==='sd'&&!e.man)e.prazo=null;
      if(e.feito&&e.feito!=='sd')ref=e.feito;else if(e.prazo&&!e.feito)ref=e.prazo;
      if(e.st!=='rep')lst=e;});
    const n=t.et.length,f=t.et[n-1],m=[...t.et].reverse().find(x=>x.k===6&&x.st!=='rep')||t.et[n-2],base=dtOf(m);
    f.prazo=base?adda(base,1):null;});
}
/* ===== visual ===== */
const BTN_MODAL=()=>{let m=document.getElementById('rdcMod');if(!m){m=document.createElement('div');m.id='rdcMod';m.innerHTML='<div class="bx"></div>';document.body.appendChild(m);}return m;};
/* 30/12/2026: a troca de técnico não tem prazo próprio; vale a conclusão do projeto que recebe o técnico.
   Vale para o card do botão "Substituir técnico" (b3-troca-...) e para o criado em "Novo projeto" com nome "TROCA · ...".
   No Bloco 1 a coluna Data já é a previsão de término; nos outros blocos é o início, e o término soma a duração. */
const NOME_TROCA=/^\s*TROCA(?![A-Z0-9À-Ú])[\s·•:|\-–—]*/i;
/* botão "Indicar troca": guarda no Cronograma o ParkID do projeto original ('' = a pessoa disse que não é troca).
   O que foi indicado vale mais que o nome do card. */
function trocaIndicada(p){try{return (JSON.parse(p.Cronograma||'{}')||{}).troca;}catch(e){return undefined;}}
function ehTroca(p){
  if(String(p.ParkID||'').indexOf('b3-troca-')===0)return true;
  const id=trocaIndicada(p);
  return id===undefined?NOME_TROCA.test(String(p.NomeParque||'')):!!id;
}
function opcoesDeProjeto(p,atual){
  const D=DATAx(),L=((D&&D.parques)||[]).filter(x=>!x.Placeholder&&String(x.NomeParque||'').trim()&&x.ParkID!==p.ParkID&&String(x.ParkID).indexOf('b3-tec-')!==0&&!ehTroca(x));
  return '<option value="">Escolha o projeto…</option>'+L.sort((a,b)=>a.NomeParque.localeCompare(b.NomeParque,'pt-BR')).map(x=>'<option value="'+esc(x.ParkID)+'"'+(x.ParkID===atual?' selected':'')+'>'+esc(x.NomeParque)+'</option>').join('');
}
function projetoDaTroca(p){
  const D=DATAx(),L=((D&&D.parques)||[]).filter(x=>x.ParkID!==p.ParkID&&!ehTroca(x));
  const m=/^b3-troca-(.+)--\d+--[a-z0-9]+$/.exec(String(p.ParkID||''));
  const id=m?m[1]:trocaIndicada(p);
  if(id)return L.find(x=>x.ParkID===id)||null;
  const nome=norm(String(p.NomeParque||'').replace(NOME_TROCA,'')),iguais=nome?L.filter(x=>norm(x.NomeParque)===nome):[];
  return iguais.find(x=>x.Bloco==='b1')||iguais[0]||null;
}
function indicarTroca(S,render){
  const p=S.p,o=ehTroca(p)?projetoDaTroca(p):null;
  const aplica=v=>{S.troca=v;salvar(S);render(S);};
  modal('<h3>Indicar troca de técnicos</h3><p>Escolha o projeto que recebe os técnicos. O prazo de conclusão dele se mantém.</p><select class="trs">'+opcoesDeProjeto(p,o&&o.ParkID)+'</select><button class="op okb" data-tr="1">Confirmar troca</button><button class="op" data-tr="0">Não é troca, é um projeto comum</button><button class="cn">Cancelar</button>',(b,m)=>{
    const v=b.dataset.tr==='0'?'':m.querySelector('.trs').value;
    if(!v&&b.dataset.tr==='1'){aviso('Escolha o projeto da troca.');return false;}
    aplica(v);
  });
}
function conclusaoDoProjeto(p){
  const o=projetoDaTroca(p);
  if(!o)return null;
  const data=parseBR(o.Data);
  if(o.Bloco==='b1')return data||null;
  const d=diasDuracao(o.Duracao);
  return data&&d?adda(data,d):null;
}
/* 30/12/2026: a troca criada em "Novo projeto" também não ganha prazo próprio: o formulário não pede a duração e, ao ir para
   Parques Ativos, a data é a conclusão do projeto original (rdo-equipes.js gravaria hoje + 2 meses). */
(function(){
  const el=id=>document.getElementById(id);
  /* botão "Indicar troca" no formulário: escolhe o projeto e o card nasce "TROCA · <projeto>", já ligado a ele */
  let ligada=false;
  const escolhido=()=>{const D=DATAx(),v=el('npTrocaSel').value;return v?D.parques.find(x=>x.ParkID===v):null;};
  function montar(){
    const nome=el('npProjeto');if(!nome||el('npTrocaBtn'))return;
    const b=document.createElement('button');b.type='button';b.id='npTrocaBtn';b.className='modal-btn-cancel';b.style.cssText='margin:0 0 10px;width:100%';
    const l=document.createElement('label');l.className='modal-field';l.id='npTrocaLbl';l.innerHTML='Projeto que recebe os técnicos<select id="npTrocaSel" style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:var(--text);font:inherit"></select>';
    nome.closest('label').before(b,l);
    b.addEventListener('click',()=>{ligar(!ligada);formulario();});
    el('npTrocaSel').addEventListener('change',()=>{const o=escolhido();if(o){nome.value=npAnalisa(o.NomeParque).exibe;nome.dispatchEvent(new Event('input',{bubbles:true}));const sp=el('npSupervisor');if(sp&&!sp.value.trim())sp.value=o.Supervisor||'';}});
    el('btnNovoProjeto').addEventListener('click',()=>{ligar(false);formulario();});
    ligar(false);
  }
  function ligar(v){
    ligada=v;const b=el('npTrocaBtn');
    b.textContent=v?'✓ É uma troca de técnicos (clique para desfazer)':'⇄ Indicar troca de técnicos';b.setAttribute('aria-pressed',String(v));
    b.style.background=v?'#2E9B57':'';b.style.color=v?'#fff':'';
    if(v)el('npTrocaSel').innerHTML=opcoesDeProjeto({ParkID:''});
    el('npTrocaLbl').style.display=v?'':'none';
    el('npProjeto').closest('label').style.display=v?'none':'';
    el('npNovoChk').closest('label').style.display=v?'none':'flex';
  }
  window.ewNovaTroca=()=>{if(!ligada)return null;const o=escolhido();return o?{id:o.ParkID,nome:'TROCA · '+o.NomeParque,fab:o.Fabricante}:{erro:'Escolha o projeto que recebe os técnicos.'};};
  function formulario(){
    if(ligada){el('npEquipeWrap').style.display='none';el('npDica').style.display='none';}
    const nome=el('npProjeto'),dica=el('npDica'),dur=el('rdoeqMDur');if(!nome||!dica)return;   /* a duração só existe para quem pode indicar equipe */
    const eq=el('npEquipe'),comEq=eq&&eq.value&&el('npEquipeWrap').style.display!=='none';
    const p={ParkID:'',NomeParque:nome.value.trim()+(comEq?' - EQ. '+eq.value:'')};
    if(ligada)p.Cronograma=JSON.stringify({troca:el('npTrocaSel').value});
    const troca=ligada||ehTroca(p);
    if(dur){dur.closest('label').style.display=troca?'none':'';if(troca)dur.value='';}
    let av=el('npTrocaPrazo');if(!av){av=document.createElement('div');av.id='npTrocaPrazo';av.style.cssText="font:600 13px 'Open Sans',sans-serif;margin:4px 0 10px";dica.after(av);}
    const fim=troca?conclusaoDoProjeto(p):null;
    av.textContent=!troca?'':fim?'Troca de técnicos: a conclusão do projeto se mantém em '+fmt(fim)+'.':ligada?'Escolha o projeto que recebe os técnicos.':'Parece uma troca, mas não achei o projeto. Use o botão "Indicar troca de técnicos".';
  }
  ['focusin','input','change'].forEach(ev=>document.addEventListener(ev,e=>{if(e.target&&e.target.closest&&e.target.closest('#novoProjetoOverlay'))setTimeout(formulario,0);}));
  montar();
  function gancho(){
    if(typeof window.apiPost!=='function')return false;
    const orig=window.apiPost;
    window.apiPost=function(d){
      const pr=orig.apply(this,arguments);
      if(!(d&&d.action==='updateCell'&&d.sheet==='RD_Parques'&&d.field==='Bloco'&&d.value==='b1'))return pr;
      return Promise.resolve(pr).then(async r=>{
        const D=DATAx(),p=((D&&D.parques)||[]).find(x=>Number(x._row)===Number(d.row));
        const fim=r&&r.ok!==false&&p&&ehTroca(p)&&conclusaoDoProjeto(p);
        if(fim){try{const g=await orig({action:'updateCell',sheet:'RD_Parques',row:d.row,field:'Data',value:"'"+fmt(fim),autoUnblank:false});if(g&&g.ok!==false)p.Data=fmt(fim);}catch(e){}}
        return r;
      });
    };
    return true;
  }
  if(!gancho()){const iv=setInterval(()=>{if(gancho())clearInterval(iv);},500);setTimeout(()=>clearInterval(iv),20000);}
})();
/* 30/12/2026: previsão de mobilização. Vem calculada (prazo da etapa "Mobilização" do último titular); a data digitada
   na reunião vale no lugar, e apagá-la volta para o cálculo.
   Nunca passa da véspera do início previsto (ou da integração do técnico, na troca): a equipe mobiliza antes. */
function limiteMobilizacao(p){const ini=parseBR(p.Data);return ini?adda(ini,-1):'';}
function previsaoMobilizacao(S,ativos,faltam){
  const et=[...ativos,...(S.virt||[])].map(t=>[...t.et].reverse().find(e=>e.k===6&&e.st!=='rep'));
  const datas=et.map(e=>e&&dtOf(e));
  const calc=et.length&&datas.every(Boolean)?datas.reduce((a,b)=>ms(b)>ms(a)?b:a):'';
  if(calc&&faltam<=0&&et.every(e=>e.feito))return {t:'Mobilização concluída',d:calc,s:'todos os titulares mobilizados'};
  const pedida=S.mob||calc,lim=limiteMobilizacao(S.p),passou=!!(pedida&&lim&&ms(pedida)>ms(lim)),d=passou?lim:pedida;
  if(!d)return {d:'',s:'defina a data ou os prazos das etapas'};
  if(ms(d)<ms(hojeISO()))return {d,pz:true,s:'data já passou · informe a nova previsão'};
  if(passou)return {d,s:'véspera da data ao lado · '+(S.mob?'a digitada era ':'pelas etapas seria ')+fmt(pedida)};
  return {d,s:S.mob?'definida na reunião':'calculada pelos prazos das etapas'};
}
function html(S){
  const p=S.p,hoje=hojeISO();
  const cT=S.tit.map(t=>t?calc(t):null),cB=S.bkp.map(t=>t?calc(t):null);
  const TR1=String(S.p.ParkID||'').indexOf('b3-troca-')===0;const troca=ehTroca(S.p),ativos=S.tit.filter(Boolean),faltam=TR1?(ativos.length?0:1):(S.n||3)-ativos.length;
  const atrasos=[];
  [[S.tit,cT,false],[S.bkp,cB,true]].forEach(([arr,cs,b])=>arr.forEach((t,ti)=>{if(t)cs[ti].forEach((r,i)=>{if(r.late)atrasos.push({t,e:{id:t.et[i].id,t:ETAPAS[t.et[i].k].t},d:r.atraso,b});});}));
  const finais=[...ativos,...(S.virt||[])].map(t=>{const u=[...t.et].reverse().find(e=>e.prazo);return dtOf(t.et[7])&&t.et[7].feito&&t.et[7].feito!=='sd'?t.et[7].feito:(u&&u.prazo)||null;});
  const semPrazo=finais.some(f=>!f);
  const proj=finais.filter(Boolean).reduce((a,b)=>!a||ms(b)>ms(a)?b:a,null);
  const liberada=faltam===0&&ativos.every(t=>t.et[t.et.length-1].feito);
  let kT=TR1?'Projeção de integração do técnico':'Projeção de integração (equipe completa)',kV,kS='',pz=false;
  if(faltam>0){kV=proj?fmt(proj):'Defina os prazos';kS='faltam '+faltam+' titular'+(faltam>1?'es':'')+' · prazo padrão desde a abertura do card';}
  else if(liberada){kV='LIBERADA';kT='Equipe apta para integração';}
  else if(semPrazo||!proj){kV='Defina os prazos';kS=TR1?'depende dos prazos das etapas do técnico':'depende dos prazos dos '+(S.n||3)+' titulares';}
  else{kV=fmt(proj);kS='data do último titular a ficar liberado';if(S.integOrig&&ms(proj)>ms(S.integOrig)){pz=true;kT='Integração POSTERGADA';kS='era '+fmt(S.integOrig)+' · +'+dias(S.integOrig,proj)+' dias';}}
  if(!S.integOrig&&proj&&faltam===0&&!liberada&&!semPrazo){S.integOrig=proj;}
  const todos=[hoje,S.abertura];
  [...S.tit,...S.bkp].forEach(t=>{if(t){todos.push(t.esc);t.et.forEach(e=>{if(e.ini)todos.push(e.ini);if(e.prazo)todos.push(e.prazo);if(e.feito&&e.feito!=='sd')todos.push(e.feito);});}});
  let d0=todos.reduce((a,b)=>ms(b)<ms(a)?b:a),d1=todos.reduce((a,b)=>ms(b)>ms(a)?b:a);
  d0=adda(d0,-1);d1=adda(d1,4);
  let N=dias(d0,d1)+1;if(N<18)N=18;
  S._d0=d0;S._N=N;
  const idx=d=>dias(d0,d),pos=i=>(i/N*100),w=n=>(n/N*100);
  const L=(a,b)=>'left:'+pos(idx(a))+'%;width:'+w(Math.max(1,idx(b)-idx(a)+1))+'%';
  const dI=diasDuracao(p.Duracao),ini=parseBR(p.Data);
  const termino=troca?conclusaoDoProjeto(p):(ini&&dI)?adda(ini,dI):null;const mob=previsaoMobilizacao(S,ativos,faltam);
  let folga='';
  if(ini&&proj&&faltam===0){const d=dias(ini,proj);folga=d>0?'<div class="fl at">Integração projetada '+d+' d depois do início previsto do projeto</div>':'<div class="fl ok">Integração projetada '+(-d)+' d antes do início previsto do projeto</div>';}
  const nd=dias(S.abertura,hoje);
  const kpi2='<div class="kpi k2 kmini" title="'+(S.semAbertura?'abertura não registrada · preencha a data':'card criado em '+fmt(S.abertura)+(S.abEst?' (estimada)':''))+'"><small>Aberto há</small><b>'+(S.semAbertura?'—':nd+(nd===1?' dia':' dias'))+'</b></div>';
  const ufv=p.Estado||(G('ESTADO_PADRAO')||{})[p.ParkID]||'';
  /* 05/12/2026 (Robson): Cidade e UF viram um campo único "Cidade/UF" (guardado na coluna Cidade). */
  const cidUf=(()=>{const c=String(p.Cidade||'').trim();return c.includes('/')?c:(c&&ufv?c+'/'+ufv:(c||ufv));})();
  const logos=G('LOGOS')||{},logo=logos[p.Fabricante]||'';
  const cf=(String(p.Cliente||'').trim()&&norm(p.Cliente)!==norm(p.Fabricante))?String(p.Cliente).trim():'';
  const cintos=String(p.Cintos||'').split('\n')[0].trim();
  const kini='<div class="kpi kini klado"><small>'+(TR1?'Integração do técnico':troca?'Integração dos técnicos':'Início previsto')+'</small><input class="dt" type="date" value="'+esc(ini)+'" data-c="Data" title="'+(troca?TR1?'Data prevista de integração do técnico':'Data prevista de integração dos técnicos':'Data prevista de início do projeto')+' (clique para alterar)">'+'<div class="ks">'+(troca?(termino?'conclusão do projeto mantida: '+fmt(termino):'projeto não encontrado: clique em Indicar troca'):termino?'término previsto '+fmt(termino):'data prevista de início do projeto')+'</div>'+'</div>';
  /* a mobilização vem primeiro; o início previsto (ou a integração do técnico, na troca) fica ao lado */
  const kmob='<div class="kpi kini kmob'+(mob.pz?' pz':'')+'"><small>'+(mob.t||'Previsão de mobilização')+'</small><input class="dt" type="date" value="'+esc(mob.d)+'" data-mob="1" max="'+limiteMobilizacao(p)+'" title="Sempre antes do início. Clique para alterar. Apague a data para voltar à calculada."><div class="ks">'+mob.s+'</div></div>';
  const kpiab='<label class="abx">Abertura do card<input class="dt" type="date" value="'+esc(S.semAbertura?'':S.abertura)+'" data-a="1"></label>';
  const daTroca=troca?projetoDaTroca(p):null;
  const btTroca=TR1?'':'<button type="button" class="btr'+(troca?' on':'')+'" data-a2="troca" title="Diga se este card é uma troca de técnicos e de qual projeto">⇄ '+(troca?'Troca de '+esc(daTroca?daTroca.NomeParque:'projeto não encontrado')+' · alterar':'Indicar troca')+'</button>';
  const camp='<div class="info">'
   +(troca?'<label title="A troca não altera o prazo do projeto">Conclusão do projeto (mantida)<b>'+fmt(termino)+'</b></label>':'<label>Tempo previsto<input class="dt tx" style="width:96px" type="text" value="'+esc(p.Duracao||'')+'" data-c="Duracao" placeholder="ex.: 2 meses"></label><label>Término previsto<b>'+fmt(termino)+'</b></label>')
   +'<label>Supervisor<input class="dt tx" type="text" value="'+esc(p.Supervisor||'')+'" data-c="Supervisor"></label>'
   +(()=>{const ea=String(p.Especialista||'').trim(),nm=Array.from(new Set(((DATAx()&&DATAx().parques)||[]).map(x=>String(x.Especialista||'').trim().toUpperCase()).filter(Boolean))).sort();
     return '<label title="Especialista do cliente responsável pelo projeto">Especialista<input class="dt tx esp'+(ea?'':' vz')+'" list="rdcEsp" type="text" value="'+esc(ea)+'" data-c="Especialista" placeholder="preencher"></label><datalist id="rdcEsp">'+nm.map(n=>'<option value="'+esc(n)+'">').join('')+'</datalist>';})()
   +'</div>';
  const tnames=S.tit.map((t,i)=>t?'<span class="tn">'+esc(curto(t.nome))+' <i>'+t.et.filter(e=>e.feito&&e.st!=='rep').length+'/'+t.et.filter(e=>e.st!=='rep').length+'</i></span>':((TR1||i>=(S.n||3))?'':'<span class="tn vz">vaga livre</span>')).join('');
  const nPend=atrasos.length;
  const STSPAN='<span class="st '+(nPend?'at':'ok')+'" role="img" aria-label="'+(nPend?'Projeto atrasado':'Projeto dentro do prazo')+'" title="'+(nPend?'ATRASADO · '+nPend+' etapa'+(nPend>1?'s':'')+' atrasada'+(nPend>1?'s':''):'DENTRO DO PRAZO · nenhuma etapa atrasada')+'"></span>';
  let h='<div class="rdc-card'+(S.min?' min':'')+'"><div class="topo"><button class="tg ctg" data-a2="min" title="'+(S.min?'Abrir':'Esconder')+' as informações do projeto">'+(S.min?'+':'−')+'</button>'+'<div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex:0 0 auto">'+(logo?'<div class="flag"><img src="'+esc(logo)+'" alt="'+esc(p.Fabricante)+'" style="max-width:100%;max-height:100%;object-fit:contain"></div>':'')+'<div class="fab" title="Cliente (fabricante)" style="font:700 10px Montserrat,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--ink2,#5E6B7A);text-align:center;max-width:120px">'+esc(p.Fabricante||'')+'</div><label class="cfl">Cliente final<input class="dt tx" type="text" placeholder="preencher na reunião" value="'+esc(cf)+'" data-c="Cliente" title="Dono do parque. Pode ficar em branco e ser preenchido na reunião."></label><label class="cfl">Cidade/UF<input class="dt tx" type="text" placeholder="ex.: João Câmara/RN" value="'+esc(cidUf)+'" data-c="Cidade"></label></div>'
   +'<div><div class="nl"><div class="nome">'+esc(p.NomeParque)+'</div><div class="chips">'+(cf?'<span class="chip" title="Cliente final">'+esc(cf)+'</span>':'')+(cidUf?'<span class="chip" title="Cidade / UF">'+esc(cidUf)+'</span>':'')+(cintos?'<span class="chip" title="'+esc(p.Cintos)+'">Cintos: '+esc(cintos.length>34?cintos.slice(0,34)+'…':cintos)+'</span>':'')
   +(nPend?'<span class="chip cm" style="background:var(--atraso-bg);color:var(--rdatx);border-color:var(--atraso)">! '+nPend+' etapa'+(nPend>1?'s':'')+' atrasada'+(nPend>1?'s':'')+'</span>':'')+'</div></div>'
   +'<div class="cm cmt"><b>Titulares:</b> '+tnames+'</div>'
   +'<div class="obs in"><b>Obs.</b><textarea rows="2" data-obs="1" maxlength="2000" placeholder="Observações do projeto (digite aqui; salva automaticamente)">'+esc(S.obs||'')+'</textarea></div>'
   +'<div class="abertura">'+(S.semAbertura?'Abertura do card: <b>não registrada</b>':'Abertura do card: <b>'+fmt(S.abertura)+'</b> · criado no Bloco '+(p.Bloco==='b2'?'2':'3'))+'</div>'+btTroca+camp+'</div>'
   +'<div class="resumo"><div class="kcol">'+kmob+kini+'<div class="kpi'+(pz?' pz':'')+'"><small>'+esc(kT)+'</small><b>'+esc(kV)+'</b>'+(kS?'<div class="ks">'+esc(kS)+'</div>':'')+'</div></div>';
  h+=nPend?'<div class="alerta at"><b><span class="sino">!</span>Etapa atrasada</b><ul>'+atrasos.slice(0,6).map(a=>'<li>'+(a.b?'Backup ':'')+esc(curto(a.t.nome))+' · '+a.e.id+' '+a.e.t+' — '+a.d+' d</li>').join('')+(atrasos.length>6?'<li>+ '+(atrasos.length-6)+' outras</li>':'')+'</ul></div>':'<div class="alerta ok"><b>Sem atrasos</b>Todas as etapas dentro do prazo.</div>';
  h+='<button class="sec old" data-a2="old" title="Mostrar os campos e a tabela de equipe do layout atual" style="align-self:flex-start">Ver layout atual</button></div>'+'<div class="obs dir"><b>Obs.</b><textarea rows="2" data-obs="1" maxlength="2000" placeholder="Observações do projeto (digite aqui; salva automaticamente)">'+esc(S.obs||'')+'</textarea></div>'+'<div class="stcol">'+STSPAN+kpiab+kpi2+'</div></div>';
  if(S.imp&&S.imp.length)h+='<div class="imp">Datas importadas do texto de RH: '+S.imp.map(esc).join(' · ')+'. Confira e ajuste se necessário.</div>';
  h+='<div class="tools"><label class="vs">Dias visíveis <select data-vis="1">'+[[0,'Todos'],[7,'7 dias'],[14,'14 dias'],[21,'21 dias'],[30,'30 dias']].map(o=>'<option value="'+o[0]+'"'+(S.vis===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></label><button class="sec" data-a2="exp">Expandir todos</button><button class="sec" data-a2="rec">Recolher todos</button></div>';
  h+='<div class="gs"><div class="gantt">';
  let ax='';for(let i=0;i<N;i++){const d=new Date(ms(d0)+i*DIA),iso=d.toISOString().slice(0,10),wd=d.getUTCDay(),dd=String(d.getUTCDate()).padStart(2,'0');
    const lab=(i===0||d.getUTCDate()===1)?dd+'/'+String(d.getUTCMonth()+1).padStart(2,'0'):dd;
    ax+='<div class="'+(iso===hoje?'hj':(wd===0||wd===6?'we':''))+'">'+lab+'<small>'+'DSTQQSS'[wd]+'</small></div>';}
  h+='<div class="row rowh"><div class="lc"><span class="id"></span><span class="tt">ETAPA</span><span style="width:104px">PRAZO</span><span style="width:46px">FEITO</span></div><div class="trk axis">'+ax+'</div></div>';
  const mFim=adda(S.abertura,2);
  if(!TR1)h+='<div class="row"><div class="lc"><span class="id">0</span><span class="tt">Montagem da equipe <i>(2 dias após criar o card)</i></span><span style="font:600 10px \'Open Sans\';color:var(--cinza)">'+fmt(S.abertura).slice(0,5)+' a '+fmt(mFim).slice(0,5)+'</span></div><div class="trk"><div class="bar" style="background:var(--gelo);border:1px solid var(--ceu);'+L(S.abertura,mFim)+'"></div><span class="lb" style="left:'+pos(idx(mFim)+1)+'%">equipe definida até '+fmt(mFim).slice(0,5)+'</span></div></div>';
  const grupo=(t,g,i,cs)=>{
    const tit=g==='t',rot=tit?'Tec.'+(i+1):'Backup '+(i+1);
    if(!t){if(TR1||i>=(S.n||3))return '';return '<div class="row vazio"><div class="lc"><span class="num" style="background:#9aa7b4">'+(tit?i+1:'B')+'</span><span class="tt">'+(tit?'Vaga livre':'Vaga de backup livre')+'</span><button class="sec" data-ind="1" data-g="'+g+'" data-t="'+i+'">Indicar técnico</button></div><div class="trk"></div></div>';}
    const ef=t.et.filter(e=>e.st!=='rep'),nf=ef.filter(e=>e.feito).length,tl=cs.some(r=>r.late);let cur=cs.findIndex(r=>r.ativa);if(cur<0)cur=t.et.length-1;
    const prog='<span class="prg'+(tl?' lt':' ok')+'">'+(tl?'<span class="sino">!</span>':'')+nf+'/'+ef.length+' etapas</span><span class="acts"><button class="rtr" data-rt="1" data-g="'+g+'" data-t="'+i+'" title="Retirar o técnico do processo">Retirar</button>'+(tit?'<button class="rtr rsw" data-sw="1" data-g="t" data-t="'+i+'" title="Trocar de lugar com um backup (o técnico vai para o backup)">Trocar c/ backup</button>':'<button class="rtr rsw" data-sw="1" data-g="b" data-t="'+i+'" title="Subir para o time principal">Subir p/ titular</button>')+'</span>';
    let s='<div class="row gh'+(tit?'':' bk')+'"><div class="lc"><button class="tg" data-tg="1" data-g="'+g+'" data-t="'+i+'" title="'+(t.open?'Recolher':'Expandir')+'">'+(t.open?'−':'+')+'</button><span class="num">'+(tit?i+1:'B')+'</span>'+nomeHtml(t.nome)+prog+'</div><div class="trk"><span class="dot" style="left:'+pos(idx(t.esc)+.5)+'%;margin-left:-5px"></span><span class="esc">Escolhido em <input class="dt" type="date" value="'+t.esc+'" data-g="'+g+'" data-t="'+i+'" data-k="esc"></span></div></div>';
    t.et.forEach((e,k)=>{
      if(!t.open&&k!==cur)return;const d=ETAPAS[e.k],r=cs[k];let bars='';
      if(e.st==='rep'){
        if(e.prazo)bars+='<div class="bar l" style="'+L(r.ini,e.prazo)+'"></div><span class="lb l" style="left:'+pos(idx(e.prazo)+1)+'%">reprovada'+(window.RDC_PDF?(()=>{const n=t.et[k+1];return n&&n.ini?' em '+fmt(n.ini).slice(0,5)+' (devolvida p/ '+n.id+')':'';})():'')+' · prazo antigo '+fmt(e.prazo).slice(0,5)+'</span>';
      }else if(d.final){
        const dt=(e.feito&&e.feito!=='sd')?e.feito:e.prazo;if(dt)bars+='<span class="mile'+(e.feito?' ok':'')+'" style="left:'+pos(idx(dt)+.5)+'%"></span><span class="lb '+(e.feito?'v':'')+'" style="left:'+pos(idx(dt)+1)+'%;margin-left:6px">'+(e.feito?'liberado ':'')+fmt(dt).slice(0,5)+'</span>';
      }else if(e.feito==='sd'){
        bars+='<span class="lb v" style="left:'+pos(Math.max(0,idx(r.ini)))+'%">feito (sem data)</span>';
      }else if(e.feito){
        const fim=e.feito;bars+='<div class="bar v" style="'+L(r.ini,ms(fim)<ms(r.ini)?r.ini:fim)+'"></div>';
        if(e.prazo&&ms(e.feito)>ms(e.prazo)){bars+='<div class="bar tail" style="'+L(e.prazo,e.feito).replace(/left:[^;]+;/,'left:'+pos(idx(e.prazo)+1)+'%;')+'"></div>';}
        bars+='<span class="lb v" style="left:'+pos(idx(fim)+1)+'%">feito '+(e.est?'~':'')+fmt(fim).slice(0,5)+'</span>';
      }else if(e.prazo){
        if(r.ativa&&r.late){
          bars+='<div class="bar l" style="'+L(r.ini,e.prazo)+'"></div><div class="bar ext" style="left:'+pos(idx(e.prazo)+1)+'%;width:'+w(Math.max(1,idx(hoje)-idx(e.prazo)))+'%"></div><span class="lb l" style="left:'+pos(idx(hoje)+1)+'%">atrasada '+r.atraso+' d · prazo '+fmt(e.prazo).slice(0,5)+'</span>';
        }else if(r.ativa){
          const a=Math.min(Math.max(idx(r.ini),0),idx(e.prazo)),tt=Math.min(Math.max(idx(hoje),a),idx(e.prazo));
          bars+='<div class="bar p" style="'+L(r.ini,e.prazo)+'"></div><div class="bar v" style="left:'+pos(a)+'%;width:'+w(tt-a+1)+'%"></div><span class="lb" style="left:'+pos(idx(e.prazo)+1)+'%">'+fmt(e.prazo).slice(0,5)+'</span>';
        }else{
          bars+='<div class="bar c" style="'+L(r.ini,e.prazo)+'"></div><span class="lb" style="left:'+pos(idx(e.prazo)+1)+'%">'+fmt(e.prazo).slice(0,5)+'</span>';
        }
      }
      const rp=e.st==='rep',lk=f11(e);
      s+='<div class="row'+(r.late?' late':'')+(e.st==='rw'?' rw':'')+(rp?' rep':'')+'"><div class="lc" title="'+esc(d.full)+'"><span class="id" style="width:'+(e.id.length>3?'34':'24')+'px">'+(r.late?'<span class="sino">!</span>':e.id)+'</span><span class="tt">'+esc(d.t)+(e.st==='rw'?' <i>(retrabalho)</i>':'')+(rp?' <i>(reprovada)</i>':'')+(d.dica&&!e.st?' <i>('+d.dica+')</i>':'')+'</span>';
      s+='<input class="dt" type="date" value="'+(e.prazo||'')+'" data-g="'+g+'" data-t="'+i+'" data-e="'+k+'" data-k="prazo"'+(rp?' disabled':'')+(lk?' disabled title="Travada: 2 dias de montagem da equipe + 2 dias da etapa, contados da criação do card"':'')+(d.final?' disabled title="Automático: 1 dia após a mobilização (1.7)"':'')+'><label class="fe"><input type="checkbox" '+(e.feito?'checked':'')+(rp?' disabled':'')+' data-g="'+g+'" data-t="'+i+'" data-e="'+k+'" data-k="feito">Feito</label>'+(r.ativa&&!d.final&&e.id!=='1.1'?'<button class="rpv" data-rp="1" data-g="'+g+'" data-t="'+i+'" data-e="'+k+'" title="Marcar esta etapa como reprovada: você escolhe para qual etapa ela volta e os prazos são recalculados">↩ Reprovar</button>':'')+'</div><div class="trk">'+bars+'</div></div>';
    });
    return s;
  };
  if(!TR1){const vf=S.veic&&S.veic.feito;const vAt=!vf&&proj&&ms(proj)<ms(hoje);h+='<div class="row"><div class="lc"><span class="id">V</span><span class="tt">Documentação do veículo <i>(item isolado · sem prazo próprio)</i></span><span style="font:600 10px \'Open Sans\';color:'+(vAt?'#E0483C':'var(--cinza)')+'">'+(vf?'feito '+fmt(vf).slice(0,5):(proj?'até '+fmt(proj).slice(0,5)+' (fim do fluxo)':'até o fim do fluxo'))+'</span><label class="fe"><input type="checkbox" data-veic="1" '+(vf?'checked':'')+'>Feito</label></div><div class="trk"></div></div>';}h+='<div class="sect">Titulares ('+(S.n||3)+' vagas)</div>';S.tit.forEach((t,i)=>h+=grupo(t,'t',i,cT[i]));
  h+='<div class="sect">Backups ('+(S.n||3)+' vagas sempre reservadas)</div>';S.bkp.forEach((t,i)=>h+=grupo(t,'b',i,cB[i]));
  let ov='';for(let i=0;i<N;i++){const wd=new Date(ms(d0)+i*DIA).getUTCDay();if(wd===0||wd===6)ov+='<div class="we" style="left:'+pos(i)+'%;width:'+w(1)+'%"></div>';}
  ov+='<div class="hj" style="left:'+pos(idx(hoje)+.5)+'%"></div>';
  if(proj)ov+='<div class="it" style="left:'+pos(idx(proj)+.5)+'%"><span>'+(faltam>0?'Integração planejada (parcial) ':'Integração planejada ')+fmt(proj).slice(0,5)+'</span></div>';
  h+='<div class="ov">'+ov+'</div></div></div>';
  if((S.ret||[]).length)h+='<div class="ret"><h4>Retirados do processo ('+S.ret.length+')</h4>'+S.ret.map((x,xi)=>{
    let hist='';
    if(x.open&&x.snap){hist='<table><tr><th>Etapa</th><th>Prazo</th><th>Feito</th><th>Situação</th></tr>'+x.snap.et.map(e=>'<tr><td>'+e.id+' '+esc(ETAPAS[e.k].t)+'</td><td>'+fmt(e.prazo)+'</td><td>'+(e.feito?(e.feito==='sd'?'sem data':fmt(e.feito)):'—')+'</td><td'+(e.st==='rep'?' class="rpx"':'')+'>'+(e.st==='rep'?'reprovada':e.st==='rw'?'retrabalho':e.feito?'concluída':'não concluída')+'</td></tr>').join('')+'</table><div style="margin:0 0 4px 32px;font-size:11px">Escolhido em '+fmt(x.snap.esc)+' · retirado em '+fmt(x.quando)+'</div>';}
    return '<div class="rh"><div class="ri"><button class="tgr" data-rtg="'+xi+'" title="'+(x.open?'Ocultar':'Ver')+' histórico">'+(x.open?'−':'+')+'</button><b>'+esc(curto(x.nome))+'</b><span class="mt">'+esc(x.mot)+'</span><span>'+fmt(x.quando)+' · estava na etapa '+esc(x.etapa)+'</span></div>'+hist+'</div>';}).join('')+'</div>';
  if(window.RDC_PDF){const OL=(S.obsLog&&S.obsLog.length)?S.obsLog:(S.obs?[{em:S.obsEm||hoje,txt:S.obs}]:[]);if(OL.length)h+='<div class="ret"><h4>Histórico de observações ('+OL.length+')</h4><table style="margin:4px 0 4px 8px;width:calc(100% - 16px)"><tr><th style="width:90px">Data</th><th>Relato</th></tr>'+OL.slice().sort((a,b)=>ms(a.em)-ms(b.em)).map(o=>'<tr><td><b>'+fmt(o.em)+'</b></td><td style="white-space:normal">'+esc(o.txt)+'</td></tr>').join('')+'</table></div>';}
  return h+'</div>';
}
function render(S){
  P=S;sincronizar();if(S._retro){S._retro=false;salvar(S);}
  const host=S.host,gs0=host.querySelector('.gs'),sl=gs0?gs0.scrollLeft:null;
  host.innerHTML=html(S);
  const gs=host.querySelector('.gs');
  if(gs){const avail=Math.max(300,host.clientWidth-2-450),dw=S.vis?avail/S.vis:Math.max(26,avail/S._N);
    gs.querySelector('.gantt').style.setProperty('--TW',(S._N*dw)+'px');
    const hoje=hojeISO();gs.scrollLeft=(sl!==null&&!S._rolar)?sl:(S.vis?Math.max(0,(dias(S._d0,hoje)-1)*dw):0);S._rolar=false;}
}
/* ===== acoes ===== */
const MOTIVOS=['Convocado para outro Projeto Extreme','Desligamento','Indisponibilidade do técnico'];
const arr=(S,g)=>g==='t'?S.tit:S.bkp;
function aplicarRep(S,t,li,ckPos,hoje){
  const O=ordC(S.ge),cur=t.et[li],K=cur.k,root=cur.id,pK=O.indexOf(K);
  cur.st='rep';t.sub=t.sub||{};let n=t.sub[root]||0,d=hoje;const novas=[];
  for(let q=ckPos;q<=pK;q++){const j=O[q],ini=q===ckPos?hoje:adda(d,1);d=calcPrazo(j,ini);n++;novas.push({k:j,id:root+'.'+n,prazo:d,feito:null,st:q<pK?'rw':undefined,ini:q===ckPos?hoje:undefined});}
  t.sub[root]=n;t.et.splice(li+1,0,...novas);
  for(let x=li+1+novas.length;x<t.et.length;x++){const e=t.et[x];if(e.st==='rep'||e.feito||ETAPAS[e.k].final)continue;d=calcPrazo(e.k,adda(d,1));e.prazo=d;}
  t.open=true;
}
async function trocar(S,bi,ti){
  const a=S.bkp[bi],b=S.tit[ti];S.bkp[bi]=b;S.tit[ti]=a;
  render(S);salvar(S);
  if(await escreverTit(S,ti,a?a.nome:'')===false)return;await escreverBkp(S,bi,b?b.nome:'');
}
async function retirar(S,g,ti,mot){
  const A=arr(S,g),t=A[ti];if(!t)return;const c=t.et.find(e=>!e.feito&&e.st!=='rep')||t.et[t.et.length-1];
  S.ret.push({snap:JSON.parse(JSON.stringify(t)),nome:t.nome,mot,quando:hojeISO(),etapa:c.id+' '+ETAPAS[c.k].t});A[ti]=null;
  render(S);salvar(S);
  if(g==='t')await escreverTit(S,ti,'');else await escreverBkp(S,ti,'');
}
async function indicar(S,g,ti,nome){
  nome=String(nome||'').trim();if(!nome)return;
  const esc0=ms(adda(S.abertura,2))<ms(hojeISO())?adda(S.abertura,2):hojeISO();
  const t=novoTec(nome,hojeISO()<esc0?hojeISO():esc0,S.ge);t.esc=hojeISO();arr(S,g)[ti]=t;
  render(S);salvar(S);
  if(g==='t')await escreverTit(S,ti,nome);else await escreverBkp(S,ti,nome);
}
function modal(htmlbx,onClick){const m=BTN_MODAL(),bx=m.firstChild;bx.innerHTML=htmlbx;m.style.display='flex';
  m.onclick=ev=>{if(ev.target===m||ev.target.closest('.cn')){m.style.display='none';return;}const o=ev.target.closest('.op');if(!o)return;const r=onClick(o,m);if(r!==false)m.style.display='none';};}
function ligar(S){
  const host=S.host;
  host.addEventListener('click',ev=>{
    P=S;const T=ev.target;
    const a2=T.closest('[data-a2]');
    if(a2){const k=a2.dataset.a2;
      if(k==='min'){S.min=!S.min;window.__rdcAb=window.__rdcAb||{};window.__rdcAb[S.p.ParkID]=!S.min;render(S);return;}
      if(k==='troca'){indicarTroca(S,render);return;}
      if(k==='old'){const pn=host.closest('.panel');pn.classList.toggle('rdc-old');a2.textContent=pn.classList.contains('rdc-old')?'Voltar ao novo layout':'Ver layout atual';return;}
      if(k==='exp'||k==='rec'){[...S.tit,...S.bkp].forEach(t=>{if(t)t.open=(k==='exp');});render(S);return;}}
    const rtg=T.closest('[data-rtg]');if(rtg){const x=S.ret[+rtg.dataset.rtg];x.open=!x.open;render(S);return;}
    const tg=T.closest('[data-tg]');if(tg){const t=arr(S,tg.dataset.g)[+tg.dataset.t];if(t){t.open=!t.open;render(S);}return;}
    const ind=T.closest('[data-ind]');if(ind){const g=ind.dataset.g,ti=+ind.dataset.t;
      const mats=new Set();[...S.tit,...S.bkp].forEach(x=>{if(x){const c=acharContato(x.nome);if(c)mats.add(c.mat);}});let sel=null;
      modal('<h3>Indicar técnico</h3><p>'+(g==='t'?'Titular '+(ti+1):'Backup '+(ti+1))+' · digite o nome e escolha na lista</p><input type="text" id="rdcNome" autocomplete="off" placeholder="Digite o nome do técnico" style="width:100%;box-sizing:border-box;font:600 13px Open Sans,sans-serif;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--text)"><div id="rdcSug" style="max-height:220px;overflow:auto;margin:4px 0 10px;border:1px solid var(--line);border-radius:6px;min-height:34px;background:var(--panel)"><div style="padding:8px;font:12px Open Sans,sans-serif;color:var(--cinza)">'+(CT.lista?'Digite 2 ou mais letras.':'Carregando a lista de técnicos...')+'</div></div><button class="op okb" data-ok="1">Confirmar</button><button class="cn">Cancelar</button>',(o,m)=>{if(!sel){const s=m.querySelector('#rdcSug');if(s)s.firstChild&&(s.insertAdjacentHTML('afterbegin','<div style="padding:6px 8px;font:700 12px Open Sans,sans-serif;color:#c0392b">Escolha um técnico da lista.</div>'));return false;}P=S;indicar(S,g,ti,sel.nome);});
      const mm=document.querySelector('#rdcNome'),box=document.getElementById('rdcSug');
      const msg=t=>{box.innerHTML='<div style="padding:8px;font:12px Open Sans,sans-serif;color:var(--cinza)">'+t+'</div>';};
      const lista=()=>{sel=null;const q=normN(mm.value).split(' ').filter(Boolean);if(!CT.lista){carregarContatos();msg('Carregando a lista de técnicos...');setTimeout(()=>{if(CT.lista)lista();},1500);return;}
        if(mm.value.trim().length<2){msg('Digite 2 ou mais letras.');return;}
        const r=CT.lista.filter(o=>q.every(w=>o.tk.some(x=>x.indexOf(w)===0))).sort((a,b)=>a.nome<b.nome?-1:1).slice(0,8);
        if(!r.length){msg('Nenhum técnico encontrado na base. Confira o nome.');return;}
        box.innerHTML=r.map(o=>{const nm=nomeCompleto(o.nome),dj=mats.has(o.mat);const d=o.tel.replace(/\D/g,'');return '<div class="sg" data-m="'+esc(o.mat)+'" style="padding:7px 8px;cursor:'+(dj?'not-allowed':'pointer')+';border-bottom:1px solid var(--line);font:600 13px Open Sans,sans-serif;'+(dj?'opacity:.5':'')+'">'+esc(nm)+'<span style="font:600 11px Open Sans,sans-serif;color:var(--cinza);margin-left:6px">'+(d?esc(foneFmt(d)):'sem telefone')+(dj?' · já está nesta equipe':'')+'</span></div>';}).join('');};
      mm.addEventListener('input',lista);
      box.addEventListener('click',ev=>{const e=ev.target.closest('.sg');if(!e||e.style.opacity)return;const o=CT.lista.find(x=>x.mat===e.dataset.m);if(!o)return;sel=o;mm.value=nomeCompleto(o.nome);const d=o.tel.replace(/\D/g,'');box.innerHTML='<div style="padding:8px;font:700 13px Open Sans,sans-serif;color:var(--ceu)">Selecionado: '+esc(nomeCompleto(o.nome))+(d?' · '+esc(foneFmt(d)):'')+'</div>';});
      mm.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();const e=box.querySelector('.sg:not([style*="opacity"])');if(e)e.click();}});
      if(!CT.lista)carregarContatos();
      setTimeout(()=>{const i=document.getElementById('rdcNome');if(i)i.focus();},50);return;}
    const sw=T.closest('[data-sw]');
    if(sw){const g=sw.dataset.g,ti=+sw.dataset.t;
      if(g==='t'){const t=S.tit[ti];modal('<h3>Trocar com backup</h3><p>'+esc(curto(t.nome))+' sai do time principal e vai para o backup. Quem entra no lugar?</p>'+S.bkp.map((b,j)=>'<button class="op" data-j="'+j+'"><b>Backup '+(j+1)+'</b>'+(b?esc(curto(b.nome))+' sobe para titular (troca de lugar)':'vaga livre · '+esc(curto(t.nome))+' vai para o backup e a vaga de titular fica livre')+'</button>').join('')+'<button class="cn">Cancelar</button>',o=>{P=S;trocar(S,+o.dataset.j,ti);});}
      else{const b=S.bkp[ti];modal('<h3>Subir para o time principal</h3><p>'+esc(curto(b.nome))+' sobe para titular. Em qual vaga?</p>'+S.tit.map((t,j)=>'<button class="op" data-j="'+j+'"><b>Tec.'+(j+1)+'</b>'+(t?esc(curto(t.nome))+' vai para o backup (troca de lugar)':'vaga livre')+'</button>').join('')+'<button class="cn">Cancelar</button>',o=>{P=S;trocar(S,ti,+o.dataset.j);});}
      return;}
    const rt=T.closest('[data-rt]');
    if(rt){const g=rt.dataset.g,ti=+rt.dataset.t,t=arr(S,g)[ti];
      modal('<h3>Retirar do processo</h3><p>'+esc(curto(t.nome))+' · qual o motivo?</p>'+MOTIVOS.map((m,ix)=>'<button class="op" data-m="'+ix+'">'+m+'</button>').join('')+'<button class="cn">Cancelar</button>',o=>{P=S;retirar(S,g,ti,MOTIVOS[+o.dataset.m]);});return;}
    const rb=T.closest('[data-rp]');
    if(rb){const g=rb.dataset.g,ti=+rb.dataset.t,li=+rb.dataset.e,t=arr(S,g)[ti],K=t.et[li].k,O=ordC(S.ge);
      modal('<h3>Reprovado em '+t.et[li].id+' · '+esc(ETAPAS[K].t)+'</h3><p>'+esc(curto(t.nome))+' · voltar para qual etapa?</p>'+O.slice(0,O.indexOf(K)).map((kk,ix)=>'<button class="op" data-k="'+ix+'"><b>1.'+(ix+1)+'</b>'+esc(ETAPAS[kk].rp)+'</button>').join('')+'<button class="cn">Cancelar</button>',o=>{P=S;aplicarRep(S,t,li,+o.dataset.k,hojeISO());render(S);salvar(S);});return;}
  });
  host.addEventListener('input',ev=>{
    const el=ev.target;if(!el.dataset||!el.dataset.obs)return;
    P=S;S.obs=el.value;S.obsEm=hojeISO();{const L=S.obsLog=S.obsLog||[];const i=L.findIndex(x=>x.em===S.obsEm);if(!S.obs.trim()){if(i>=0)L.splice(i,1);}else if(i>=0)L[i].txt=S.obs;else L.push({em:S.obsEm,txt:S.obs});}host.querySelectorAll('textarea[data-obs]').forEach(t=>{if(t!==el)t.value=el.value;});salvar(S);
  });
  host.addEventListener('change',ev=>{
    P=S;const el=ev.target;
    if(el.dataset.vis){S.vis=+el.value;S._rolar=true;render(S);return;}
    if(el.dataset.a){S.abertura=el.value||S.abertura;S.semAbertura=!el.value&&S.semAbertura;render(S);salvar(S);return;}
    if(el.dataset.c){if(el.dataset.c==='Cidade'&&S.p.Estado)campo(S,'Estado','');campo(S,el.dataset.c,el.dataset.c==='Especialista'?el.value.trim().toUpperCase():el.value.trim());render(S);return;}
    if(el.dataset.mob){const lim=limiteMobilizacao(S.p);
      if(el.value&&lim&&ms(el.value)>ms(lim)){aviso('A mobilização tem que ser antes de '+fmt(adda(lim,1))+'. Escolha até '+fmt(lim)+'.');render(S);return;}
      S.mob=el.value||null;render(S);salvar(S);return;}
    if(el.dataset.veic){S.veic=el.checked?{feito:hojeISO()}:null;render(S);salvar(S);return;}if(el.dataset.k===undefined)return;
    const t=arr(S,el.dataset.g)[+el.dataset.t],k=el.dataset.k;if(!t)return;
    if(k==='esc'){t.esc=el.value;}
    else{const e=t.et[+el.dataset.e];
      if(k==='prazo'){e.prazo=el.value||null;e.man=true;delete e.est;}
      else{if(el.checked){el.checked=false;
        modal('<h3>Concluir '+e.id+' · '+esc(ETAPAS[e.k].t)+'</h3><p>'+esc(curto(t.nome))+' · em que data foi concluída?</p><input type="date" id="rdcFd" value="'+hojeISO()+'" style="width:100%;font:600 13px Open Sans,sans-serif;padding:5px 8px;border:1px solid var(--line);border-radius:6px;margin-bottom:10px;background:var(--panel);color:var(--text)"><button class="op okb" data-ok="1">Confirmar</button><button class="cn">Cancelar</button>',(o,m)=>{const v=m.querySelector('#rdcFd').value;if(!v)return false;P=S;e.feito=v;render(S);salvar(S);});return;}
        e.feito=null;delete e.est;}}
    render(S);salvar(S);
  });
}
/* ===== montagem ===== */
const CSS=".rdc .btr{font:700 11px Montserrat,sans-serif;padding:6px 10px;margin:4px 0 8px;border:1px solid #9CC7E8;border-radius:8px;background:transparent;color:inherit;cursor:pointer}.rdc .btr.on{background:#2E9B57;border-color:#2E9B57;color:#fff}.rdc .rdc-card.min .btr{display:none}#rdcMod .trs{width:100%;font:600 13px 'Open Sans',sans-serif;padding:8px 10px;margin-bottom:10px;border:1px solid #9CC7E8;border-radius:8px;background:var(--panel);color:var(--text)}.rdc .fone{font:600 11px 'Open Sans';color:var(--cinza);margin-left:6px;white-space:nowrap}.rdc .fone a{color:var(--ceu);text-decoration:none}\n.rdc .rdc-card{background:var(--rdw);border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(5,83,132,.08)}\n.rdc .topo{display:flex;gap:16px;align-items:flex-start;padding:14px 16px;background:var(--gelo);border-bottom:1px solid var(--line);flex-wrap:wrap}\n.rdc .flag{flex:0 0 54px;width:54px;height:38px;border-radius:6px;background:var(--rdw);border:1px dashed var(--nevoa);display:flex;align-items:center;justify-content:center;font:700 9px Montserrat;color:var(--cinza);text-align:center}\n.rdc .nome{font:800 17px Montserrat;color:var(--noite)}\n.rdc .nome::after{content:\"\";display:block;width:36px;height:3px;background:var(--ceu);margin-top:4px;border-radius:2px}\n.rdc .chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}\n.rdc .chip{font:700 10px Montserrat;text-transform:uppercase;background:var(--rdw);border:1px solid var(--nevoa);color:var(--extreme);padding:3px 8px;border-radius:20px}\n.rdc .abertura{font:600 11px Montserrat;color:var(--turbina);margin-top:8px}\n.rdc .resumo{margin-left:auto;display:flex;gap:10px;flex-wrap:wrap;align-items:stretch}\n.rdc .kpi{background:var(--extreme);color:#fff;border-radius:10px;padding:8px 14px;min-width:170px;max-width:250px}\n.rdc .kpi small{display:block;font:700 9px Montserrat;text-transform:uppercase;opacity:.85;letter-spacing:.05em}\n.rdc .kpi b{display:block;font:800 20px Montserrat}\n.rdc .ks{font-size:10px;opacity:.9;margin-top:2px;max-width:230px;line-height:1.25}\n.rdc .alerta{border-radius:10px;padding:8px 14px;min-width:200px;max-width:330px;font-size:12px}\n.rdc .alerta.ok{background:var(--rdokbg);color:var(--rdokx);border:1px solid var(--rdokbd)}\n.rdc .alerta.at{background:var(--atraso-bg);color:var(--rdatx);border:1px solid var(--atraso)}\n.rdc .alerta b{font:800 11px Montserrat;text-transform:uppercase;display:block;margin-bottom:2px}\n.rdc .alerta ul{margin:2px 0 0;padding-left:16px}\n.rdc .sino{display:inline-block;background:var(--atraso);color:#fff;border-radius:50%;width:15px;height:15px;font:800 10px/15px Montserrat;text-align:center;margin-right:3px}\n.rdc .gantt{position:relative}\n.rdc .row{display:flex;align-items:stretch;border-bottom:1px solid var(--line);min-height:26px}\n.rdc .lc{width:var(--L);flex:none;display:flex;align-items:center;gap:6px;padding:2px 10px;border-right:1px solid var(--line);background:var(--rdw);position:sticky;left:0;z-index:5}\n.rdc .trk{flex:none;width:var(--TW,900px);position:relative}\n.rdc .gs{overflow-x:auto;overflow-y:hidden}\n.rdc .gantt{min-width:100%;width:calc(var(--L) + var(--TW,900px))}\n.rdc .vs{display:flex;align-items:center;gap:6px;font:700 10px Montserrat;text-transform:uppercase;color:var(--extreme)}\n.rdc .vs select{font:600 11px 'Open Sans';border:1px solid var(--nevoa);border-radius:6px;padding:3px 6px;background:var(--rdw);color:var(--grafite)}\n.rdc .rowh .lc{font:800 9px Montserrat;text-transform:uppercase;color:var(--cinza);letter-spacing:.05em;background:var(--rdw)}\n.rdc .axis{display:flex}\n.rdc .axis div{flex:1;text-align:center;font:700 9px Montserrat;color:var(--cinza);padding:3px 0;line-height:1.15;border-left:1px solid var(--line)}\n.rdc .axis div small{display:block;font-weight:600;opacity:.7}\n.rdc .axis .we{color:#9aa7b4}\n.rdc .axis .hj{background:var(--extreme);color:#fff;border-radius:4px}\n.rdc .sect{position:sticky;left:0;width:100%;max-width:100vw;font:800 11px Montserrat;text-transform:uppercase;color:var(--noite);padding:8px 14px;background:var(--rdw);border-bottom:1px solid var(--line);border-top:1px solid var(--line);letter-spacing:.05em}\n.rdc .gh{background:var(--gelo)}\n.rdc .gh .lc{background:var(--gelo);font:700 12px Montserrat;color:var(--noite);flex-wrap:wrap}\n.rdc .gh.bk .lc{background:var(--rdb)}\n.rdc .num{width:34px;height:34px;border-radius:50%;background:var(--extreme);color:#fff;font:800 17px Montserrat;display:flex;align-items:center;justify-content:center;flex:none}\n.rdc .bk .num{background:var(--ardosia)}\n.rdc .esc{font:600 10px 'Open Sans';color:var(--cinza);display:flex;align-items:center;gap:4px;margin-left:auto}\n.rdc .id{font:800 10px Montserrat;color:var(--ceu);width:24px;flex:none}\n.rdc .tt{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;font-size:11px}\n.rdc .tt i{font-weight:400;color:var(--cinza)}\n.rdc .dt{font:600 10px 'Open Sans';border:1px solid var(--line);border-radius:5px;padding:1px 2px;width:104px;background:var(--rdw);color:var(--grafite)}\n.rdc .fe{display:flex;align-items:center;gap:3px;font:700 9px Montserrat;color:var(--extreme);cursor:pointer;flex:none}\n.rdc .fe input{accent-color:var(--ok);width:13px;height:13px;cursor:pointer}\n.rdc .row.late .lc{background:var(--atraso-bg)}\n.rdc .row.late .trk{background:rgba(242,140,27,.07)}\n.rdc .bar{position:absolute;top:6px;height:14px;border-radius:4px}\n.rdc .bar.v{background:var(--ok)}\n.rdc .bar.p{background:var(--okl);border:1px solid var(--ok)}\n.rdc .bar.c{background:var(--trilho)}\n.rdc .bar.l{background:var(--atraso)}\n.rdc .bar.ext{background:repeating-linear-gradient(135deg,#F7B766,#F7B766 4px,#FBD9AE 4px,#FBD9AE 8px);border:1px solid var(--atraso)}\n.rdc .bar.tail{background:var(--atraso)}\n.rdc .lb{position:absolute;top:6px;height:14px;line-height:14px;font:700 9px Montserrat;color:var(--cinza);white-space:nowrap;padding-left:4px}\n.rdc .lb.l{color:var(--rdatx)}\n.rdc .lb.v{color:var(--rdokx)}\n.rdc .mile{position:absolute;top:5px;width:14px;height:14px;background:var(--turbina);transform:rotate(45deg);border-radius:2px;margin-left:-3px}\n.rdc .mile.ok{background:var(--ok)}\n.rdc .dot{position:absolute;top:8px;width:10px;height:10px;border-radius:50%;background:var(--ardosia);margin-left:2px}\n.rdc .ov{position:absolute;left:var(--L);right:0;top:0;bottom:0;pointer-events:none}\n.rdc .ov .we{position:absolute;top:0;bottom:0;background:rgba(5,83,132,.045)}\n.rdc .ov .hj{position:absolute;top:0;bottom:0;width:2px;background:var(--ceu);z-index:3}\n.rdc .ov .hj::after{content:\"HOJE\";position:absolute;bottom:2px;left:4px;font:800 8px Montserrat;color:var(--ceu)}\n.rdc .ov .it{position:absolute;top:0;bottom:0;width:0;border-left:2px dashed var(--turbina);z-index:3}\n.rdc .ov .it span{position:absolute;bottom:2px;left:0;transform:translateX(-50%);font:800 9px Montserrat;color:#fff;background:var(--turbina);padding:2px 6px;border-radius:4px;white-space:nowrap}\n.rdc .vazio .lc{color:var(--cinza);font-style:italic}\n.rdc .vazio .trk{background:repeating-linear-gradient(135deg,var(--rdw),var(--rdw) 10px,var(--rdb) 10px,var(--rdb) 20px)}\n.rdc button.sec{font:700 10px Montserrat;text-transform:uppercase;border:1px solid var(--nevoa);background:var(--rdw);color:var(--extreme);border-radius:8px;padding:4px 9px;cursor:pointer}\n.rdc .rod{padding:10px 16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;color:var(--cinza);font-size:11px}\n.rdc .leg{display:flex;align-items:center;gap:5px}\n.rdc .sw{width:22px;height:9px;border-radius:3px}\n.rdc .b1{padding:30px;text-align:center;color:var(--cinza);font-style:italic}\n.rdc .info{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px}\n.rdc .info label{display:flex;flex-direction:column;gap:2px;font:700 9px Montserrat;text-transform:uppercase;color:var(--cinza);letter-spacing:.04em}\n.rdc .info label b{font:700 12px 'Open Sans';text-transform:none;color:var(--grafite);padding:2px 0;letter-spacing:0}\n.rdc .info label span{font:600 11px 'Open Sans';text-transform:none;color:var(--grafite);letter-spacing:0}\n.rdc .dt.nm{width:62px}\n.rdc .dt.tx{width:170px}\n.rdc .fl{margin-top:8px;font:700 11px Montserrat;display:inline-block;padding:4px 10px;border-radius:8px}\n.rdc .fl.ok{background:var(--rdokbg);color:var(--rdokx)}\n.rdc .fl.at{background:var(--atraso-bg);color:var(--rdatx)}\n.rdc .tg{width:30px;height:30px;border-radius:8px;border:2px solid var(--extreme);background:var(--rdw);color:var(--extreme);font:800 20px/1 Montserrat;cursor:pointer;flex:none;padding:0;display:flex;align-items:center;justify-content:center}\n.rdc .tg:hover{background:var(--extreme);color:#fff}\n.rdc .prg{font:700 10px Montserrat;background:var(--rdw);border:1px solid var(--nevoa);color:var(--extreme);padding:2px 8px;border-radius:20px;white-space:nowrap}\n.rdc .prg.ok{background:var(--rdokbg);border-color:var(--ok);color:var(--rdokx)}\n.rdc .prg.lt{background:var(--atraso-bg);border-color:var(--atraso);color:var(--rdatx)}\n.rdc .gh .lc{gap:6px 8px;flex-wrap:wrap;align-content:center;padding-top:6px;padding-bottom:6px;white-space:nowrap}\n.rdc .acts{flex-basis:100%;display:flex;gap:6px;padding-left:72px}\n.rdc .row.gh{min-height:46px}\n.rdc .gh .trk{display:flex;align-items:center}\n.rdc .gh .trk .esc{position:sticky;left:calc(var(--L) + 12px);margin:0 0 0 12px;background:var(--gelo);padding:2px 6px;border-radius:6px}\n.rdc .gh.bk .trk .esc{background:var(--rdb)}\n.rdc .dt:disabled{background:var(--rdb);color:var(--cinza);cursor:not-allowed}\n.rdc .row.rw:not(.late) .lc{background:var(--rdb)}\n.rdc .row.rw .lc .tt,.rdc .row.rw .lc .id{color:var(--muted)}\n.rdc .row.rw:not(.late) .bar{background:#B7C0CA!important;border:1px solid #9AA7B4}\n.rdc .row.rw:not(.late) .mile,.rdc .row.rw .lb.v{background:#9AA7B4;color:var(--muted)}\n.rdc .row.rw:not(.late) .bar.p{background:var(--line)!important}\n.rdc .row.rep .lc{background:var(--atraso-bg)}\n.rdc .row.rep .trk{background:rgba(242,140,27,.07)}\n.rdc .row.rep .lc .tt{text-decoration:line-through;color:var(--rdatx)}\n.rdc .rpv{font:700 10px Montserrat;text-transform:uppercase;border:1px solid var(--nevoa);background:transparent;color:var(--text);border-radius:6px;padding:3px 9px;cursor:pointer;flex:none;white-space:nowrap}\n.rdc .rtr{white-space:nowrap;font:700 9px Montserrat;text-transform:uppercase;border:1px solid var(--ardosia);background:var(--rdw);color:var(--ardosia);border-radius:6px;padding:2px 7px;cursor:pointer;flex:none;margin-left:2px}\n.rdc .rtr.rsw{border-color:var(--ceu);color:var(--ceu)}\n.rdc .rtr.rsw:hover{background:var(--ceu);color:#fff}\n.rdc .cens{padding:10px 16px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);background:var(--rdw)}\n.rdc .cens b{font:800 10px Montserrat;text-transform:uppercase;color:var(--noite);letter-spacing:.05em;margin-right:4px}\n.rdc .cen{font:700 10px Montserrat;text-transform:uppercase;padding:6px 11px;border-radius:8px;border:1px solid var(--nevoa);background:var(--rdw);color:var(--extreme);cursor:pointer}\n.rdc .cen.on{background:var(--extreme);color:#fff;border-color:var(--extreme)}\n.rdc .kpi.pz{background:#C96A0A}\n.rdc .rtr:hover{background:var(--ardosia);color:#fff}\n.rdc .ret{padding:10px 16px;background:var(--rdb);border-top:1px solid var(--line);color:var(--muted)}\n.rdc .ret .ri{cursor:default}\n.rdc .ret .rh{border-bottom:1px solid var(--line);padding:4px 0}\n.rdc .ret .tgr{width:22px;height:22px;border-radius:6px;border:1px solid #9AA7B4;background:var(--rdw);color:var(--muted);font:800 14px/1 Montserrat;cursor:pointer;padding:0;flex:none}\n.rdc .ret table{border-collapse:collapse;margin:6px 0 4px 32px;font-size:11px}\n.rdc .ret td,.rdc .ret th{padding:2px 12px 2px 0;text-align:left;font-weight:400;color:var(--muted);white-space:nowrap}\n.rdc .ret th{font:700 9px Montserrat;text-transform:uppercase;color:var(--muted)}\n.rdc .ret .rpx{color:var(--rdatx)}\n.rdc .ret h4{margin:0 0 6px;font:800 11px Montserrat;text-transform:uppercase;color:var(--noite);letter-spacing:.05em}\n.rdc .ret .ri{display:flex;gap:10px;align-items:center;font-size:11px;padding:3px 0;color:var(--muted)}\n.rdc .ret .mt{font:700 10px Montserrat;text-transform:uppercase;background:var(--rdw);border:1px solid var(--line);color:var(--muted);padding:2px 8px;border-radius:12px}\n.rdc .rpv:hover{background:var(--rdnok);border-color:var(--rdnok);color:#fff}\n.rdc .kcol{display:flex;flex-direction:column;gap:8px}\n.rdc .kpi.k2{background:var(--turbina)}\n.rdc /* cabe\u00e7alho: caixas \u00e0 direita,.rdc na mesma altura do t\u00edtulo (sem cair para a linha de baixo) */\n.topo{flex-wrap:nowrap}\n.rdc .topo>div:not(.flag):not(.resumo){flex:1 1 0;min-width:0}\n.rdc .resumo{flex:0 0 auto;margin-left:auto;gap:8px;flex-wrap:nowrap}\n.rdc .kcol{gap:6px}\n.rdc .kpi{padding:6px 11px;min-width:150px;max-width:210px}\n.rdc .kpi b{font-size:16px}\n.rdc .kpi small{font-size:8px}\n.rdc .ks{font-size:9px;max-width:190px}\n.rdc .alerta{padding:6px 11px;min-width:170px;max-width:250px;font-size:11px}\n.rdc .alerta b{font-size:10px}\n.rdc .info{gap:10px;margin-top:8px;align-items:flex-start}\n.rdc .ctg{align-self:flex-start;margin-top:4px;flex:0 0 auto}\n.rdc .cm{display:none}\n.rdc .cmt{font:600 12px 'Open Sans';color:var(--grafite);margin-top:8px;gap:8px;flex-wrap:wrap;align-items:center}\n.rdc .rdc-card.min .cmt{display:flex}\n.rdc .cmt b{font:800 10px Montserrat;text-transform:uppercase;color:var(--cinza)}\n.rdc .tn{margin-right:8px;background:var(--rdw);border:1px solid var(--nevoa);border-radius:6px;padding:2px 8px}\n.rdc .tn i{font-style:normal;font:700 10px Montserrat;color:var(--ok);margin-left:4px}\n.rdc .tn.vz{color:var(--cinza);font-style:italic}\n.rdc .rdc-card.min .cm{display:inline-block}\n.rdc .rdc-card.min .abertura,.rdc .rdc-card.min .info,.rdc .rdc-card.min .fl,.rdc .rdc-card.min .resumo,.rdc .rdc-card.min .gs{display:none}\n.rdc .rdc-card.min .topo{align-items:center}\n.rdc .nl{display:flex;align-items:center;gap:14px;flex-wrap:wrap}\n.rdc .nl .chips{margin:0}\n.rdc .cc{display:flex;flex-direction:column;gap:6px}\n.rdc .cc .dt.tx{width:150px;max-width:150px}\n.rdc .info .dt{max-width:130px}\n.rdc{--gelo:var(--panel2);--nevoa:#9CC7E8;--extreme:var(--brand);--turbina:var(--brand-dark);--ardosia:#4A6791;--ceu:#3477C3;--noite:var(--text);--grafite:var(--text);--cinza:var(--muted);--ok:#2E9B57;--okl:rgba(46,155,87,.22);--atraso:#F28C1B;--atraso-bg:rgba(242,140,27,.14);--trilho:rgba(143,169,192,.35);--L:450px;--rdw:var(--panel);--rdb:rgba(143,169,192,.12);--rdokbg:rgba(46,155,87,.15);--rdokbd:rgba(46,155,87,.45);--rdokx:#1D6B3B;--rdatx:#8A4A05;--rdnok:#C0392B;margin-bottom:0;font-size:12px;color:var(--text)}\nbody:not(.light-mode) .rdc{--ardosia:#7FA0CC;--rdokx:#6EE7A5;--rdatx:#F2B84B;--rdnok:#FF8A80;--okl:rgba(46,155,87,.3)}\n.rdc button{font-family:Montserrat,'Segoe UI',Arial,sans-serif}\n.rdc .imp{padding:6px 16px;font:600 11px 'Open Sans',sans-serif;color:var(--rdatx);background:var(--atraso-bg);border-bottom:1px solid var(--line)}\n.rdc .tools{display:flex;align-items:center;gap:10px;padding:6px 16px;border-bottom:1px solid var(--line);background:var(--rdw)}\n.rdc-card.min .tools,.rdc-card.min .imp{display:none}\n.rdc .dt,.rdc input[type=text]{color:var(--text);background:var(--rdw)}\n.rdc .topo{align-items:flex-start}.rdc .flag img{display:block}.rdc .topo>div:not(.flag):not(.resumo){flex:1 1 0;min-width:0}.rdc .topo{flex-wrap:nowrap}.rdc .resumo{flex:0 0 auto;margin-left:auto;gap:8px;flex-wrap:nowrap}.rdc .kpi{padding:6px 11px;min-width:150px;max-width:210px}.rdc .kpi b{font-size:16px}.rdc .kpi small{font-size:8px}.rdc .ks{font-size:9px;max-width:190px}.rdc .alerta{padding:6px 11px;min-width:170px;max-width:250px;font-size:11px}.rdc .alerta b{font-size:10px}\n.rdc .gs{max-width:100%}\n.rdc .gantt .row{font-size:11px}\n.rdc button.sec.old{white-space:nowrap}\n#rdcMod{position:fixed;inset:0;background:rgba(3,69,111,.45);display:none;align-items:center;justify-content:center;z-index:9998;font-family:'Open Sans',sans-serif}\n#rdcMod .bx{background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:16px 18px;min-width:320px;max-width:90vw;box-shadow:0 8px 30px rgba(0,0,0,.35)}\n#rdcMod h3{margin:0 0 4px;font:800 13px Montserrat,sans-serif;color:var(--text)}#rdcMod p{margin:0 0 10px;color:var(--muted);font-size:11px}\n#rdcMod .op{display:block;width:100%;text-align:left;font:600 12px 'Open Sans',sans-serif;padding:8px 10px;margin-bottom:6px;border:1px solid #9CC7E8;background:var(--panel);border-radius:8px;cursor:pointer;color:var(--text)}#rdcMod .op:hover{background:var(--panel2)}\n#rdcMod .op b{color:#3477C3;font-family:Montserrat,sans-serif;margin-right:6px}#rdcMod .cn{font:700 10px Montserrat,sans-serif;text-transform:uppercase;border:0;background:none;color:var(--muted);cursor:pointer;margin-top:2px}\n#rdcMod .op.okb{background:#2E9B57;color:#fff;border-color:#2E9B57;text-align:center}\n/* integracao com o card existente */\n.panel.rdc-on:not(.rdc-old)>.panel-head,.panel.rdc-on:not(.rdc-old)>table,.panel.rdc-on:not(.rdc-old)>.aprovados-box,.panel.rdc-on:not(.rdc-old)>.horas-box{display:none !important}\n.panel.rdc-on.rdc-old .rdc .imp,.panel.rdc-on.rdc-old .rdc .tools,.panel.rdc-on.rdc-old .rdc .gs,.panel.rdc-on.rdc-old .rdc .ret,.panel.rdc-on.rdc-old .rdc .info,.panel.rdc-on.rdc-old .rdc .fl,.panel.rdc-on.rdc-old .rdc .abertura,.panel.rdc-on.rdc-old .rdc .resumo>.kcol,.panel.rdc-on.rdc-old .rdc .resumo>.alerta,.panel.rdc-on.rdc-old .rdc .cm{display:none !important}\n.panel.rdc-on{padding-top:0}\n/* MODO DIURNO da Reuniao Diaria = visual do prototipo (03/12/2026, Robson) */\nbody.light-mode{--bg:#F4F7FA;--panel:#FFFFFF;--panel2:#E1EEF6;--line:#D7E2EC;--text:#1E2B38;--muted:#5E6B7A;--brand:#016596;--brand-dark:#055384;--brand-deep:#E1EEF6;font-family:'Open Sans','Segoe UI',Arial,sans-serif}\nbody.light-mode h1,body.light-mode h2,body.light-mode h3,body.light-mode th,body.light-mode button,body.light-mode .block-btn{font-family:Montserrat,'Segoe UI',Arial,sans-serif}\nbody.light-mode .panel{border-radius:12px;box-shadow:0 1px 3px rgba(5,83,132,.08)}\n.panel.rdc-on{border:1px solid var(--line) !important;border-radius:12px !important;background:var(--panel) !important;overflow:hidden}\n.rdc .imp{display:none !important}\n.rdc .flag:has(img){flex:0 0 auto;width:auto;height:auto;border:0;background:none}\n.rdc .flag img{height:112px !important;width:auto !important;max-width:200px !important;max-height:none !important;object-fit:contain;background:#fff;border-radius:10px;padding:10px 18px;border:1px solid var(--line);box-sizing:border-box}\n.rdc .rdc-card.min .flag img{height:48px !important;max-width:110px !important;padding:4px 10px}\n/* modo noturno: textos/bordas dos chips e botoes no tom claro dos chips \"GE \u00b7 Oitis\" (04/12/2026) */\nbody:not(.light-mode) .rdc :is(.chip,.vs,.fe,button.sec,.tg,.prg,.cen:not(.on)){color:#CFE3F3;border-color:#9CC7E8}\nbody:not(.light-mode) .rdc .chip[style]{color:#fff}\n.rdc .st{flex:0 0 auto;width:42px;height:42px;border-radius:50%;align-self:flex-start;margin:4px 6px 0 0;border:3px solid rgba(255,255,255,.9);box-shadow:0 0 0 1px var(--line)}\n.rdc .st.ok{background:#2E9B57;box-shadow:0 0 0 1px #2E9B57,0 0 14px rgba(46,155,87,.7)}\n.rdc .st.at{background:#F28C1B;box-shadow:0 0 0 1px #F28C1B,0 0 14px rgba(242,140,27,.75)}\n.rdc .rdc-card.min .st{align-self:center;margin-top:0}\n.rdc .obs.dir{display:none}\n.rdc .rdc-card.min .obs.dir{display:flex;margin:0 0 0 auto}\n.rdc .rdc-card.min .topo>.obs.dir{flex:0 0 min(46%,640px);max-width:640px}\n.rdc .rdc-card.min .obs.in{display:none}\n.rdc .obs{display:flex;gap:8px;align-items:flex-start;margin-top:8px;max-width:760px}\n.rdc .obs b{font:800 11px Montserrat;text-transform:uppercase;color:var(--cinza);padding-top:8px;letter-spacing:.05em}\n.rdc .obs textarea{flex:1;height:58px;min-height:58px;max-height:58px;resize:none;overflow-y:auto;overflow-wrap:anywhere;font:600 15px 'Open Sans',sans-serif;line-height:1.4;border:1px solid var(--nevoa);border-radius:8px;padding:6px 10px;background:var(--rdw);color:var(--text);box-sizing:border-box}\n.rdc .obs textarea::placeholder{font-weight:400;color:var(--cinza);opacity:.8}\n.rdc .kini{background:#2A66AD;min-width:190px;max-width:230px;padding:8px 14px}.rdc .kini small{font-size:9px}.rdc .kini input.dt{display:block;width:100%;max-width:none;box-sizing:border-box;margin:2px 0;padding:2px 0;border:0;background:transparent;color:#fff;font:800 22px Montserrat;color-scheme:dark;cursor:pointer}.rdc .kini input.dt::-webkit-calendar-picker-indicator{filter:invert(1);opacity:.9;cursor:pointer}.rdc .kini .ks{font:600 10px 'Open Sans';opacity:.95}.rdc .stcol{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:6px}.rdc .topo>div.stcol:not(.flag):not(.resumo){flex:0 0 auto;min-width:0}.rdc .kpi.kmini{background:var(--extreme);min-width:0;max-width:none;width:92px;padding:5px 6px;text-align:center;border-radius:10px}.rdc .kpi.kmini b{font-size:15px}.rdc .kpi.kmini small{font-size:8px}.rdc .rdc-card.min .st{margin:0}.rdc .rdc-card.min .resumo{display:flex}.rdc .rdc-card.min .resumo>:not(.kcol){display:none}.rdc .rdc-card.min .topo>.obs.dir{order:2;flex:1 1 0;max-width:none;margin:0 0 0 8px;min-width:200px}.rdc .rdc-card.min .topo>.resumo{order:3;margin-left:14px}.rdc .rdc-card.min .topo>.stcol{order:4}.rdc .rdc-card.min .topo>div:has(>.nl):not(.obs):not(.resumo):not(.stcol){flex:0 1 auto;max-width:42%}.rdc .rdc-card.min .kcol .kpi{width:260px;min-width:260px;max-width:260px;box-sizing:border-box}.rdc .rdc-card.min .topo{align-items:center;padding:20px 20px;gap:18px}.rdc .rdc-card.min .tg.ctg{align-self:center;width:40px;height:40px;font-size:26px}.rdc .rdc-card.min .flag img{height:74px !important;max-width:170px !important;padding:6px 14px}.rdc .rdc-card.min .fab{font-size:13px !important;max-width:140px !important}.rdc .rdc-card.min .nome{font-size:26px}.rdc .rdc-card.min .nome::after{width:46px;height:4px}.rdc .rdc-card.min .chip{font-size:13px;padding:5px 12px}.rdc .rdc-card.min .nl{gap:16px}.rdc .rdc-card.min .chips{gap:8px}.rdc .rdc-card.min .cmt{font-size:15px;margin-top:12px;gap:10px}.rdc .rdc-card.min .cmt b{font-size:12px}.rdc .rdc-card.min .tn{padding:4px 12px;font-size:14px}.rdc .rdc-card.min .tn i{font-size:12px}.rdc .rdc-card.min .kini input.dt{font-size:28px}.rdc .rdc-card.min .kini small,.rdc .rdc-card.min .kcol .kpi small{font-size:11px}.rdc .rdc-card.min .kini .ks{font-size:12px}.rdc .rdc-card.min .kcol .kpi b{font-size:22px}.rdc .rdc-card.min .kcol .kpi .ks{font-size:12px}.rdc .rdc-card.min .kpi.kmini{width:116px;padding:7px 8px}.rdc .rdc-card.min .kpi.kmini b{font-size:19px}.rdc .rdc-card.min .kpi.kmini small{font-size:10px}.rdc .rdc-card.min .st{width:52px;height:52px}.rdc .rdc-card.min .obs textarea{height:84px;max-height:84px;min-height:84px;font-size:17px}.rdc .rdc-card.min .obs b{font-size:13px}.rdc .rdc-card:not(.min) .nome{font-size:26px}.rdc .rdc-card:not(.min) .nome::after{width:46px;height:4px}.rdc .rdc-card:not(.min) .chip{font-size:13px;padding:5px 12px}.rdc .rdc-card:not(.min) .abertura{font-size:15px}.rdc .rdc-card:not(.min) .info{gap:16px 22px;margin-top:12px}.rdc .rdc-card:not(.min) .info label{font-size:12px;gap:4px}.rdc .rdc-card:not(.min) .info label b{font-size:16px}.rdc .rdc-card:not(.min) .info .dt{font-size:15px;padding:4px 7px;max-width:190px;width:auto}.rdc .rdc-card:not(.min) .info .dt.tx{width:190px;max-width:190px}.rdc .rdc-card:not(.min) .info .dt[data-c=Duracao]{width:112px !important}.rdc .rdc-card:not(.min) .fab{font-size:13px !important;max-width:140px !important}.rdc .rdc-card:not(.min) .obs b{font-size:13px}.rdc .rdc-card:not(.min) .obs textarea{font-size:17px;height:76px;max-height:76px;min-height:76px}.rdc .rdc-card:not(.min) .kpi{min-width:240px;max-width:260px}.rdc .rdc-card:not(.min) .kpi small{font-size:11px}.rdc .rdc-card:not(.min) .kpi b{font-size:22px}.rdc .rdc-card:not(.min) .kpi .ks{font-size:12px}.rdc .rdc-card:not(.min) .kini input.dt{font-size:28px;padding:2px 0;max-width:none}.rdc .rdc-card:not(.min) .kpi.kmini{min-width:0;width:116px}.rdc .rdc-card:not(.min) .kpi.kmini b{font-size:19px}.rdc .rdc-card:not(.min) .kpi.kmini small{font-size:10px}.rdc .rdc-card:not(.min) .alerta{font-size:13px;min-width:230px;max-width:300px}.rdc .rdc-card:not(.min) .alerta b{font-size:12px}.rdc .rdc-card:not(.min) .st{width:52px;height:52px}.rdc .rdc-card:not(.min) .tools{font-size:14px}.rdc .rdc-card:not(.min) .vs{font-size:12px}.rdc .rdc-card:not(.min) .vs select{font-size:14px}.rdc .rdc-card:not(.min) .tools button.sec{font-size:12px;padding:6px 12px}.rdc .rdc-card.min .topo{padding:9px 20px;gap:18px}.rdc .rdc-card.min .kcol .kpi:not(.kini) .ks{display:none}.rdc .rdc-card.min .kini input.dt{font-size:26px}.rdc .rdc-card.min .flag img{height:66px !important}.rdc .rdc-card.min .nome::after{margin-top:3px}.rdc .rdc-card.min .nl{gap:14px}.rdc .rdc-card.min .cmt{margin-top:8px}.rdc .rdc-card.min .kcol{gap:5px}.rdc .rdc-card.min .kcol .kpi{width:300px;min-width:300px;max-width:300px;padding:5px 12px}.rdc .rdc-card.min .kini{padding:5px 12px}.rdc .rdc-card.min .kini input.dt{margin:0;padding:0;line-height:1.2}.rdc .rdc-card.min .kcol .kpi .ks,.rdc .rdc-card.min .kini .ks{font-size:10.5px;line-height:1.2}.rdc .rdc-card.min .kpi.kmini{padding:6px 8px}.rdc .rdc-card.min .obs textarea{height:109px;max-height:109px;min-height:109px;line-height:1.7;background-image:repeating-linear-gradient(transparent,transparent calc(1.7em - 1px),rgba(156,199,232,.3) calc(1.7em - 1px),rgba(156,199,232,.3) 1.7em);background-attachment:local;padding-top:4px;padding-bottom:0}.rdc .rdc-card:not(.min) .obs textarea{height:99px;max-height:99px;min-height:99px;line-height:1.7;background-image:repeating-linear-gradient(transparent,transparent calc(1.7em - 1px),rgba(156,199,232,.3) calc(1.7em - 1px),rgba(156,199,232,.3) 1.7em);background-attachment:local;padding-top:4px;padding-bottom:0}.rdc .rdc-card.min .obs textarea{height:58px}.rdc .rdc-card:not(.min) .chip[title='Cliente final'],.rdc .rdc-card:not(.min) .chip[title='Cidade / UF']{display:none}.rdc .cfl{width:190px;display:flex;flex-direction:column;gap:3px;font:700 11px Montserrat;text-transform:uppercase;color:var(--cinza);letter-spacing:.04em;margin-top:8px;align-self:stretch;text-align:left}.rdc .cfl input.dt{width:190px;max-width:190px;box-sizing:border-box;font-size:16px;padding:5px 8px;text-transform:none;letter-spacing:0}.rdc .rdc-card.min .cfl{display:none}.rdc .abx{display:flex;flex-direction:column;align-items:center;gap:2px;font:700 10px Montserrat;text-transform:uppercase;color:var(--cinza);letter-spacing:.04em;text-align:center}.rdc .abx input.dt{width:130px;max-width:130px;box-sizing:border-box;font-size:13px;padding:3px 6px;text-transform:none;letter-spacing:0}.rdc .rdc-card.min .abx{display:none}\n.rdc .dt.esp{text-transform:uppercase}.rdc .dt.esp.vz{border-color:#f2a600;background:#fff8e6}\n\n.rdc .kini.kmob.pz{background:#C96A0A}\n@media (min-width:1300px){.rdc .rdc-card.min .kcol{display:grid;grid-template-columns:auto auto}.rdc .rdc-card.min .kcol .kpi{width:250px;min-width:250px;max-width:250px}.rdc .rdc-card.min .kcol .klado{grid-column:2;grid-row:1 / 3;display:flex;flex-direction:column;justify-content:center}}";
function css(){if(document.getElementById('rdc-css'))return;
  if(!document.getElementById('rdc-fonts')){const l=document.createElement('link');l.id='rdc-fonts';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,600;0,700;0,800;1,600&family=Open+Sans:ital,wght@0,400;0,600;1,400&display=swap';document.head.appendChild(l);}
  const s=document.createElement('style');s.id='rdc-css';s.textContent=CSS;document.head.appendChild(s);}
function montar(panel){
  const D=DATAx();if(!D||!panel||panel.querySelector(':scope>.rdc'))return;
  const p=(D.parques||[]).find(x=>x.ParkID===panel.dataset.parkid);
  if(!p||p.Placeholder||(p.Bloco!=='b2'&&p.Bloco!=='b3'))return; if(String(p.Cronograma||'').indexOf('"tipo":"tec-todos"')>=0)return;
  css();
  const host=document.createElement('div');host.className='rdc';panel.insertBefore(host,panel.firstChild);panel.classList.add('rdc-on');
  try{const S=montarEstado(p);S.host=host;ESTADOS[p.ParkID]=S;ligar(S);render(S);}
  catch(e){console.error('[RDCron]',e);panel.classList.remove('rdc-on');host.remove();}
}
function varrer(){['b2','b3'].forEach(id=>{const c=document.getElementById(id);if(c)c.querySelectorAll('.panel[data-parkid]').forEach(montar);});}
/* 14/12/2026 (Robson): varias pessoas montam equipes ao mesmo tempo. (1) antes de gravar um nome, confere se a vaga ainda esta como esta na tela; se outra pessoa mudou, NAO sobrescreve e atualiza a tela. (2) a cada 30 s, com a aba aberta e sem edicao em andamento, recarrega equipe/backups/cronogramas da planilha. */
async function lerFresco(){try{const f=G('apiGet');if(typeof f!=='function')return null;const d=await f();return d&&Array.isArray(d.equipe)&&Array.isArray(d.aprovados)?d:null;}catch(e){return null;}}
function aplicarFresco(d){const D=DATAx();if(!D)return;['equipe','aprovados','parques'].forEach(k=>{if(Array.isArray(d[k])&&Array.isArray(D[k]))D[k].splice(0,D[k].length,...d[k]);});
 try{const ra=G('renderAll');if(typeof ra==='function')ra();}catch(e){}
 ['b2','b3'].forEach(id=>{const c=document.getElementById(id);if(c)c.querySelectorAll('.panel[data-parkid]>.rdc').forEach(h=>{h.parentNode.classList.remove('rdc-on');h.remove();});});
 varrer();}
async function conflito(sheet,row,field,antes){
 if(!row)return false;const d=await lerFresco();if(!d)return false;
 const lista=sheet==='RD_Equipe'?d.equipe:d.aprovados;const r=lista.find(x=>Number(x._row)===Number(row));if(!r)return false;
 const a=String(antes==null?'':antes).trim().toUpperCase(),b=String(r[field]==null?'':r[field]).trim().toUpperCase();
 if(a===b)return false;
 aviso('Esta vaga foi alterada por outra pessoa. A tela foi atualizada; refaça a troca se ainda for necessária.');
 aplicarFresco(d);return true;}
function sigDados(x){return JSON.stringify([(x.equipe||[]).map(r=>[r._row,r.ParkID,r.Ordem,r.Val1]),(x.aprovados||[]).map(r=>[r._row,r.ParkID,r.Ordem,r.Nome]),(x.parques||[]).map(r=>[r._row,r.ParkID,r.Cronograma])]);}
async function sincronizarFresco(){
 if(SYNCING||document.hidden||PENDG>0||Date.now()<SYNCPAUSA||Date.now()-ULTG<10000)return;
 const ae=document.activeElement;if(ae&&(/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)||ae.isContentEditable))return;
  SYNCING=true;
 try{const d=await lerFresco();if(!d||PENDG>0||Date.now()-ULTG<10000)return;
  const D=DATAx();if(!D)return;
  if(sigDados(d)!==sigDados(D)){SYNCN++;if(SYNCN>3){SYNCPAUSA=Date.now()+300000;SYNCN=0;return;}aplicarFresco(d);}else SYNCN=0;
 }finally{SYNCING=false;}}
/* ===== renomear projeto no card do cronograma (Bloco 3, so ADMIN) -- 15/12/2026, Robson. No layout novo o cabecalho antigo (h2 editavel) fica oculto; aqui o nome do cabecalho novo vira editavel. Mesma gravacao do rdo-equipes.js (updateCell NomeParque); o servidor so aceita ADMIN e Bloco 3. ===== */
(function(){
  if(window.__rdcNome)return;window.__rdcNome=1;
  const ehAdmin=()=>{try{const i=window.EWAuth&&window.EWAuth.info?window.EWAuth.info():null;return !!(i&&i.perfil==='ADMIN');}catch(e){return false;}};
  const antes=new WeakMap();
  const st=document.createElement('style');st.textContent='.rdc-nome-edit{cursor:text;border-bottom:1px dashed rgba(255,255,255,.45)}.rdc-nome-edit:hover{border-bottom-color:#2e9e6b}.rdc-nome-edit:focus{outline:2px solid #2e9e6b;outline-offset:2px;border-bottom-color:transparent}';document.head.appendChild(st);
  function aviso(msg,ok){const d=document.createElement('div');d.textContent=msg;d.style.cssText='position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100000;color:#fff;padding:10px 16px;border-radius:8px;font:600 13px sans-serif;max-width:640px;box-shadow:0 6px 18px rgba(0,0,0,.45);background:'+(ok?'#1f6b47':'#7a1f1f');document.body.appendChild(d);setTimeout(()=>d.remove(),5000);}
  const SEL='#b3 .panel[data-parkid] .rdc .nl>.nome';
  function marcar(){if(!ehAdmin())return;document.querySelectorAll(SEL).forEach(n=>{if(n.getAttribute('contenteditable')!=='true'){n.setAttribute('contenteditable','true');n.classList.add('rdc-nome-edit');n.title='Editar nome do projeto (só administrador). Enter para salvar, Esc para cancelar.';n.spellcheck=false;}});}
  document.addEventListener('focus',e=>{const h=e.target;if(h&&h.matches&&h.matches('.rdc-nome-edit'))antes.set(h,h.textContent.trim());},true);
  document.addEventListener('keydown',e=>{const h=e.target;if(!h||!h.matches||!h.matches('.rdc-nome-edit'))return;if(e.key==='Enter'){e.preventDefault();h.blur();}else if(e.key==='Escape'){e.preventDefault();h.textContent=antes.get(h)||h.textContent;h.blur();}},true);
  document.addEventListener('blur',e=>{
    const h=e.target;if(!h||!h.matches||!h.matches('.rdc-nome-edit'))return;
    const pn=h.closest('.panel'),velho=antes.get(h)||'',novo=h.textContent.replace(/\s+/g,' ').trim().toUpperCase();
    if(!pn)return;
    if(!novo){h.textContent=velho;aviso('Nome do projeto não pode ficar vazio.');return;}
    if(novo===velho.toUpperCase()){h.textContent=velho;return;}
    h.textContent=novo;
    Promise.resolve(G('apiPost')({action:'updateCell',sheet:'RD_Parques',row:Number(pn.dataset.row),parkId:pn.dataset.parkid,field:'NomeParque',value:novo,autoUnblank:false})).then(r=>{
      if(r&&r.ok!==false){antes.set(h,novo);try{const D=G('DATA');((D&&D.parques)||[]).forEach(x=>{if(x&&x.ParkID===pn.dataset.parkid)x.NomeParque=novo;});}catch(er){}aviso('Nome do projeto salvo: '+novo,true);return;}
      h.textContent=velho;const m=r&&r.motivo;
      aviso(m==='NEGADO'?'Só o administrador pode renomear projetos.':m==='SO_BLOCO_3'?'Só dá para renomear projetos do Bloco 3.':m==='LINHA_MUDOU'?'A tela está desatualizada. Recarregue (Ctrl+F5) e tente de novo.':'Não foi possível salvar o nome ('+(m||'erro')+').');
    }).catch(()=>{h.textContent=velho;aviso('Sem conexão: o nome não foi salvo.');});
  },true);
  let ag=0;new MutationObserver(()=>{if(ag)return;ag=requestAnimationFrame(()=>{ag=0;marcar();});}).observe(document.body,{childList:true,subtree:true});
  let n=0;const t=setInterval(()=>{marcar();if(++n>60)clearInterval(t);},1000);
})();
function iniciar(){
  varrer();carregarContatos();carregarNiveis();setInterval(()=>{sincronizarFresco().catch(()=>{});},30000);
  ['b2','b3'].forEach(id=>{const c=document.getElementById(id);if(!c)return;new MutationObserver(()=>varrer()).observe(c,{childList:true});});
}
window.RDCron={varrer,versao:1,estado(id){const S=ESTADOS[id];return S?{tit:S.tit.map(t=>t?t.nome:null),bkp:S.bkp.map(t=>t?t.nome:null),ge:!!S.ge}:null;},async trocar(id,bi,ti){const S=ESTADOS[id];if(!S)return false;P=S;await trocar(S,bi,ti);return true;},async retirar(id,g,ti,mot){const S=ESTADOS[id];if(!S)return false;P=S;await retirar(S,g,ti,mot);return true;},async substituir(id,g,ti,mot,nome){const S=ESTADOS[id];if(!S)return false;P=S;await retirar(S,g,ti,mot);P=S;await indicar(S,g,ti,nome);return true;},desligar(){document.querySelectorAll('.rdc').forEach(h=>{h.closest('.panel').classList.remove('rdc-on','rdc-old');h.remove();});}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
