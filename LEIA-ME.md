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
