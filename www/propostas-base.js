/* BASE DE PROPOSTAS POR FUNÇÃO — Extreme Wind (gerada em 09/12/2026 a partir dos modelos PDF/PPTX 2026-2027)
 * Regra: na dúvida vale o MENOR valor; todo campo duvidoso fica com status 'duvida' ou 'erro', traz alternativas e pode ser trocado.
 * status: 'ok' (consistente) | 'duvida' (confirmar) | 'erro' (possível erro no documento de origem)
 * num: valores numéricos que o portal usa para calcular. Sem nomes de pessoas. Projeto México fica fora (variante por zona).
 */
(function(){
var PD_MES=5199.60; // 1.200/semana × 4,333 semanas
function r2(n){return Math.round(n*100)/100}
function clt(h){var s=190*h,d=31*h;return r2(s+s*.3+d+d*.3)}
function C(k,rot,val,st,nota,alt){return {k:k,rotulo:rot,valor:val,status:st||'ok',nota:nota||'',alternativas:alt||[]}}
var ODO='SulAmérica 100% gratuito';
var PDS=C('perdiem','Per diem (hospedagem e alimentação)','R$ 1.200,00 por semana (estimativa R$ 5.199,60/mês). Não pago em férias, aguardando projeto na origem e incapacidade.','duvida','Menor valor adotado. Você citou R$ 1.400; os documentos trazem R$ 1.200/semana.',['R$ 1.400,00 por semana']);
var BD=C('bonus','Bônus de desempenho (separado do per diem)','R$ 0,00 a R$ 1.400,00 por mês, conforme avaliação individual/equipe');
var BT=C('ticket','Bônus ticket (cliente específico)','Variável, até R$ 850,00 por mês');
var ODOC=C('odonto','Plano odontológico',ODO);
var REQ1='Acesso por cordas N1; GWO BST; GWO ART. Certificados válidos, com módulos e relatório Winda. Sem curso: declara ciência do programa de qualificação e descontos após convocação.';
function tec(id,nome,sub,h,req,extra){
 extra=extra||{};
 var cs=[req,C('contrato','Tipo de contrato','Intermitente'),C('setor','Setor','Técnico Vertical'),C('zona','Zona de trabalho','Brasil'),
  C('hora','Valor da hora','R$ '+h.toFixed(2).replace('.',','),extra.horaSt||'ok',extra.horaNota||'',extra.horaAlt||[]),
  C('estimativa','Estimativa mensal CLT','190h × hora + 31h DSR × hora, com 30% de periculosidade (só em projeto, ACT 2026-2027) = R$ '+clt(h).toLocaleString('pt-BR',{minimumFractionDigits:2}))];
 if(extra.clausula)cs.push(extra.clausula);
 cs.push(PDS,BD);if(!extra.semTicket)cs.push(BT);cs.push(ODOC);
 cs.push(C('total','Total mensal estimado','Fixo + per diem (sem bônus) = R$ '+(clt(h)+PD_MES).toLocaleString('pt-BR',{minimumFractionDigits:2}),'duvida','Menor valor adotado: não soma bônus. Os documentos somam R$ 800, R$ 1.400 ou R$ 2.250 conforme o modelo.',['Somar bônus de desempenho máximo (R$ 1.400)','Somar bônus + ticket (R$ 2.250)']));
 return {id:id,grupo:'tec',nome:nome,sub:sub,num:{hora:h,clt:clt(h),perdiem_semana:1200,perdiem_mes:PD_MES,bonus_max:1400,ticket_max:extra.semTicket?0:850},campos:cs};
}
function reqC(txt,st,nota,alt){return C('requisito','Requisito técnico',txt,st,nota,alt)}
var CLAUSULA=C('evolucao','Evolução N1 → N2','Quem certificar N2 e for convocado formalmente a exercer N2 recebe +28,02% por hora, passando a R$ 14,95.','erro','Menor valor adotado (o escrito no documento). 11,90 × 1,2802 ≈ 15,23, próximo do N2 oficial (15,24): o "14,95" parece erro de digitação. Base do percentual: 11,90 ou 13,34?',['Hora passa a R$ 15,23 (11,90 × 1,2802)','Hora passa a R$ 15,24 (igual ao N2)','+28,02% sobre 13,34 = R$ 17,08']);
var HORA_COEX='Coexistem 11,90 e 13,34 para N1. Adotado o menor (11,90) no cargo base; 13,34 fica como cargo próprio.';
var ADMSAL='Valor de um documento vinculado a uma pessoa. Confirme se é tabela do cargo.';
var BEN1='Vale alimentação R$ 320 + vale refeição R$ 440 + vale transporte R$ 220 = R$ 980 (cartão Solides)';
var BEN2='Vale alimentação R$ 336 + vale refeição R$ 462 + vale transporte R$ 231 = R$ 1.029 (cartão Solides)';
var PLR='PLR anual R$ 1.063,44 (2 parcelas de R$ 531,72, em setembro e março)';
function adm(id,nome,sub,cs,num){return {id:id,grupo:'adm',nome:nome,sub:sub,num:num||{},campos:cs}}
var PDADM=C('perdiem_adm','Per diem','Mensal para quem trabalha presencial; semanal, só quando viaja, para híbrido/home office. Valor não consta nos documentos.','duvida','Informe o valor por cargo (o Líder de HUB cita R$ 1.200 quando viaja).');
var BPROD=C('bonus_prod','Bônus de produtividade','Expectativa de R$ 550,00 por mês (faturamento previsto com 15 equipes), separado do per diem','duvida','Estimativa, não garantia. Manter como expectativa?');
var BASE=[
 tec('t1','Técnico em Compósitos (N1)','Hora 11,90',11.90,reqC(REQ1),{horaSt:'duvida',horaNota:HORA_COEX,horaAlt:['R$ 13,34'],clausula:CLAUSULA}),
 tec('t2','Técnico em Compósitos I (N1)','Hora 13,34 (dissídio 2026)',13.34,reqC(REQ1),{horaSt:'duvida',horaNota:'Coexiste com a hora de 11,90. Os PPTX citam 13,34 como já considerado o dissídio de 2026.',horaAlt:['R$ 11,90']}),
 tec('t3','Técnico em Compósitos II (N2)','Intermitente, hora 15,24',15.24,reqC('Acesso por cordas N1; GWO BST; GWO ART. Certificados válidos, com módulos e relatório Winda.','erro','Cargo N2 com requisito de cordas N1. Adotado o menor nível (como escrito). Pode ser erro de cópia.',['Acesso por cordas N2; GWO BST; GWO ART'])),
 (function(){var c=tec('t4','Técnico em Compósitos II (N2) — CLT indeterminado','Salário fixo',15.24,reqC('Acesso por cordas N1; GWO BST; GWO ART','erro','Mesmo requisito N1 num cargo N2.',['Acesso por cordas N2; GWO BST; GWO ART']),{semTicket:false});
  c.num={salario:3352.80,periculosidade:1005.84,bruto:4358.64,perdiem_semana:1200,perdiem_mes:PD_MES,bonus_max:1400,ticket_max:850};
  c.campos=[c.campos[0],C('contrato','Tipo de contrato','Indeterminado (CLT)'),C('setor','Setor','Técnico Vertical'),C('zona','Zona de trabalho','Brasil'),
   C('salario','Salário-base','R$ 3.352,80'),C('peric','Periculosidade estimada','R$ 1.005,84 (30%, só em projeto)'),C('bruto','Total bruto estimado','R$ 4.358,64 (antes dos descontos legais)'),PDS,BD,BT,ODOC,
   C('total','Total mensal estimado','Fixo + per diem (sem bônus) = R$ '+(4358.64+PD_MES).toLocaleString('pt-BR',{minimumFractionDigits:2}),'duvida','Menor valor adotado: não soma bônus.',['Somar bônus de desempenho máximo (R$ 1.400): R$ 10.958,24'])];
  return c})(),
 tec('t5','Técnico em Compósitos II (N2) — faixa 18,36','Cordas N2 e GWO BR',18.36,reqC('Acesso por cordas N2; GWO BST; GWO ART; GWO BR. Sem algum curso: declara ciência do programa de qualificação e descontos.'),{horaSt:'duvida',horaNota:'Terceira faixa de hora para N2 (15,24 e 18,36). Confirme se é vigente ou específica.',horaAlt:['R$ 15,24']}),
 tec('t6','Técnico Especialista (N3)','Cordas N3, hora 22,89',22.89,reqC('Acesso por cordas N3; GWO BST; GWO ART; GWO BR. Certificados válidos, com módulos e relatório Winda.'),{}),
 {id:'t7',grupo:'tec',nome:'Auxiliar de Qualidade (Inspeção)',sub:'Intermitente, hora 11,90',num:{hora:11.90,clt:clt(11.90),perdiem_semana_campo:1200,perdiem_semana_domicilio:600},campos:[
  C('contrato','Tipo de contrato','Intermitente'),C('setor','Setor','Inspeção'),C('zona','Zona de trabalho','Brasil'),
  C('hora','Valor da hora','R$ 11,90','duvida','Mesma hora do N1 antigo. Confirme se vale.',['R$ 13,34']),
  C('estimativa','Estimativa mensal CLT','R$ '+clt(11.90).toLocaleString('pt-BR',{minimumFractionDigits:2})),
  C('perdiem','Per diem','R$ 1.200,00 por semana em campo/fora do domicílio (estimativa R$ 5.199,60/mês)\nR$ 600,00 por semana no domicílio (estimativa R$ 2.598,00/mês)'),ODOC]},
 adm('a1','Auxiliar de Almoxarifado','Recife-PE',[C('req','Requisitos','Ensino médio; trabalho em equipe e comunicação; atenção ao detalhe'),C('contrato','Tipo de contrato','Determinado inicial de 5 meses'),C('salario','Salário','R$ 1.635,00','duvida',ADMSAL),C('benef','Benefícios',BEN1),C('extras','Extras',PLR+'\nPlano odontológico '+ODO),C('obs','Observação','Inclui condução de moto e carro, inclusive em viagens. Horas extras ou banco de horas a critério da empresa.'),PDADM],{salario:1635}),
 adm('a2','Técnico em Segurança Trainee','Recife-PE',[C('req','Requisitos','Experiência em segurança do trabalho; sistemas de gestão e Office'),C('contrato','Tipo de contrato','Determinado'),C('salario','Salário','R$ 1.890,00','duvida',ADMSAL),C('benef','Benefícios',BEN2),BPROD,C('extras','Extras',PLR+'\nPlano odontológico '+ODO),PDADM],{salario:1890}),
 adm('a3','Auxiliar de Logística','Recife-PE',[C('req','Requisitos','Experiência em logística; sistemas de gestão e Office'),C('contrato','Tipo de contrato','Determinado'),C('salario','Salário','R$ 2.014,46','duvida',ADMSAL),C('benef','Benefícios',BEN2),BPROD,C('extras','Extras',PLR+'\nPlano odontológico '+ODO),PDADM],{salario:2014.46}),
 adm('a4','Auxiliar Administrativo I','Recife-PE',[C('req','Requisitos','Ensino médio; experiência em administração; sistemas de gestão e Office'),C('contrato','Tipo de contrato','Inicialmente determinado'),C('salario','Salário','R$ 2.270,00','duvida',ADMSAL),C('benef','Benefícios',BEN1),BPROD,C('extras','Extras',PLR+'\nPlano odontológico '+ODO),PDADM],{salario:2270}),
 adm('a5','Auxiliar de Qualidade (administrativo)','Home office',[C('req','Requisitos','Ensino médio; experiência em qualidade; sistemas de gestão e Office'),C('contrato','Tipo de contrato','Determinado; contratação após teste de 1 mês'),
  C('salario','Salário','R$ 2.270,00','erro','Dois valores para o mesmo cargo. Adotado o menor.',['R$ 2.743,00']),
  C('benef','Benefícios','Vale alimentação R$ 320 (cartão Solides)','erro','R$ 320 numa proposta e R$ 380 em outra. Adotado o menor.',['Vale alimentação R$ 380']),
  C('bonus_prod','Bônus de produtividade','Sem bônus de produtividade','duvida','Presente numa proposta (R$ 550) e ausente na outra. Adotado o menor (ausente).',['Expectativa de R$ 550,00 por mês']),
  C('extras','Extras',PLR+'\nPlano odontológico '+ODO),PDADM],{salario:2270}),
 adm('a6','Analista de Qualidade Sênior','Híbrido (presencial e home office)',[C('req','Requisitos','Experiência em qualidade; sistemas de gestão e Office'),C('contrato','Tipo de contrato','Determinado'),C('salario','Salário','R$ 4.000,00','duvida',ADMSAL),C('benef','Benefícios','Vale alimentação R$ 320 (cartão Solides); periculosidade de 30% quando em campo'),
  C('perdiem_adm','Per diem','Semanal, sempre que houver necessidade de viajar. Valor não consta no documento.','duvida','Informe o valor semanal.'),C('bonus','Bônus de desempenho de equipe','Variável, média até R$ 1.000,00 por mês, separado do per diem'),C('extras','Extras',PLR+'\nPlano odontológico '+ODO)],{salario:4000}),
 adm('a7','Líder de HUB — CLT determinado','Home office, visitas em campo',[C('req','Requisitos','Ensino médio; experiência em supervisão; sistemas de gestão e Office'),C('contrato','Tipo de contrato','Determinado'),C('salario','Salário','R$ 4.342,38','duvida',ADMSAL),
  C('bonus','Bônus','Performance R$ 192,00 por equipe + faturamento média R$ 148,00 por equipe. Com 7 equipes, média de R$ 2.383,00/mês, se atingir a meta.'),C('benef','Benefícios','Vale alimentação R$ 320 (cartão Solides); periculosidade de 30% em campo'),
  C('perdiem_adm','Per diem','R$ 1.200,00 sempre que houver necessidade de viajar','duvida','Confirme se é semanal.',['R$ 1.200,00 por semana']),C('extras','Extras',PLR+'\nBônus da função de supervisor\nPlano odontológico '+ODO)],{salario:4342.38}),
 adm('a8','Líder de HUB — PJ','Home office, visitas em campo',[C('req','Requisitos','Ensino médio; experiência em supervisão; sistemas de gestão e Office'),C('contrato','Tipo de contrato','Pessoa jurídica'),
  C('salario','Remuneração','R$ 5.500,00','duvida','Duas versões PJ (5.500 e 6.000). Adotado o menor.',['R$ 6.000,00']),
  C('benef','Benefícios','Vale alimentação R$ 336 + vale refeição R$ 580,80 + vale transporte R$ 112,20 (Solides); periculosidade de 30% em campo','erro','PJ com vale-transporte, VR e periculosidade: confirme se aplica. Mantido como escrito na versão de R$ 5.500.',['Vale alimentação R$ 320; periculosidade de 30% em campo (como na versão de R$ 6.000)']),
  C('bonus','Bônus','Por equipe: R$ 2.150,00/mês com 10 equipes. Por produção: R$ 920,00/mês com 10 equipes (estimativas).'),
  C('perdiem_adm','Per diem','Sempre que houver necessidade de viajar. Valor não consta.','duvida','Informe o valor.'),
  C('extras','Extras','PLR anual R$ 1.063,44 (2 × R$ 531,72)\nBônus da função de supervisor\nPlano odontológico '+ODO,'duvida','Uma versão traz PLR de R$ 1.116,62. Adotado o menor.',['PLR anual R$ 1.116,62 (2 × R$ 558,31)'])],{salario:5500}),
 {id:'regras',grupo:'adm',nome:'Regras gerais de per diem e bônus',sub:'Confirmadas por Robson em 09/12/2026',num:{},campos:[
  C('r1','Técnico em campo','Per diem semanal; bônus mensal separado'),C('r2','Administrativo presencial','Per diem mensal; bônus mensal separado'),
  C('r3','Administrativo híbrido ou home office','Per diem semanal somente quando viaja; bônus mensal separado'),C('r4','Projeto México','Fora do catálogo padrão; variante por zona (Américas) com per diem e bônus em dólar')]}
];
window.PROPOSTAS_BASE={gerada:'2026-12-09',regra:'na dúvida, menor valor; campos duvidosos marcados e alteráveis',cargos:BASE};
})();
