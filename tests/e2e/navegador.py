#!/usr/bin/env python3
"""
O caminho principal pela tela, num navegador de verdade (Playwright + Chromium):
cadastro → espera aprovação → o admin aprova (painel, filtro, busca) → cria a aventura → o tabuleiro desenha →
suspensa com a mesa aberta cai para "Entrar" → reativada entra de novo → apaga a mesa digitando.

    pip install playwright && playwright install chromium
    RPG_URL=http://localhost:8091 python3 tests/e2e/navegador.py

Mesmo servidor do api.py (AdminEmail=admin@teste.local). Erros de JavaScript na página fazem o teste falhar.
"""
import os, random, re, sys
from playwright.sync_api import sync_playwright, expect

B = os.environ.get("RPG_URL", "http://localhost:8091").rstrip("/")
ADMIN = (os.environ.get("RPG_ADMIN_EMAIL", "admin@teste.local"), os.environ.get("RPG_ADMIN_SENHA", "senha-do-admin"))
U = random.randint(10000, 99999)
EMAIL, SENHA = f"tela{U}@t.co", "senha-da-tela"
erros = []


def passo(t): print(f"  ✔ {t}")


def entrar(pg, email, senha, criar=False, nome=""):
    pg.goto(B + "/")
    if criar:
        pg.get_by_role("tab", name="Criar conta").click()
        pg.get_by_label("Seu nome").fill(nome)
    pg.get_by_label("E-mail").fill(email)
    pg.locator("input[autocomplete='current-password'], input[autocomplete='new-password']").first.fill(senha)
    pg.get_by_role("button", name="Criar conta" if criar else "Entrar", exact=True).last.click()


with sync_playwright() as p:
    nav = p.chromium.launch()
    try:
        jogador = nav.new_context(viewport={"width": 1400, "height": 900}).new_page()
        jogador.on("pageerror", lambda e: erros.append(str(e)))

        entrar(jogador, EMAIL, SENHA, criar=True, nome="Tela")
        expect(jogador.get_by_text("Conta esperando aprovação")).to_be_visible()
        passo("conta nova vê o aviso de espera")

        admin = nav.new_context(viewport={"width": 1400, "height": 900}).new_page()
        admin.on("pageerror", lambda e: erros.append(str(e)))
        admin.on("dialog", lambda d: d.accept())  # os "tem certeza?" do administrador
        entrar(admin, *ADMIN)
        expect(admin.get_by_text(re.compile(r"esperam? aprovação"))).to_be_visible()
        admin.get_by_role("link", name="Ver na administração").click()
        expect(admin.get_by_text("Jogando agora")).to_be_visible()
        admin.get_by_role("button", name=re.compile("^Esperando")).click()
        admin.get_by_label("Buscar conta").fill(EMAIL)
        linha = admin.locator("tr", has_text=EMAIL)
        linha.get_by_role("button", name="Aprovar").click()
        expect(linha).to_have_count(0)  # no filtro "Esperando", quem foi aprovado sai da fila
        admin.get_by_role("button", name=re.compile("^Todas")).click()
        expect(linha.get_by_role("button", name="Tirar aprovação")).to_be_visible()
        passo("admin aprova pela tela")

        jogador.reload()
        expect(jogador.get_by_text("Conta esperando aprovação")).to_have_count(0)
        jogador.get_by_role("button", name="Mestrar a aventura de apresentação").click()
        jogador.wait_for_url(re.compile(r"/mesa/"))
        jogador.get_by_role("tab", name="Tabuleiro").click()
        expect(jogador.locator("canvas").first).to_be_visible(timeout=20000)
        passo("cria a aventura e o tabuleiro desenha")

        # ajuda de equilíbrio do construtor: régua, veredito e uma sugestão aplicada
        jogador.keyboard.press("Escape")
        jogador.get_by_role("radio", name="🛠 Preparar").first.click()
        jogador.get_by_role("tab", name="Skills").first.click()
        jogador.locator(".skill-na-lista", has_text="Toque Vampírico").get_by_role("button", name="Editar").click()
        ajuda = jogador.locator(".ajuda-equilibrio")
        expect(ajuda.locator(".equilibrio-veredito strong")).to_have_text("Fraca")
        ajuda.get_by_role("button", name="Aplicar").first.click()
        expect(ajuda.locator(".equilibrio-veredito strong")).to_have_text("Na medida")
        jogador.get_by_role("button", name="Cancelar").click()
        passo("ajuda de equilíbrio mostra o veredito e aplica uma sugestão")

        # convidado pelo link: entra só com o nome e a janela para escolher ou criar o herói abre sozinha
        mid = jogador.url.split("/mesa/")[1].split("?")[0].split("/")[0]
        cod = jogador.request.get(f"{B}/api/mesas/{mid}").json()["codigoConvite"]
        convidado = nav.new_context(viewport={"width": 1400, "height": 900}).new_page()
        convidado.on("pageerror", lambda e: erros.append(str(e)))
        convidado.goto(f"{B}/convite/{mid}/{cod}")
        convidado.get_by_label("Seu nome").fill("Convidada")
        convidado.get_by_role("button", name="Sentar à mesa").click()
        expect(convidado.get_by_role("heading", name="Seu lugar à mesa")).to_be_visible(timeout=20000)
        convidado.context.close()
        passo("convidado entra pelo link e a janela de escolher o herói abre sozinha")

        linha.get_by_role("button", name="Suspender").click()
        expect(linha.get_by_role("button", name="Reativar")).to_be_visible()
        expect(jogador.get_by_role("tab", name="Criar conta")).to_be_visible(timeout=20000)
        passo("suspensa com a mesa aberta, a pessoa cai para a tela de entrar")
        linha.get_by_role("button", name="Reativar").click()
        expect(linha.get_by_role("button", name="Suspender")).to_be_visible()
        entrar(jogador, EMAIL, SENHA)
        expect(jogador.get_by_text("O Sino de Pedravelha").first).to_be_visible()
        passo("reativada, entra de novo")

        jogador.goto(B + "/")
        jogador.locator("li", has_text="O Sino de Pedravelha").get_by_role("button", name="apagar").click()
        botao = jogador.get_by_role("button", name="Apagar a mesa")
        expect(botao).to_be_disabled()
        jogador.locator(".janela input, [role=dialog] input").first.fill("confirmar")
        expect(botao).to_be_enabled()
        botao.click()
        expect(jogador.locator("li", has_text="O Sino de Pedravelha")).to_have_count(0)
        passo("apaga a mesa só depois de digitar \"confirmar\"")

        # limpeza: apaga a conta de teste pela API, com o cookie da tela
        jogador.request.post(B + "/api/conta/apagar", data={"senha": SENHA})
    except Exception as e:
        print(f"  ✘ {type(e).__name__}: " + " | ".join(str(e).splitlines()[:6]))
        erros.append("falhou")
        # RPG_FOTOS=pasta: guarda uma foto de cada página aberta para ver onde parou
        if os.environ.get("RPG_FOTOS"):
            for i, pg in enumerate(pg for ctx in nav.contexts for pg in ctx.pages):
                pg.screenshot(path=os.path.join(os.environ["RPG_FOTOS"], f"falha-{i}.png"))
    finally:
        nav.close()

for e in erros:
    if e != "falhou": print(f"  ✘ erro na página: {e}")
print("navegador:", "ok" if not erros else "FALHOU")
sys.exit(1 if erros else 0)
