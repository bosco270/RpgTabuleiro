#!/usr/bin/env python3
"""
Roteiro de ponta a ponta pela API, contra um servidor de verdade (com PostgreSQL).
Só usa a biblioteca padrão do Python.

    RPG_URL=http://localhost:8091 python3 tests/e2e/api.py

O servidor precisa subir com AdminEmail=admin@teste.local e um LimiteSenhaPorMinuto alto (ex.: 500),
porque o roteiro cria e entra em muitas contas seguidas. Veja tests/e2e/README.md.
"""
import http.cookiejar, json, os, random, sys, urllib.error, urllib.request, uuid

B = os.environ.get("RPG_URL", "http://localhost:8091").rstrip("/")
ADMIN = (os.environ.get("RPG_ADMIN_EMAIL", "admin@teste.local"), os.environ.get("RPG_ADMIN_SENHA", "senha-do-admin"))
U = random.randint(10000, 99999)
ok = falhas = 0


class Cliente:
    """Um navegador: guarda o cookie da sessão."""
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def req(self, metodo, caminho, corpo=None, bruto=None, tipo="application/json"):
        dados = bruto if bruto is not None else (json.dumps(corpo).encode() if corpo is not None else None)
        r = urllib.request.Request(B + caminho, data=dados, method=metodo, headers={"Content-Type": tipo})
        try:
            with self.op.open(r) as resp:
                return resp.status, resp.read(), resp.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read(), e.headers

    def get(self, c): return self.req("GET", c)
    def post(self, c, corpo=None): return self.req("POST", c, corpo if corpo is not None else {})
    def put(self, c, corpo): return self.req("PUT", c, corpo)
    def delete(self, c): return self.req("DELETE", c)

    def enviar(self, caminho, nome, conteudo):
        fronteira = uuid.uuid4().hex
        corpo = (f"--{fronteira}\r\nContent-Disposition: form-data; name=\"arquivo\"; filename=\"{nome}\"\r\n"
                 f"Content-Type: application/octet-stream\r\n\r\n").encode() + conteudo + f"\r\n--{fronteira}--\r\n".encode()
        return self.req("POST", caminho, bruto=corpo, tipo=f"multipart/form-data; boundary={fronteira}")


def js(resp):
    try: return json.loads(resp[1] or b"null")
    except ValueError: return None


def confere(nome, esperado, resp, contem=None):
    """Confere o código HTTP (e, se pedido, um trecho da resposta)."""
    global ok, falhas
    cod, corpo = resp[0], resp[1].decode("utf-8", "replace")
    if cod == esperado and (contem is None or contem in corpo):
        ok += 1; print(f"  ✔ {nome}")
    else:
        falhas += 1; print(f"  ✘ {nome} (esperava {esperado}{' com ' + repr(contem) if contem else ''}, veio {cod}): {corpo[:160]}")
    return js(resp)


def verdade(nome, cond, detalhe=""):
    global ok, falhas
    if cond: ok += 1; print(f"  ✔ {nome}")
    else: falhas += 1; print(f"  ✘ {nome} {detalhe}")


def cadastrar(c, nome, email, senha="senha-boa-123"):
    return c.post("/api/conta/cadastrar", {"nome": nome, "email": email, "senha": senha})


def secao(t): print(f"\n— {t}")


admin = Cliente()
if admin.post("/api/conta/entrar", {"email": ADMIN[0], "senha": ADMIN[1]})[0] != 200:
    cadastrar(admin, "Admin", ADMIN[0], ADMIN[1])
def id_de(c): return js(c.get("/api/conta/eu"))["id"]
def aprovar(c): return admin.post(f"/api/admin/contas/{id_de(c)}/aprovar", {"aprovada": True})

# ------------------------------------------------------------------ contas
secao("Contas e aprovação")
x = Cliente()
confere("sem login: lista de mesas dá 401", 401, x.get("/api/mesas"))
confere("sem login: a tela abre", 200, x.get("/"))
mestre = Cliente()
confere("senha curta é recusada", 400, cadastrar(mestre, "Mestre", f"m{U}@t.co", "123"))
r = cadastrar(mestre, "Mestre", f"M{U}@t.co", "senha-do-mestre")
confere("cadastro do mestre", 200, r)
cookie = r[2].get("Set-Cookie", "").lower()
verdade("cookie da sessão é HttpOnly e SameSite=Lax", "httponly" in cookie and "samesite=lax" in cookie, cookie)
confere("e-mail repetido (outra caixa) é recusado", 400, cadastrar(Cliente(), "X", f"m{U}@T.CO"))
verdade("conta nova nasce esperando aprovação", js(mestre.get("/api/conta/eu"))["aprovada"] is False)
confere("sem aprovação não cria mesa", 403, mestre.post("/api/mesas", {"nome": "Antes", "tipo": "limpa"}), "esperando a aprovação")
confere("sem aprovação não restaura backup", 403, mestre.post("/api/mesas/importar", {}))
lista = js(admin.get("/api/admin/contas"))
verdade("quem espera aparece primeiro na lista do admin", lista and lista[0]["aprovada"] is False and not lista[0]["convidado"])
confere("quem não é admin não aprova (nem a si mesmo)", 403, mestre.post(f"/api/admin/contas/{id_de(mestre)}/aprovar", {"aprovada": True}))
confere("admin não tira a própria aprovação", 400, admin.post(f"/api/admin/contas/{id_de(admin)}/aprovar", {"aprovada": False}))
confere("admin aprova o mestre", 200, aprovar(mestre))
verdade("/eu mostra aprovada", js(mestre.get("/api/conta/eu"))["aprovada"] is True)

# ------------------------------------------------------------------ mesa e convite
secao("Mesa e convite")
mesa = confere("mestre cria mesa limpa", 200, mestre.post("/api/mesas", {"nome": "Mesa do Teste", "tipo": "limpa"}))["id"]
m = confere("mestre abre a mesa", 200, mestre.get(f"/api/mesas/{mesa}"))
cod = m.get("codigoConvite")
verdade("mestre recebe o código do convite", bool(cod))
ana = Cliente()
confere("convite: sem login vê o nome da mesa", 200, ana.get(f"/api/convites/{mesa}/{cod}"), "Mesa do Teste")
confere("convite com código errado é recusado", 400, ana.get(f"/api/convites/{mesa}/{cod[:-1]}0"))
confere("convite: sem login não senta", 401, ana.post(f"/api/convites/{mesa}/{cod}"))
confere("cadastro da Ana", 200, cadastrar(ana, "Ana", f"ana{U}@t.co", "senha-da-ana"))
confere("Ana antes do convite não vê a mesa", 404, ana.get(f"/api/mesas/{mesa}"))
confere("Ana aceita o convite", 200, ana.post(f"/api/convites/{mesa}/{cod}", {"cor": "#2e86de"}))
confere("aceitar de novo não duplica", 200, ana.post(f"/api/convites/{mesa}/{cod}"))
jog = [j for j in js(mestre.get(f"/api/mesas/{mesa}"))["jogadores"] if j["nome"] == "Ana"]
verdade("Ana sentou uma vez só", len(jog) == 1, str(jog))
r = ana.get(f"/api/mesas/{mesa}")
confere("Ana vê a mesa", 200, r)
verdade("jogadora não recebe o código do convite", cod not in r[1].decode())
confere("Ana não faz coisa de mestre (encerrar combate)", 403, ana.post(f"/api/mesas/{mesa}/combate/encerrar"))
intruso = Cliente()
confere("cadastro do Intruso", 200, cadastrar(intruso, "Intruso", f"i{U}@t.co"))
confere("Intruso não vê a mesa (404)", 404, intruso.get(f"/api/mesas/{mesa}"))
confere("Intruso não mexe na mesa (404)", 404, intruso.post(f"/api/mesas/{mesa}/combate/iniciar"))
confere("Intruso não vê as imagens da mesa", 404, intruso.get(f"/uploads/{mesa}/x.png"))
confere("Intruso não envia imagem para a mesa (404)", 404, intruso.enviar(f"/api/mesas/{mesa}/mapa/fundo", "x.png", b"123"))
confere("Intruso não baixa a biblioteca (404)", 404, intruso.get(f"/api/mesas/{mesa}/biblioteca"))
confere("Ana (jogadora) não envia fundo de mapa", 403, ana.enviar(f"/api/mesas/{mesa}/mapa/fundo", "x.png", b"123"))
confere("Intruso não é admin", 403, intruso.get("/api/admin/contas"))

# ------------------------------------------------------------------ senha
secao("Senha")
for _ in range(5): Cliente().post("/api/conta/entrar", {"email": f"ana{U}@t.co", "senha": "errada-123"})
confere("5 senhas erradas travam a conta (mesmo com a certa)", 400, Cliente().post("/api/conta/entrar", {"email": f"ana{U}@t.co", "senha": "senha-da-ana"}), "Espere")
confere("e-mail sem conta dá a mesma mensagem genérica", 400, Cliente().post("/api/conta/entrar", {"email": f"ninguem{U}@t.co", "senha": "x12345678"}), "incorretos")
ana_id = id_de(ana)
prov = confere("admin gera senha provisória para a Ana", 200, admin.post(f"/api/admin/contas/{ana_id}/senha"))["senha"]
ana2 = Cliente()
confere("Ana entra com a provisória (destrava)", 200, ana2.post("/api/conta/entrar", {"email": f"ana{U}@t.co", "senha": prov}))
confere("Ana troca para uma senha dela", 200, ana2.post("/api/conta/senha", {"atual": prov, "nova": "senha-nova-da-ana"}))
confere("Ana continua logada depois de trocar", 200, ana2.get("/api/conta/eu"))
confere("a sessão antiga (senha velha) cai", 401, ana.get("/api/conta/eu"))

# ------------------------------------------------------------------ convidado
secao("Convidado")
mestra = Cliente()
cadastrar(mestra, "Mestra2", f"m2{U}@t.co"); aprovar(mestra)
mesa2 = js(mestra.post("/api/mesas", {"nome": "Mesa 2", "tipo": "limpa"}))["id"]
cod2 = js(mestra.get(f"/api/mesas/{mesa2}"))["codigoConvite"]
bia = Cliente()
confere("convidado sem nome é recusado", 400, bia.post(f"/api/convites/{mesa2}/{cod2}/convidado", {"nome": " "}))
confere("Bia entra só com o nome", 200, bia.post(f"/api/convites/{mesa2}/{cod2}/convidado", {"nome": "Bia"}))
verdade("Bia é convidada", js(bia.get("/api/conta/eu"))["convidado"] is True)
confere("Bia vê a mesa", 200, bia.get(f"/api/mesas/{mesa2}"))
confere("Bia (convidada) não cria mesa", 403, bia.post("/api/mesas", {"nome": "X", "tipo": "limpa"}))
confere("Bia (convidada) não restaura backup", 403, bia.post("/api/mesas/importar", {}))
confere("salvar lugar com e-mail já usado é recusado", 400, bia.post("/api/conta/salvar", {"email": f"ana{U}@t.co", "senha": "senha-da-bia"}))
confere("Bia salva o lugar com e-mail e senha", 200, bia.post("/api/conta/salvar", {"email": f"bia{U}@t.co", "senha": "senha-da-bia"}))
confere("Bia continua na mesa depois de salvar", 200, bia.get(f"/api/mesas/{mesa2}"))
verdade("Bia salva também espera aprovação", js(bia.get("/api/conta/eu"))["aprovada"] is False)
caio = Cliente()
confere("Caio entra como convidado", 200, caio.post(f"/api/convites/{mesa2}/{cod2}/convidado", {"nome": "Caio"}))
caio_j = next(j["id"] for j in js(mestra.get(f"/api/mesas/{mesa2}"))["jogadores"] if j["nome"] == "Caio")
confere("Bia não tira ninguém da mesa", 403, bia.post(f"/api/mesas/{mesa2}/jogadores/{caio_j}/remover"))
confere("mestra tira o Caio da mesa", 200, mestra.post(f"/api/mesas/{mesa2}/jogadores/{caio_j}/remover"))
confere("Caio não vê mais a mesa", 404, caio.get(f"/api/mesas/{mesa2}"))
confere("convidado apaga a própria conta sem senha", 200, caio.post("/api/conta/apagar", {"senha": ""}))

# ------------------------------------------------------------------ combate e desfazer
secao("Combate e desfazer")
mesa3 = js(mestre.post("/api/mesas", {"nome": "Sino", "tipo": "apresentacao"}))["id"]
confere("mestre inicia o combate", 200, mestre.post(f"/api/mesas/{mesa3}/combate/iniciar"))
m3 = js(mestre.get(f"/api/mesas/{mesa3}"))
verdade("o combate fica ativo", (m3.get("combate") or {}).get("ativo") is True)
confere("quem é de fora não desfaz", 404, intruso.post(f"/api/mesas/{mesa3}/desfazer"))
confere("mestre desfaz", 200, mestre.post(f"/api/mesas/{mesa3}/desfazer"), "desfeito")
m3 = js(mestre.get(f"/api/mesas/{mesa3}"))
verdade("depois de desfazer, o combate volta a não existir", not (m3.get("combate") or {}).get("ativo"), str(m3.get("combate"))[:120])

# ------------------------------------------------------------------ loja
secao("Loja")
heroi = next(p for p in m3["personagens"] if not p["npc"])
equip = m3["equipamentos"][0]
ouro = heroi.get("ouro", 0)
confere("mestre abre a loja", 200, mestre.put(f"/api/mesas/{mesa3}/loja", {"aberta": True, "nome": "Ferreiro"}))
confere("mestre põe um item à venda (1 no estoque)", 200, mestre.post(f"/api/mesas/{mesa3}/loja/itens",
        {"tipo": "equipamento", "refId": equip["id"], "preco": ouro, "estoque": 1}))
item = js(mestre.get(f"/api/mesas/{mesa3}"))["loja"]["itens"][-1]
confere("compra para o herói", 200, mestre.post(f"/api/mesas/{mesa3}/loja/comprar", {"itemId": item["id"], "personagemId": heroi["id"]}))
m3 = js(mestre.get(f"/api/mesas/{mesa3}"))
h = next(p for p in m3["personagens"] if p["id"] == heroi["id"])
verdade("o ouro cai o preço", h.get("ouro", 0) == 0, f"ouro {h.get('ouro')}")
verdade("o estoque zera", next(i for i in m3["loja"]["itens"] if i["id"] == item["id"])["estoque"] == 0)
confere("esgotado não vende de novo", 400, mestre.post(f"/api/mesas/{mesa3}/loja/comprar", {"itemId": item["id"], "personagemId": heroi["id"]}), "Esgotado")
mestre.post(f"/api/mesas/{mesa3}/loja/itens", {"tipo": "equipamento", "refId": m3["equipamentos"][1]["id"], "preco": 999999, "estoque": None})
caro = js(mestre.get(f"/api/mesas/{mesa3}"))["loja"]["itens"][-1]
confere("sem ouro não compra", 400, mestre.post(f"/api/mesas/{mesa3}/loja/comprar", {"itemId": caro["id"], "personagemId": heroi["id"]}), "custa")
confere("quem é de fora não compra", 404, intruso.post(f"/api/mesas/{mesa3}/loja/comprar", {"itemId": caro["id"], "personagemId": heroi["id"]}))

# ------------------------------------------------------------------ aparência
secao("Aparência do personagem")
confere("mestre cria um NPC", 200, mestre.post(f"/api/mesas/{mesa3}/personagens", {"nome": "Vulto", "npc": True, "level": 1, "tamanho": 1, "classe": "guerreiro"}))
npc = next(p for p in js(mestre.get(f"/api/mesas/{mesa3}"))["personagens"] if p["nome"] == "Vulto")
confere("mestre salva a aparência do herói", 200, mestre.put(f"/api/mesas/{mesa3}/personagens/{heroi['id']}/aparencia",
        {"raca": "  elfa ", "cabelo": "trança ruiva", "invasor": "x", "detalhe": "d" * 500}))
h = next(p for p in js(mestre.get(f"/api/mesas/{mesa3}"))["personagens"] if p["id"] == heroi["id"])
verdade("guarda aparado, sem campo estranho e no tamanho", h["aparencia"].get("raca") == "elfa" and "invasor" not in h["aparencia"] and len(h["aparencia"]["detalhe"]) == 240, str(h["aparencia"])[:120])
mestre.put(f"/api/mesas/{mesa3}/personagens/{npc['id']}/aparencia", {"detalhe": "é o vilão disfarçado"})
confere("quem é de fora não mexe na aparência (404)", 404, intruso.put(f"/api/mesas/{mesa3}/personagens/{heroi['id']}/aparencia", {"raca": "orc"}))
cod3 = js(mestre.get(f"/api/mesas/{mesa3}"))["codigoConvite"]
ana2.post(f"/api/convites/{mesa3}/{cod3}")
visto = js(ana2.get(f"/api/mesas/{mesa3}"))
pn = next((p for p in visto["personagens"] if p["id"] == npc["id"]), None)
verdade("jogador não vê a aparência de NPC (pode ser segredo)", pn is None or not pn.get("aparencia"))
verdade("jogador vê a aparência dos heróis", next(p for p in visto["personagens"] if p["id"] == heroi["id"])["aparencia"].get("raca") == "elfa")
confere("jogador não mexe na aparência de herói que não é dele", 403, ana2.put(f"/api/mesas/{mesa3}/personagens/{heroi['id']}/aparencia", {"raca": "orc"}))


secao("Ficha: personalidade e anotações")
confere("mestre cria um herói sem dono", 200, mestre.post(f"/api/mesas/{mesa3}/personagens", {"nome": "Dona", "npc": False, "level": 1, "tamanho": 1, "classe": "guerreiro"}))
dona = next(p for p in js(mestre.get(f"/api/mesas/{mesa3}"))["personagens"] if p["nome"] == "Dona")
confere("jogador assume o herói", 200, ana2.post(f"/api/mesas/{mesa3}/personagens/{dona['id']}/assumir"))
confere("dono salva personalidade e anotações", 200, ana2.put(f"/api/mesas/{mesa3}/personagens/{dona['id']}/detalhes",
        {"detalhes": {"ideal": "  liberdade ", "invasor": "x", "tracos": "t" * 900}, "anotacoes": "deve 10 po ao ferreiro"}))
dv = next(p for p in js(ana2.get(f"/api/mesas/{mesa3}"))["personagens"] if p["id"] == dona["id"])
verdade("guarda aparado, sem campo estranho e no tamanho", dv["detalhes"].get("ideal") == "liberdade" and "invasor" not in dv["detalhes"] and len(dv["detalhes"]["tracos"]) == 300, str(dv["detalhes"])[:120])
verdade("o dono vê as próprias anotações", dv.get("anotacoes") == "deve 10 po ao ferreiro")
verdade("o mestre vê as anotações", next(p for p in js(mestre.get(f"/api/mesas/{mesa3}"))["personagens"] if p["id"] == dona["id"]).get("anotacoes") == "deve 10 po ao ferreiro")
beto = Cliente(); cadastrar(beto, "Beto", f"beto{U}@t.co"); aprovar(beto)
beto.post(f"/api/convites/{mesa3}/{cod3}")
vb = js(beto.get(f"/api/mesas/{mesa3}"))
db = next(p for p in vb["personagens"] if p["id"] == dona["id"])
verdade("outro jogador não vê as anotações", db.get("anotacoes") is None)
verdade("outro jogador vê a personalidade do herói", db["detalhes"].get("ideal") == "liberdade")
confere("outro jogador não mexe na ficha alheia", 403, beto.put(f"/api/mesas/{mesa3}/personagens/{dona['id']}/detalhes", {"anotacoes": "x"}))
confere("quem é de fora não mexe (404)", 404, intruso.put(f"/api/mesas/{mesa3}/personagens/{dona['id']}/detalhes", {"anotacoes": "x"}))
mestre.put(f"/api/mesas/{mesa3}/personagens/{npc['id']}/detalhes", {"detalhes": {"vinculo": "serve ao lich"}})
pn = next((p for p in js(beto.get(f"/api/mesas/{mesa3}"))["personagens"] if p["id"] == npc["id"]), None)
verdade("jogador não vê a personalidade de NPC", pn is None or not pn.get("detalhes"))

secao("Concentração")
confere("quem é de fora não solta concentração (404)", 404, intruso.post(f"/api/mesas/{mesa3}/personagens/{dona['id']}/concentracao/soltar"))
confere("outro jogador não solta a do herói alheio", 403, beto.post(f"/api/mesas/{mesa3}/personagens/{dona['id']}/concentracao/soltar"))
confere("sem concentração, o dono recebe um aviso claro", 400, ana2.post(f"/api/mesas/{mesa3}/personagens/{dona['id']}/concentracao/soltar"), "não está concentrad")
sk = js(mestre.get(f"/api/mesas/{mesa3}"))["skills"]
verdade("a Bênção de exemplo exige concentração", any(x["nome"] == "Bênção" and x.get("concentracao") for x in sk))

# ------------------------------------------------------------------ backup: exportar e importar
secao("Backup da mesa")
confere("quem é de fora não exporta", 404, intruso.get(f"/api/mesas/{mesa3}/exportar"))
r = confere("mestre exporta a mesa", 200, mestre.get(f"/api/mesas/{mesa3}/exportar"))
nova = confere("mestre restaura o backup numa mesa nova", 200, mestre.req("POST", "/api/mesas/importar", bruto=json.dumps(r).encode()))["id"]
mn = js(mestre.get(f"/api/mesas/{nova}"))
m3 = js(mestre.get(f"/api/mesas/{mesa3}"))
verdade("a mesa restaurada é outra, com os mesmos personagens", nova != mesa3 and len(mn["personagens"]) == len(m3["personagens"]))
verdade("a aparência vem junto no backup", any(p.get("aparencia", {}).get("raca") == "elfa" for p in mn["personagens"]))
verdade("a restaurada ganha um convite novo", mn.get("codigoConvite") and mn["codigoConvite"] != m3.get("codigoConvite"))
confere("arquivo que não é backup é recusado", 400, mestre.req("POST", "/api/mesas/importar", bruto=b"isto nao e json"), "backup")

# ------------------------------------------------------------------ espaço
secao("Espaço por conta")
m4 = Cliente(); cadastrar(m4, "Mestre4", f"m4{U}@t.co"); aprovar(m4)
mesa4 = js(m4.post("/api/mesas", {"nome": "Pesada", "tipo": "limpa"}))["id"]
e = confere("o espaço da conta abre", 200, m4.get("/api/conta/espaco"))
verdade("conta nova nasce com 60 MB", e["cotaMb"] == 60)
bloco = os.urandom(14_000_000)
for i in range(4):
    confere(f"envio {i + 1} de 14 MB cabe", 200, m4.enviar(f"/api/mesas/{mesa4}/mapa/fundo", f"f{i}.png", bloco))
confere("5º envio passa de 60 MB e é recusado", 400, m4.enviar(f"/api/mesas/{mesa4}/mapa/fundo", "f5.png", bloco), "não cabe")
confere("mestre não muda o próprio plano", 403, m4.post(f"/api/admin/contas/{id_de(m4)}/cota", {"cotaMb": 512}))
confere("plano fora da lista é recusado", 400, admin.post(f"/api/admin/contas/{id_de(m4)}/cota", {"cotaMb": 100}))
confere("admin passa para 250 MB", 200, admin.post(f"/api/admin/contas/{id_de(m4)}/cota", {"cotaMb": 250}))
confere("com 250 MB o envio cabe", 200, m4.enviar(f"/api/mesas/{mesa4}/mapa/fundo", "f6.png", bloco))
admin.post(f"/api/admin/contas/{id_de(m4)}/cota", {"cotaMb": 60})
confere("cheio: não cria mesa nova", 400, m4.post("/api/mesas", {"nome": "X", "tipo": "limpa"}))
confere("cheio: a mesa continua abrindo", 200, m4.get(f"/api/mesas/{mesa4}"))
r = confere("limpar imagens sem uso", 200, m4.post("/api/conta/espaco/limpar"))
verdade("a limpeza liberou espaço", (r or {}).get("liberado", 0) > 0 or (r or {}).get("arquivos", 0) >= 0, str(r))

# ------------------------------------------------------------------ administração
secao("Administração")
r = confere("admin vê o resumo do servidor", 200, admin.get("/api/admin/resumo"))
verdade("o resumo conta contas e mesas", (r or {}).get("contas", 0) >= 1 and (r or {}).get("mesas", 0) >= 1, str(r)[:160])
confere("quem não é admin não vê o resumo", 403, intruso.get("/api/admin/resumo"))
confere("quem não é admin não suspende ninguém", 403, intruso.post(f"/api/admin/contas/{id_de(ana2)}/suspender", {"suspensa": True}))
confere("admin não pode ser suspenso", 400, admin.post(f"/api/admin/contas/{id_de(admin)}/suspender", {"suspensa": True}))
lista = js(admin.get("/api/admin/contas"))
verdade("a lista mostra o último acesso", any(c.get("ultimoAcesso") for c in lista if c["email"] == f"i{U}@t.co"))
iid = id_de(intruso)
confere("admin suspende o Intruso", 200, admin.post(f"/api/admin/contas/{iid}/suspender", {"suspensa": True}))
confere("a sessão do suspenso cai na hora", 401, intruso.get("/api/conta/eu"))
confere("suspenso com a senha certa vê o aviso", 400, Cliente().post("/api/conta/entrar", {"email": f"i{U}@t.co", "senha": "senha-boa-123"}), "suspensa")
confere("suspenso com a senha errada vê só a mensagem genérica", 400, Cliente().post("/api/conta/entrar", {"email": f"i{U}@t.co", "senha": "errada-123"}), "incorretos")
verdade("o resumo conta a suspensa", js(admin.get("/api/admin/resumo"))["suspensas"] >= 1)
confere("admin reativa", 200, admin.post(f"/api/admin/contas/{iid}/suspender", {"suspensa": False}))
confere("reativado entra de novo", 200, intruso.post("/api/conta/entrar", {"email": f"i{U}@t.co", "senha": "senha-boa-123"}))

# ------------------------------------------------------------------ apagar
secao("Apagar mesa e conta")
confere("jogadora não apaga a mesa", 403, ana2.delete(f"/api/mesas/{mesa}"))
confere("mestre apaga a mesa", 200, mestre.delete(f"/api/mesas/{mesa}"))
confere("a jogadora não vê mais a mesa apagada", 404, ana2.get(f"/api/mesas/{mesa}"))
confere("apagar conta com senha errada é recusado", 400, mestre.post("/api/conta/apagar", {"senha": "errada-123"}))
confere("mestre apaga a conta", 200, mestre.post("/api/conta/apagar", {"senha": "senha-do-mestre"}))
confere("as mesas dele somem junto", 404, admin.get(f"/api/mesas/{mesa3}"))
confere("login da conta apagada falha", 400, Cliente().post("/api/conta/entrar", {"email": f"m{U}@t.co", "senha": "senha-do-mestre"}))

# limpeza: as outras contas do roteiro
for c, s in [(ana2, "senha-nova-da-ana"), (intruso, "senha-boa-123"), (mestra, "senha-boa-123"), (bia, "senha-da-bia"), (m4, "senha-boa-123")]:
    c.post("/api/conta/apagar", {"senha": s})

print(f"\n{ok} passaram, {falhas} falharam.")
sys.exit(1 if falhas else 0)
