# App Mobile Extreme Wind — como gerar o .apk

Este pacote é enxuto de propósito (20 arquivos): o GitHub vai montar o projeto
Android completo sozinho a cada build, então não precisamos subir node_modules
nem as pastas android/ios prontas. Isso também significa que dá pra subir tudo
pelo próprio site do GitHub, sem instalar nada no computador.

Siga o guia que o Claude te passou na conversa (ou peça pra ele repetir).

---

## Histórico de versões

Regra (02/12/2026): todo commit feito pelo Claude registra aqui o que mudou, e a mensagem do commit começa com a versão.
Versão no formato `MAJOR.MINOR.PATCH`: funcionalidade nova sobe o número do meio; correção sobe o último.
Os commits automáticos dos workflows (Dropbox → GitHub) não mudam a versão.

### v1.35.0 — 30/12/2026
- **Reunião Diária: a previsão de mobilização fica sempre antes do início** (`www/rdo-cronograma.js`). O limite é a véspera do "Início previsto" (ou da "Integração do técnico", na troca). Data digitada depois disso é recusada com aviso; se os prazos das etapas passarem do limite, o quadro mostra a véspera e informa a data que daria pelas etapas.
- **Mesma posição em todos os cards:** a mobilização vem primeiro e o "Início previsto" fica ao lado, como nas trocas.

### v1.34.1 — 30/12/2026
- **Reunião Diária: nos cards de troca, "Entrada do técnico" virou "Integração do técnico"** e trocou de lugar com a "Previsão de mobilização", que agora vem primeiro (`www/rdo-cronograma.js`). Só texto e posição: continua gravando na coluna Data. Os projetos comuns não mudam.

### v1.34.0 — 30/12/2026
- **Reunião Diária: troca de técnico mantém o prazo do projeto** (`www/rdo-cronograma.js`). O card de troca mostra "Entrada do técnico" e "Conclusão do projeto (mantida)", lida do projeto original, no lugar do tempo previsto. Ao ir para Parques Ativos, a troca criada em "Novo projeto" recebe essa mesma data, e não hoje + 2 meses.
- **Botão "Indicar troca"** no "Novo projeto" e dentro do card: a pessoa escolhe o projeto que recebe os técnicos. Fica no JSON do Cronograma (`troca` = ParkID do original; vazio = não é troca) e vale mais que o nome do card. As trocas do "Substituir técnico" já nascem ligadas. Na `dashboard-reuniao-diaria.html` mudaram o nome final e a gravação do projeto novo.
- **Quadro "Previsão de mobilização"** nos cards dos Blocos 2 e 3: vem do prazo da etapa Mobilização do último titular; a data digitada vale no lugar (`mob` no Cronograma) e apagá-la volta para o cálculo. Data vencida fica laranja. Nenhuma coluna nova na planilha.

### v1.33.0 — 30/12/2026
- **Reunião Diária: Bloco 3 em lista, agrupado por cliente** (`www/rdo-clientes-b3.js`, novo + 1 linha na `dashboard-reuniao-diaria.html`). Primeiro tudo da GE, depois Siemens, depois Nordex e os demais, com o logo, o nome e a quantidade no título de cada grupo. Usa o campo Fabricante do projeto.
  Dentro do cliente, primeiro as trocas e depois os projetos, na ordem de sempre. Antes as trocas de todos os clientes ficavam juntas no topo. Técnico solto em mais de um cliente fica num grupo no fim.
  O cronômetro segue a mesma ordem. `www/rdo-substituir.js`: o `topoTec` deixa de mexer no Bloco 3; nos outros blocos continua igual. Para desligar: tirar a linha do `<script>`.

### v1.32.0 — 30/12/2026
- **Reunião Diária: mudou técnico, bloco ou projeto, a Mobilização do Portal é avisada** (`www/rdo-mobilizacao.js`). Depois de uma gravação que deu certo, espera 15 segundos (para juntar várias mudanças) e manda `mobAvisoRD` ao Portal, que relê a Reunião e iguala a equipe do card.
  O aviso não leva nome nem matrícula. Se falhar, tenta até 3 vezes, e o Portal lê a Reunião sozinho a cada 15 minutos. Precisa do Portal v1.41.0; a gravação da Reunião não depende do aviso.

### v1.31.0 — 30/12/2026
- **Reunião Diária: no Bloco 2, a faixa "Mobilização" mostra as demais partes, item a item** (`www/rdo-mobilizacao.js`): Integração, Almoxarifado, Logística e Mobilizado, com o que já está pronto e o que falta. Na Integração aparece a data marcada pelo parque.
  No Bloco 3 ela mostra só as etapas até a Documentação/EHS. O botão "Abrir na Mobilização" leva ao card no Portal, onde cada setor marca o que é dele.
  Quem passa o projeto do Bloco 3 para o 2 é o Portal (v1.40.0), quando o card sai da Documentação/EHS. Com o Portal antigo, a faixa fica como na v1.30.0.

### v1.30.0 — 30/12/2026
- **Reunião Diária: faixa "Mobilização" nos cards dos Blocos 2 e 3** (`www/rdo-mobilizacao.js`, novo + 1 linha na `dashboard-reuniao-diaria.html`). Mostra as etapas concluídas na Mobilização de Equipes
  do Portal, com a data, o que falta marcar por setor e o que foi pedido (REQ de material e troca de técnico). "NOVO" = desde o último dia útil. Só leitura, no máximo 1 consulta a cada 2 minutos e só com o Bloco 2 ou 3 aberto.
  Lê `?acao=mobAndamento` do portal (v1.39.0). Sem resposta, o card fica como antes. Para desligar: tirar a linha do `<script>`.

### v1.29.2 — 29/12/2026
- **Versão do Painel à vista**: selo azul no topo, ao lado de "Atualizado", e na tela de login (`login/tpl/overlay.html`).
  O número fica num lugar só, no fim do `www/index.html` (`[data-versao]`). **Todo commit de versão troca esse número junto com o topo deste LEIA-ME.**

### v1.29.1 — 29/12/2026
- **Reunião Diária: a aba não congela mais quando a lista de técnicos falha** (`www/rdo-equipes.js`, função `certsAuto`, + ajuste no `tools/espelho_front.py`).
  Com a falha, o freio do EWAuth respondia na hora e a função se chamava de novo sem parar. Agora ela só repete quando a lista chega; se não chegar, tenta na próxima atualização da tela.

### v1.29.0 — 29/12/2026
- **Vagas: aviso antes de mudar o status de técnico que está em projeto** (`www/rdo-vagas-titular.js`). Se ele é titular ou backup num card dos Blocos 1, 2 ou 3, a tela mostra onde ele está
  e só salva com "Estou ciente … e assumo a responsabilidade" marcado. O motivo recebe "[ciente: estava em PROJETO]" e o servidor já guarda quem mudou e quando.
  Não avisa quando o status novo combina com o lugar (Ativo no Bloco 1; Aguardando convocação nos Blocos 2/3). Vale na tabela, no botão "Aplicar" do aviso e na pergunta do Substituir.
  A lista do aviso "deixou de ser titular" também mostra em que card a pessoa ainda aparece (ex.: backup).

### v1.28.0 — 29/12/2026
- **Vagas: a troca manual de status voltou a funcionar** (`www/rdo-equipes.js` + ajuste no `tools/espelho_front.py`). Desde 11/12 a caixa "Perfil" (`rdo-perfil.js`) fica antes da caixa de status na linha do técnico,
  e o salvamento lia "a primeira caixa da linha": mandava o perfil (ex.: AJUDANTE) como status e o servidor recusava. Agora lê a caixa de status pelo nome. O ajuste está também no espelho do Dropbox, senão a cópia de lá apagaria a correção.
- **Vagas: aviso "deixou de ser titular"** (`www/rdo-vagas-titular.js`, arquivo novo). Mostra a lista que o servidor já calcula (titulares que saíram do projeto e continuam com o status antigo), com o status sugerido e um botão "Aplicar" por técnico. Nada muda sozinho; "Desligado" não aparece ali.
- **Troca manual de status sem o freio do EWAuth** e com o motivo real da recusa na tela (ex.: "servidor ocupado") no lugar de "falha".
- **Substituir técnico (Bloco 2/3): pergunta o novo status de quem sai** (`www/rdo-substituir.js`), sugerindo "Indisponível" quando o motivo é indisponibilidade. Desligamento continua só pela aba Vagas.

### v1.27.0 — 29/12/2026
- **Reunião Diária: barra das abas e do cronômetro sobe e desce** (`www/dashboard-reuniao-diaria.html`, bloco `RD-ABAS`). A barra fica presa no topo e tapava os cards ao rolar.
  "▲ Recolher abas" deixa só uma faixa fina com o projeto da vez e o tempo (vermelha quando estoura); "▼ Mostrar abas" traz tudo de volta.
  A escolha fica guardada no navegador. Espaço e setas do teclado continuam comandando o cronômetro. Vale também dentro do Painel; no celular nada muda.

### v1.26.0 — 24/12/2026
- **Reunião Diária: avarias do quadro Veículos / Frota voltam a vir do painel de Frota** (cards de Frotas › Manutenção,
  KPI consolidado). A planilha mantinha itens N/OK de reparos já resolvidos (ex.: para-brisa do UHS5E92, Oitis 1).
- Parque e condutor continuam vindo da planilha de Controle de Frota; Revisão, Pneus e Mecânico, do Plano de Ação.
- Avaria marcada só na planilha (N/OK) deixa de aparecer na reunião até entrar no painel de Frota.

### v1.25.3 — 22/12/2026
- **Mob e Desmob legível no celular** (`www/dashboard-mob-desmob.html`, só CSS em telas até 700 px; computador igual).
  Cada técnico vira um bloco (nome inteiro, Mob · Município/UF · Telefone, botões Endereço e Substituto inteiros); o telefone volta a aparecer no celular; Mobilizar/Desmobilizar na largura do quadro; KPIs em 2×2; últimos eventos em blocos com o projeto; janela abre por baixo, campos 16 px (sem zoom no iPhone).
  Depende da ordem das colunas da tabela (Técnico, Mob, Município/UF, Telefone, ações): se mudar, ajustar o mesmo `@media`.

### v1.25.2 — 21/12/2026
- **Sessão aberta pelo Portal se mantém no Painel, igual ao sentido contrário** (`www/ew-auth.js` e `login/tpl/ew-auth.js`).
  Quem entra no Painel pelo botão do Portal fica com a sessão guardada no navegador (12 h, renova a cada uso; "Sair" apaga), como acontece no Portal quando a pessoa vem do Painel. Antes ela valia só naquela aba.
  Precisa do servidor de login com `lembrado: true` no `PortalSso.gs`; com o servidor antigo continua só na aba (nada quebra).

### v1.25.1 — 21/12/2026
- **Entrada pelo Portal não mostra mais o Painel de outra pessoa** (`www/ew-auth.js` e `login/tpl/ew-auth.js`).
  Achado no teste de ponta a ponta: se o navegador já tinha outra pessoa logada no Painel e a entrada pelo Portal era recusada (ex.: conta pendente), a tela ficava com a sessão antiga e o aviso ficava escondido. Agora, ao chegar com `#ewPortal=`, o Painel encerra a sessão antiga antes da troca: se der certo entra a pessoa certa; se falhar aparece o login com o motivo.
- `www/sw.js` cache `extreme-wind-v11`.

### v1.25.0 — 21/12/2026
- **Login único, caminho de volta: o Portal Administrativo abre o Painel Geral já logado** (`www/ew-auth.js` e `login/tpl/ew-auth.js`).
  No Portal, menu da conta > **Painel Geral**: abre o Painel numa aba nova com `#ewPortal=CODIGO` (uso único, 2 minutos). O `ew-auth.js` tira o código da barra de endereço na hora e chama `sessaoPortal` no servidor de login; o servidor troca o código com o servidor do Portal (quem diz a matrícula é o servidor, nunca o navegador) e abre a sessão do Painel com o perfil do Painel.
  Só entra quem tem conta **ATIVA** no Painel; pendente vê o aviso para fazer o primeiro acesso uma vez.
- Servidor de login (conta extwindlog): arquivo novo `PortalSso.gs` + 1 linha no roteador (`sessaoPortal`). Cópia em Dropbox `17 - SITE E APP (DASHBOARDS)/_novo_login/PortalSso.gs`.
- `www/sw.js` cache `extreme-wind-v10`.

### v1.24.0 — 21/12/2026
- **Reunião Diária: caixa de status do card (Em atividade / Stand-by / Stop Work) com regra nova e destravada**
  (`www/rdo-status-rdo.js`).
- Ordem da regra: (1) decisão do Líder de HUB no Status RDO do portal para o último RDO (Stop-work EW = Stop Work
  Extreme, Stop-work Cliente = Stop Work Cliente, stand-by = Em Stand-by); (2) sem decisão, o último dia com RDO:
  "Em atividade" só com atividade de **reparo** — DDS, mobilização, deslocamento, integração, organização, LOTO,
  subida, ancoragem/cordas, almoço, "outra atividade não listada" e paradas não contam; sem reparo = Em Stand-by
  (ou Stop Work Extreme se alguma parada tiver "EXTREME"); (3) RDO com mais de 3 dias = não mexe (fica o gravado).
- A caixa não fica mais travada: a troca manual grava na planilha como antes e vale neste computador até chegar
  um RDO mais novo da equipe. A dica (passar o mouse) diz de onde veio o status. Desmobilização continua manual.

### v1.23.0 — 21/12/2026
- **Reunião Diária: quadro Veículos / Frota pela planilha de Controle de Frota.** Parque, condutor e reparos em aberto
  passam a vir da planilha "Controle de Frota … ATUAL" (abas ACOMPANHAMENTO e ACOMPANHAMENTO DE AVARIAS), que é salva
  todo dia, e não mais só do "KPI consolidado da frota" (manual, semanal).
- Reparo em aberto = item **N/OK** no último checklist do carro, com a observação da planilha; a ação do KPI ("agendar a
  troca", "em acompanhamento") continua aparecendo quando é o mesmo reparo. Itens do KPI que não são coluna do checklist
  (ex.: luz de airbag) continuam; item que a planilha já marca OK sai.
- Carro que trocou de parque na planilha vai para o card certo (ex.: Ventos do Piauí 1 e 2 agora têm veículo).
- Telemetria (ocioso e velocidades) e quantidade de reparos resolvidos continuam vindo do KPI.
- Depende do bloco `frotaPlanilhaData` gravado pelo `gerar_dashboards.py` (Dropbox) no dashboard de Frota; sem o bloco,
  o quadro fica exatamente como antes.

### v1.22.0 — 18/12/2026
- Painel Geral: tela inicial nova (v1.17.0) **reaplicada**. Ela tinha sido apagada em 17/12 22:29 pelo commit d19841c (envio pelo site do GitHub com uma cópia do index.html de antes da v1.17.0).
- Mantido tudo do d19841c: menu e tela do Chico Ventânia (só para quem o servidor libera); o item do menu ganhou ícone de linha no padrão dos outros.
- Atenção para quem edita pelo site do GitHub: baixe o index.html atual antes de editar, senão as mudanças feitas no meio-tempo somem.

### v1.21.0 — 18/12/2026
- **Reunião Diária:** bolinha **vermelha** no RDO em Stop-work EW ou Stop-work Cliente (decisão do Líder de HUB no Status RDO, portal v1.26.0). Passando o mouse aparece qual dos dois.
- Lê as listas `stopEw` e `stopCliente` da leitura pública do portal; portal sem essas listas = como antes.

### v1.20.0 — 18/12/2026
- **Reunião Diária: bolinha laranja de stand-by do RDO.** Além de verde (validado) e amarelo (aguardando), o RDO que o
  Líder de HUB (ou a matrícula 166) colocou em stand-by no Status RDO do portal fica **laranja**. Lê a lista nova
  `standby` do `?acao=rdoValidacoes` (portal v1.25.0); portal sem a lista = como antes.

### v1.19.0 — 18/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): quadro "Veículos / Frota" sem observação manual**
- Sai o campo "+ observação" do quadro. O quadro mostra só o que vem do dashboard de Frota (condutor, telemetria e reparos), sem nada digitado à mão.
- As observações antigas não aparecem mais. O texto continua guardado na coluna `Veiculo` da RD_Parques (nada foi apagado da planilha).

### v1.18.0 — 18/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): quadro "Veículos / Frota" sem barra de rolagem**
- O quadro deixa de ter altura máxima (230px) com rolagem interna e cresce o quanto for preciso para mostrar todos os veículos, a telemetria e os reparos.
- Só esse quadro muda. Nada é gravado em planilha.

### v1.17.0 — 17/12/2026
**Painel Geral (`www/index.html`): tela inicial com novo visual**
- **Banner:** saudação (Bom dia/Boa tarde/Boa noite + primeiro nome de quem entrou) e a data, no lugar do logo repetido.
- **Atalhos principais:** Reunião Diária, Extreme Onboard e Portal Administrativo lado a lado, com ícone.
- **Mapa + Equipes lado a lado:** a faixa de título do Google My Maps fica escondida (o mapa sobe 68 px dentro da moldura). O cartão Equipes ganhou ids (`eqAtivos`, `eqParques`, `eqMob`, `eqDesmob`, `eqTram`), então o script EQUIPES-AO-VIVO passa a atualizar os números. Mobilização/Desmob./Tramitação mostram "—" (sem fonte de dados), não 0.
- **Todas as áreas (novo):** as telas do menu agrupadas por área, a um clique.
- **Ícones de linha (SVG)** no azul da marca no lugar dos emojis, na tela inicial e no menu lateral.
- **Diurno:** fundo azul-gelo claro com cartões brancos; a sombra do menu fechado não vaza mais na borda esquerda.
- **Celular:** some o selo "Atualizado" e o botão de tema mostra só o ícone.
- **Toque (app):** um item só abre se o dedo não arrastou, para rolar a tela inicial sem abrir telas sem querer.
- Telas internas (iframes), `showView` e o selo `#topBadge` usado pelo `gerar_dashboards.py` não mudaram. Nada é gravado em planilha.

### v1.16.0 — 17/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): bolinha de validação do RDO pelo Líder de HUB**
- Nos quadros do dia (Anteontem/Ontem) e no "Último RDO", ao lado do título: 🟢 RDO **validado** pelo Líder de HUB, 🟡 **aguardando validação**. Passar o mouse mostra o significado.
- Só nos RDOs enviados a partir do início da validação (data que vem do portal; hoje 18/12/2026). RDOs anteriores ficam sem bolinha.
- A validação é feita no Status RDO do Portal Administrativo (v1.22.0). A RD lê por GET `?acao=rdoValidacoes` do /exec do portal (só ID, data e parque), no máximo 1 vez por minuto. Portal sem resposta = sem bolinha (quadro como antes).
- Nada é gravado em planilha.

### v1.15.0 — 17/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): cores nas velocidades e reparos como aviso amarelo no quadro "Veículos / Frota"**
- **Vel. média:** até 40 km/h verde; acima de 40 amarelo; a partir de 50 vermelho.
- **Vel. máx:** até 100 km/h verde; acima de 100 amarelo; a partir de 130 vermelho.
- **Ocioso (total da semana):** até 59 min verde; de 1h00 a 1h29 amarelo; a partir de 1h30 vermelho (constante `OCIOSO_FAIXA_MIN` no HTML). O aviso "⚠ não confiável" continua igual.
- **Reparos em aberto:** ⚠️ em amarelo, com fundo e barra amarelos, sem datas (as datas escritas no próprio texto da ação, como "(18/12)", também saem). ✅ resolvidos continuam em verde.
- Mesmo reparo vindo da avaria e do Plano de Ação não se repete quando os dois citam a mesma peça (ex.: "Freio ruim…" e "manutenção no freio").
- Nada é gravado em planilha.

### v1.14.0 — 15/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): condutor e telemetria em lista no quadro "Veículos / Frota"**
- Abaixo de cada placa, um item por linha em vez de texto corrido: **👤 Condutor**, **Ocioso**, **Vel. média** e **Vel. máx**.
- Nova lista **🔧 Reparos** por veículo: ❌ para cada reparo em aberto (nome e ação, da lista de avarias do dashboard de Frota) e ✅ com a quantidade de reparos já resolvidos (o dashboard de Frota informa só o número, sem o nome). Veículo sem reparo registrado não mostra a lista.
- Uma lista só: as linhas separadas do Plano de Ação/checklist (Revisão, Pneus, Mecânico/Elétrico, Lataria, Troca do veículo) entram também na lista como ❌. Item do Plano de Ação que é o mesmo reparo de uma avaria (ex.: "Lataria: 1 reparo" = para-brisa trincado) não se repete; só leva a data para o item da avaria.
- "✔ Sem problemas" só aparece quando não há nada em aberto (vem depois da lista).
- Cores e aviso de "⚠ não confiável" continuam iguais. Nada é gravado em planilha.

### v1.13.0 — 15/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): aviso de ociosidade "não confiável" no quadro "Veículos / Frota"**
- Carro com mais de **24 horas de motor ocioso na semana** mostra "Ocioso: ⚠ não confiável" (em amarelo) no lugar do número, porque esse valor indica defeito do rastreador. Caso atual: UHS5E92 (Sandrelino, Oitis MCU EQ. 1), que registrou 114h23.
- Passando o mouse no aviso, aparece o valor registrado e o motivo.
- É automático: outro carro com o mesmo defeito ganha o aviso sozinho, e o aviso some quando o número voltar ao normal. Limite na constante `OCIOSO_LIMITE_H` do HTML.
- Condutor e velocidades não mudam. Só na Reunião Diária; o dashboard de Frota continua mostrando o número original.

### v1.12.3 — 15/12/2026
**Checklists de veículo: separação automática por semana religada**
- `ORGANIZAR_CHECKLISTS` volta a valer "1" na rodada que publica (agenda de hora em hora ou dry_run=false), agora com o token de escrita da v1.12.2. No dry run continua só mostrando o que faria.
- Antes de religar: 10 testes locais e o dry run 49539783417 (token de escrita com permissão, nada alterado); todos os workflows e o portal sem problema.

### v1.12.2 — 15/12/2026
**Checklists de veículo: mover usa o token de escrita que já existia**
- Na v1.12.1 o Dropbox recusou mover (o `DROPBOX_REFRESH_TOKEN` do workflow é só de leitura, `missing_scope`). Agora criar pasta e mover usam o **`DROPBOX_WRITE_REFRESH_TOKEN`**, o mesmo que o Histórico de cronogramas, o Restaurar VAGAS MESTRE e o Sync BDH já usam para gravar. Listar e baixar continuam com o token de leitura; nenhum segredo foi trocado e os outros workflows não mudam.
- Separação de volta em simulação (`ORGANIZAR_CHECKLISTS: "0"`) até conferir o log. Na simulação, uma checagem que não altera nada (pedir para criar a pasta `CHECKLIST`, que já existe) mostra se o token de escrita tem permissão.
- Sem o segredo de escrita, com o token inválido ou sem permissão: só aviso no log, nada movido, a rodada segue normal.

### v1.12.1 — 15/12/2026
**Checklists de veículo: separação por semana ligada**
- `ORGANIZAR_CHECKLISTS` passa a valer "1" na rodada que publica (agenda ou dry_run=false): os checklists soltos vão para `CHECKLIST/CHECKLIST W<n>` de verdade. No dry run continua só mostrando no log o que faria.
- Teste antes de ligar (dry run 49534606730): 13 checklists iriam para a W51; o de 10/12 (quinta) fica solto.

### v1.12.0 — 15/12/2026
**Checklists de veículo: separação automática por semana e busca do painel de Frota de volta**
- A ferramenta de campo grava todo checklist de veículo solto em `CHECKLIST+TELEMETRIA PDF`. Agora o workflow **Gerar dashboards** move cada um para `CHECKLIST/CHECKLIST W<n>` pela regra do Robson (sexta a terça = semana ISO da segunda). Checklists de quarta/quinta, sem data no nome, com mais de 21 dias ou de outro ano ficam soltos e aparecem no log com o motivo. Nunca sobrescreve nem apaga. **Nesta versão a separação roda só em simulação** (`ORGANIZAR_CHECKLISTS: "0"`: mostra no log o que faria); a v1.12.1 liga de verdade.
- A busca "Checklists de Veículos — Busca" (`www/dashboard-frota-manutencao.html`) estava parada na W49 desde 04/12: no GitHub o `gerar_checklists_busca.py` não achava a pasta e pulava. O `tools/stage_dropbox.py` agora grava a listagem dos checklists (só nome, pasta e tamanho, via API) ao lado do script (no Dropbox, versão anterior guardada em `_scripts/_backup`), e baixa o `checklists_links.json`, para os links continuarem os mesmos.
- Cópias repetidas do Dropbox ("(1)", "(Conflito de codificação Unicode)") de mesmo tamanho deixam de aparecer duplicadas na busca.
- Arquivos: `tools/stage_dropbox.py`, `.github/workflows/gerar-dashboards.yml` (variável `ORGANIZAR_CHECKLISTS`, por enquanto "0") e, no Dropbox, `_scripts/gerar_checklists_busca.py`.
- Virada de ano: as pastas não levam o ano (`CKL_ANO = 2026` no `stage_dropbox.py`). A partir de 01/01/2027 os checklists ficam soltos até alguém definir o nome das pastas de 2027.

### v1.11.2 — 15/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): carro não se repete mais em equipes do mesmo projeto no quadro "Veículos / Frota"**
- Veículo cadastrado na Frota sem número de equipe (ex.: TYD9F24 em "SÃO VITOR/BA") aparecia em todos os cards do projeto. Agora vai só para o card que ainda não tem carro próprio (TYD9F24 fica só em São Vitor EQ. 1, porque o EQ. 2 já tem o UWD1H88). Se todos os cards já tiverem carro, ele fica no de menor número.
- "VSM1" da Frota agora casa com o card VSM EQ. 1, e "CAJUINA 1/RN" e "CAJUINA 2/RN" casam com Cajuína Construção EQ. 1 e EQ. 2 (antes não apareciam em card nenhum).
- A regra nova vale só para o quadro de Frota; Envios, EHS e Evidências continuam como estavam.

### v1.11.1 — 14/12/2026
**Automação: o saldo do banco de horas da Reunião Diária se atualiza sozinho**
- O workflow **Sync BDH** (`.github/workflows/sync-bdh.yml`, a cada 30 min, 08h–20h, seg–sáb) ganhou o passo "Saldo do banco de horas (Solides)", logo depois da lista BDH. Ele roda `tools/gerar_banco_horas_reuniao.py` e só grava quando algum saldo muda (não gera commit a cada 30 min).
- Precisa do segredo **`SOLIDES_TOKEN`** no repositório (Settings → Secrets and variables → Actions). Sem ele o passo só avisa e segue; a lista BDH continua funcionando normalmente (`continue-on-error`).

### v1.11.0 — 14/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): saldo do banco de horas no quadro "Técnicos em Banco de Horas (Casa)"**
- Coluna nova **Banco de horas** entre "Dias" e "Certificações", só para quem já está no quadro (BDH da VAGAS MESTRE). Verde = horas a favor do técnico (ex.: +47h40), vermelho = horas devendo, "—" = sem cadastro no Sólides. Passando o mouse aparece a data/hora da atualização.
- Fonte: Sólides Ponto, API `/hoursBalance`, saldo total, por matrícula. O valor fica gravado na constante `BANCO_HORAS` do HTML (entre os marcadores `BANCO_HORAS:INICIO/FIM`), gerada por `_scripts/gerar_banco_horas_reuniao.py` só com as matrículas do BDH. A chave do Sólides nunca vai para a página.
- Atualização: as 3 tarefas de dashboard rodam o gerador depois de atualizar `BDH_VAGAS_MESTRE` (mesmo padrão do Bônus semanal; ver REGRAS_AUTOMACAO.md).

### v1.10.0 — 14/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): condutor e telemetria no quadro "Veículos / Frota"**
- Abaixo de cada placa: **👤 condutor** e a linha **Ocioso · Vel. média · Vel. máx**.
- Fonte: o mesmo `dashboard-frota-manutencao.html` que o quadro já lia, agora também o bloco `kpiCardsData` (o que alimenta os cards de veículo de lá): condutor do cadastro de condutores; ocioso = horas de motor ocioso na semana (Kratos); velocidades média e máxima em serviço, em km/h. O casamento com o card é por projeto, igual ao resto do quadro.
- Ocioso em vermelho quando o próprio dashboard de Frota marca acima do limite. Veículo sem telemetria mostra "—".
- Todo veículo do projeto aparece no quadro, mesmo sem pendência (antes só apareciam os que estavam na lista da semana ou no Plano de Ação).
- Se esse bloco faltar no dashboard de Frota, o quadro continua como antes, só sem a linha nova. Nada é gravado em planilha.

### v1.9.1 — 10/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): sai, por enquanto, o grupo "Frequência · Nov/26"**
- A pedido do usuário, a tabela da equipe volta a ser como era na v1.8.0 (sem as colunas de frequência e sem a linha da equipe abaixo da tabela). O código da v1.9.0 fica no histórico do Git (commit fb1d18d) para voltar quando for liberado.

### v1.9.0 — 10/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): grupo "Frequência · Nov/26" na tabela da equipe**
- Só nos projetos ativos (Parques Ativos). Fica entre as colunas do técnico e Bonificações, com 3 colunas por técnico: **Horário errado**, **Local errado** e **Dif. RDO > 20 min**. Abaixo da tabela, uma linha com o número da equipe e o geral da empresa.
- Os percentuais são FIXOS de novembro/2026 (constante `FREQ_MES` no HTML), calculados pelo bot Ponto x RDO (Sólides × RDO):
  - horário errado = entrada depois do início do RDO ou saída antes do fim;
  - local errado = marcação a mais de 10 km da subestação do parque ou na hospedagem (5–10 km conta como certo; sem localização e almoço automático 12:00/13:00 ficam fora);
  - dif. RDO > 20 min = entrada ou saída mais de 20 min antes ou depois do horário do RDO.
- Número do técnico = mês inteiro dele, em todos os parques; sem dado de novembro aparece "—". Tucano: local "—" até confirmar a subestação de referência.
- O mês atual entra depois, quando os ajustes do bot terminarem. Nada é gravado em planilha.

### v1.8.0 — 09/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): o botão "📄 Baixar PDF" voltou**
- É o mesmo PDF de 11/11/2026, que tinha saído na v1.1.0: as 5 abas (Parques Ativos, Mobilização, Aprovação de Documentações, Novas Demandas e Temas Diversos) como aparecem na tela, no tema atual, em A4 deitado, sem cortar parque no meio. O arquivo se chama `Reuniao-Diaria-AAAA-MM-DD.pdf`.
- Com uma reunião antiga aberta pelo "🕘 Reuniões Anteriores", o PDF sai dessa reunião, com a data dela.
- Posição do botão: abaixo de "Tela Cheia". "💾 Guardar Reunião" e "🕘 Reuniões Anteriores" descem uma posição. No celular, a mesma ordem, de baixo para cima. Dentro do app, ele aparece também na barra do topo.
- As bibliotecas (html2canvas e jsPDF) só carregam no primeiro clique. Nada é gravado em planilha.
- Pacote: `AUTORIZADO_2026-12-09_baixar-pdf-v1.8.0` (autorizado pelo Robson em 09/12/2026).

### v1.7.0 — 09/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): dia validado pelo EHS fica verde no quadro Segurança / EHS**
- Quando o EHS marca **Autorizado = Sim** no Status RD EHS do portal, o dia daquele parque fica verde ✔, mesmo com DDS "Não" ou item NÃO CONFORME (que antes deixavam amarelo ⚠). A linha "Último:" ganha "· validado EHS" e a dica do chip começa com "Validado pelo EHS (Status RD EHS)".
- Nova leitura `loadValidacoesEhs()` no /exec do portal (`?acao=ehsValidacoes`): só data, parque e SIM/NÃO dos últimos 21 dias, no máximo 1 leitura por minuto. Se o portal falhar, mantém a última leitura.
- Marcado NÃO ou sem marcação = como antes. Nada é gravado em planilha. O Bot EHS não entra nessa regra.
- Depende do `EhsValidacaoPublica.gs` instalado no Apps Script do portal. Até lá, o quadro funciona como antes.
- Pacote: `AUTORIZADO_2026-12-09_ehs-validado-verde` (autorizado pelo Robson em 09/12/2026).

### v1.6.1 — 07/12/2026
**Envios Logísticos (`www/dashboard-envios-logisticos.html`): sai o quadro "Solicitação de Materiais (portal)"**
- A pedido do administrador do portal, saem da página o quadro "Solicitação de Materiais (portal)" (tabela `#portalEnvios`) e o contador "No portal, sem lançamento na planilha" (`#acaoCountPortal`). O quadro foi criado na v1.5.0.
- O gerador (`_scripts/gerar_dashboards.py`, no Dropbox) passou a remover o quadro em toda rodada (`_sem_quadro_portal`), então ele não volta pelo `sync-envios` nem pelo `gerar-dashboards`.
- O portal continua sendo lido só para tirar do "Aguardando assinatura" o que já foi entregue ou validado lá.

### v1.6.0 — 04/12/2026
**Reunião Diária (`www/rdo-equipes.js`): certificações com validade, vindas da planilha da Segurança**
- A coluna **Certificação** dos 3 blocos mostra o nível (N1/N2/N3, tirado do texto gravado) e um selo por curso, achado pela matrícula do titular:
  - válido "BST 03/27";
  - vence em até 15 dias "ART VENCE 15/12", em amarelo;
  - vencido ou vence hoje "ART VENCIDO 01/10", em vermelho;
  - BST, ART ou ASO sem data na Segurança "ASO sem registro", tracejado.
- A faixa de alertas acima da tabela usa essas datas. Os alertas antigos tirados de datas digitadas somem só para GWO/BST/ART/ASO/LOTO/cordas; os de NR e outros documentos continuam.
- **Fonte:** planilha "CONTROLE DE VENC. TREINAMENTOS EXTREME rev.xlsx" (Segurança) → robô `cert_seguranca.py` → aba `EQ_CertSeguranca` → modo novo `certValidades` do servidor de login (`_scripts/equipes_fonte_unica/CertValidades.gs`). Nenhum dado de técnico fica no arquivo.
- Só exibição: clicar na célula abre o texto gravado, como antes. Enquanto o servidor não tiver o modo novo, a tela fica igual à v1.5.0.
- Faz parte da mudança "equipes num lugar só" (Reunião Diária = fonte única; Portal Administrativo v1.5.0).

### v1.5.0 — 04/12/2026
**Envios Logísticos (`www/dashboard-envios-logisticos.html`): situação da Solicitação de Materiais do portal**
- O gerador lê o resumo que o Portal Administrativo grava na aba **ENVIOS_PORTAL** (Apps Script `EnviosPortal.gs`, atualizado a cada 10 min) pelo endereço público `?acao=enviosPortal`, que traz só códigos, projeto, situação e datas, sem nomes.
- **"Aguardando Assinatura"**: sai do quadro a entrega cuja requisição tem, no portal, foto do comprovante validada ou card concluído como "Entregue". A requisição precisa ser do mesmo dia ou anterior à data do portal. Se a assinatura dessa requisição estiver pendente ou recusada na validação do portal, ela continua no quadro.
- **Seção nova "Solicitação de Materiais (portal)"**: mostra cada requisição de cards em Separação, Envio ou Em deslocamento, mais os concluídos e cancelados dos últimos 15 dias. Colunas: situação no portal, desde quando, foto, assinatura e a linha da planilha da Logística, ou "Não lançada".
- **Contador novo "No portal, sem lançamento na planilha"**.
- A planilha da Logística (Sheet1) continua manual: nada é escrito nela.
- Se o portal não responder, o dashboard de Envios **não é publicado** naquela rodada, como já acontece quando a pasta de assinaturas não pode ser lida.
- A regra fica no `gerar_dashboards.py` (`_scripts`, no Dropbox).

### v1.4.0 — 04/12/2026
**Envios Logísticos (`www/dashboard-envios-logisticos.html`): assinatura validada no portal conta como recebimento assinado**
- Uma entrega da planilha (Sheet1) com a coluna N amarela e vazia sai do quadro **"Aguardando Assinatura"** quando a assinatura da requisição já foi **validada pela Logística no Portal Administrativo**. Ela passa a contar como entregue também na lista de itens da Reunião Diária. A planilha não é alterada.
- Fonte: os nomes dos arquivos em `05 - BD/ASSINATURAS REQUISICOES` e na subpasta `VALIDADAS LOGISTICA`, no Dropbox.
- Casamento com a linha da planilha:
  - a coluna A tem o número da requisição (aceita `PAINEL REQ-…`);
  - a assinatura é do mesmo dia da requisição (coluna B) ou de depois;
  - se a requisição aparece em mais de uma linha, o primeiro nome de quem assinou precisa estar na descrição (coluna C).
- `tools/sync_envios.py` e `tools/stage_dropbox.py` leem essa lista pela API do Dropbox. Se não conseguirem ler, o dashboard de Envios **não é publicado** naquela rodada, para não devolver ao quadro entregas já validadas. Os outros dashboards seguem normalmente.
- A regra fica no `gerar_dashboards.py` (`_scripts`, no Dropbox). A versão anterior foi guardada em `gerar_dashboards.py.bak_2026-12-04_validadas-portal`.

### v1.3.0 — 02/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): regras de salvamento do histórico**
- **Cópia automática da tela:** de segunda a sexta, às 12h, 13h e 14h. Cada cópia substitui a anterior, por garantia. Com várias telas abertas, só a primeira de cada horário guarda.
- **Salvamento manual:** só 1 vez por reunião. Se ficou completo, o dia fica bloqueado: o botão vira "🔒 Reunião guardada" e nada mais substitui.
- **Regra geral:** qualquer cópia completa (manual ou automática) substitui uma incompleta, e uma incompleta nunca substitui uma completa.
- Apps Script do histórico na v3: colunas Bloqueada e Faixa na aba Reunioes. Para liberar um dia bloqueado, apague o "SIM" da coluna Bloqueada.

### v1.2.0 — 02/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): ajustes finos da busca do histórico**
- Fonte maior em toda a janela "🕘 Reuniões Anteriores": filtros, calendário, resultados e tabelas.
- RDO com todas as informações do quadro da reunião, calculadas pela mesma regra da tela (sem almoço):
  - **No período:** % Stand by, % Produtivo, % Setup, % Garantia e horas lançadas.
  - **Por turbina/pá:** % Planejado, Avanço, avanço informado no RDO e % Stand by, Produtivo e Setup.
  - **Ficha de cada RDO:**
    - WTG, pá e tipo de reparo;
    - data de início, data prevista de fim e dias realizados;
    - % Planejado e Avanço;
    - Stand by, Produtivo, Setup e Garantia, em % e em horas;
    - motivo do stand-by, atividades produtivas e próxima atividade;
    - local, técnicos, dano, Parada WTG e fibra;
    - link do PDF e as atividades do dia, cada uma com o tipo.
- Correção: o horário do RDO na busca aparecia no fuso errado (10:06 em vez de 07:00).

### v1.1.0 — 02/12/2026
**Reunião Diária (`www/dashboard-reuniao-diaria.html`): histórico v2**
- Nova **busca específica** em "🕘 Reuniões Anteriores": o quê (RDO, Status, Observações, RH, Frota, Compras, Envios, Data Integração, Evidências, EHS, Horas, Gantt, Equipe, Aprovados, Notas ou tudo), projeto, equipe (nome do parque + EQ.), período e palavra opcional.
- O resultado mostra **só um resumo do que foi pedido**:
  - **RDO:** números do período, tabela por turbina/pá e 1 linha por RDO com o link do PDF e as atividades.
  - **Demais quadros:** só as mudanças, com dias iguais agrupados.
- A reunião inteira só abre pelo botão "📅 Ver reunião do dia" ou pelo calendário.
- "💾 Guardar Reunião" passa a guardar também o texto de cada quadro, na aba Quadros do histórico. O Apps Script do histórico está na v2, com as abas Quadros e RDOs (cópia diária dos RDOs).
- **Removido:** o botão e a função "📄 Baixar PDF".

### v1.0.0 — até 02/12/2026
- Estado do app/site até o commit `8d4f637`, inclusive o histórico v1 da Reunião Diária: "💾 Guardar Reunião" (manual e automático às 12h) e "🕘 Reuniões Anteriores" com reabertura somente leitura.
