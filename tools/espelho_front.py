# -*- coding: utf-8 -*-
"""
espelho_front.py -- espelha arquivos de front (JS) do Dropbox para www/ (roda no GitHub Actions, sem PC).

Hoje cobre: rdo-equipes.js (Reuniao Diaria > Equipes).
Fonte: 17 - SITE E APP (DASHBOARDS)/Gerenciamento de Equipes/Novo_Projeto_e_Busca/rdo-equipes.js

Regras:
- So publica se a sanidade passar: tamanho minimo, nao encolher mais que 30% em relacao ao publicado,
  marcador esperado presente e sintaxe valida (node --check). Se falhar, sai com erro e NAO grava nada.
- Em copia em conflito do Dropbox, vale a de horario mais recente (mesma regra do stage_dropbox).
- So grava se o conteudo mudou.
- Nunca imprime credenciais.

Variaveis: DROPBOX_APP_KEY, DROPBOX_APP_SECRET, DROPBOX_REFRESH_TOKEN, DRY_RUN (true = so mostra).
"""
import os
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_dropbox import baixar_um, escolher_remoto, token  # noqa: E402

NS = "2024164339"
SITE = "17 - SITE E APP (DASHBOARDS)"
PASTA = SITE + "/Gerenciamento de Equipes/Novo_Projeto_e_Busca"

# (caminho no Dropbox, nome em www/, tamanho minimo em bytes, marcador que precisa existir)
ARQUIVOS = [
    (PASTA + "/rdo-equipes.js", "rdo-equipes.js", 20000, "rdoeq"),
]


def log(msg):
    print(msg, flush=True)


# 07/12/2026 (Robson): ajustes aplicados POR CIMA da copia do Dropbox, enquanto o arquivo la nao os tiver.
# Cada item e (trecho antigo, trecho novo); so troca se o antigo existir exatamente uma vez. Se o Dropbox ja vier
# com o ajuste (trecho antigo ausente), nada acontece. Quando o Dropbox for atualizado, este bloco pode sair.
AJUSTES = {
    "rdo-equipes.js": [
        ("/\\b(GWO|BST|ART|ASO|LOTO|CORDAS)\\b/i.test(a.textContent)",
         "/\\b(GWO|BST|ART|ASO|LOTO|CORDAS|IRATA)\\b/i.test(a.textContent)"),
        ("var CURSOS = [['bst', 'BST'], ['art', 'ART'], ['cordas', 'CORDAS'], ['aso', 'ASO'], ['loto', 'LOTO']];\n  var OBRIG = { bst: 1, art: 1, aso: 1 };",
         "/* 07/12/2026 (Robson): so treinamentos GLOBAIS (nivel IRATA N1/N2/N3 + GWO). A planilha da Seguranca hoje so tem BST e ART dos GWO; BRT/BTT/BTTE entram aqui quando a coluna existir. CORDAS/ASO/LOTO saem da tela. */\n  var CURSOS = [['bst', 'BST'], ['art', 'ART']];\n  var OBRIG = { bst: 1, art: 1 };"),
        ("try { r = await window.apiPost({ action: 'finalizePark', parkId: id }); }",
         "try { r = await ((typeof EWAuth === 'object' && EWAuth && EWAuth.post) ? EWAuth.post({ action: 'finalizePark', parkId: id }) : window.apiPost({ action: 'finalizePark', parkId: id })); }"),
        # 09/12/2026 (Robson): filtro por nivel IRATA na aba Vagas (N1, N2, N1+N2, N3, sem nivel). O espelho do Dropbox apagou o filtro as 11:10; este ajuste o recoloca.
        ("<label class=\"rdoeq-field\">Status<select class=\"rdoeq-sel\" id=\"rdoeqVFil\"></select></label><label class=\"rdoeq-field\">Buscar técnico",
         "<label class=\"rdoeq-field\">Status<select class=\"rdoeq-sel\" id=\"rdoeqVFil\"></select></label><label class=\"rdoeq-field\">Nível IRATA<select class=\"rdoeq-sel\" id=\"rdoeqVNiv\"><option value=\"\">Todos</option><option>N1</option><option>N2</option><option value=\"__n12\">N1 + N2</option><option>N3</option><option value=\"__sem\">Sem nível</option></select></label><label class=\"rdoeq-field\">Buscar técnico"),
        ("vPage.querySelector('#rdoeqVFil').addEventListener('change', vagasTabela);",
         "vPage.querySelector('#rdoeqVFil').addEventListener('change', vagasTabela); vPage.querySelector('#rdoeqVNiv').addEventListener('change', vagasTabela);"),
        ("else if (fil && t.status !== fil) return false;\n      if (!tk.length) return true;",
         "else if (fil && t.status !== fil) return false;\n      var nv = vPage.querySelector('#rdoeqVNiv').value, nn = String(t.nivel || '').toUpperCase(); if (nv === '__sem') { if (nn) return false; } else if (nv === '__n12') { if (nn !== 'N1' && nn !== 'N2') return false; } else if (nv && nn !== nv) return false;\n      if (!tk.length) return true;"),
        # 29/12/2026 (v1.28.0): desde 11/12 o rdo-perfil.js poe a caixa "Perfil" ANTES da caixa de status na linha do Vagas.
        # O vagasSalvar pegava "o primeiro select da linha" e mandava o PERFIL (ex.: AJUDANTE) como status -> o servidor recusava toda troca manual.
        ("var s = row.querySelector('select').value, m = row.querySelector('input').value,",
         "var s = row.querySelector('select[data-k=\"s\"]').value, m = row.querySelector('input[data-k=\"m\"]').value,"),
        ("row.querySelector('select').value = t.status; row.querySelector('input').value = t.motivo;",
         "row.querySelector('select[data-k=\"s\"]').value = t.status; row.querySelector('input[data-k=\"m\"]').value = t.motivo;"),
        # 29/12/2026 (v1.29.1): se a lista de tecnicos falhava, o freio do EWAuth respondia na hora e certsAuto se chamava sem parar -> a aba congelava.
        ("if (tecPedido) tecPedido.then(certsAuto); return; }",
         "if (tecPedido) tecPedido.then(function () { if (TEC) certsAuto(); }); return; }"),
    ],
}


def aplicar_ajustes(nome, dados):
    texto = dados.decode("utf-8")
    for velho, novo in AJUSTES.get(nome, []):
        if texto.count(velho) == 1:
            texto = texto.replace(velho, novo)
            log("[ajuste] %s: aplicado (%s...)" % (nome, velho[:40].strip()))
    return texto.encode("utf-8")


def sintaxe_ok(dados):
    with tempfile.NamedTemporaryFile(suffix=".js", delete=False) as f:
        f.write(dados)
        caminho = f.name
    try:
        r = subprocess.run(["node", "--check", caminho], capture_output=True, text=True, timeout=60)
        if r.returncode != 0:
            log("[ERRO] node --check: " + (r.stderr or "").strip().splitlines()[-1][:200])
        return r.returncode == 0
    finally:
        os.unlink(caminho)


def main():
    dry = os.environ.get("DRY_RUN", "false").strip().lower() == "true"
    tok = token()
    mudou = []
    falhou = 0
    for remoto, nome, minimo, marcador in ARQUIVOS:
        usar, copias = escolher_remoto(tok, NS, remoto)
        if copias:
            log("[conflito] %s: %d copia(s) em conflito; usando %s" % (
                nome, copias, "a copia em conflito mais recente" if usar != remoto else "o original (mais recente)"))
        dados = baixar_um(tok, NS, usar)
        dados = aplicar_ajustes(nome, dados)
        alvo = os.path.join("www", nome)
        atual = open(alvo, "rb").read() if os.path.isfile(alvo) else None
        erros = []
        if len(dados) < minimo:
            erros.append("%s: so %d bytes (minimo %d)" % (nome, len(dados), minimo))
        if atual is not None and len(dados) < 0.7 * len(atual):
            erros.append("%s: encolheu de %d para %d bytes (mais de 30%%)" % (nome, len(atual), len(dados)))
        if marcador.encode() not in dados:
            erros.append("%s: marcador '%s' ausente" % (nome, marcador))
        if not erros and not sintaxe_ok(dados):
            erros.append("%s: sintaxe invalida" % nome)
        if erros:
            for e in erros:
                log("[ERRO] " + e)
            falhou += 1
            continue
        if atual == dados:
            log("Sem mudanca: %s (%d bytes)." % (nome, len(dados)))
            continue
        log("MUDOU www/%s (%s)" % (nome, "novo" if atual is None else "%d -> %d bytes" % (len(atual), len(dados))))
        if dry:
            log("DRY RUN: nao gravei.")
            continue
        with open(alvo, "wb") as f:
            f.write(dados)
        mudou.append(nome)

    with open("changed_front.txt", "w", encoding="utf-8") as f:
        f.write("\n".join(mudou) + ("\n" if mudou else ""))
    saida = os.environ.get("GITHUB_OUTPUT")
    if saida:
        with open(saida, "a", encoding="utf-8") as f:
            f.write("changed=%s\n" % ("true" if mudou else "false"))
    if falhou:
        log("Nada foi publicado para os arquivos com erro.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
