# Testes de ponta a ponta

Rodam contra um servidor de verdade (com PostgreSQL), não contra o motor isolado. O GitHub roda os dois a cada push
(`.github/workflows/testes.yml`), num banco vazio.

| Arquivo | O que confere | Precisa de |
|---|---|---|
| `api.py` | ~100 checagens pela API: contas e aprovação, convite, quem é de fora (404), trava de senha, senha provisória, convidado e "salvar meu lugar", combate e desfazer, loja, backup (exportar e restaurar), espaço e planos, apagar mesa e conta | só Python 3 |
| `navegador.py` | o caminho principal pela tela: cadastro, espera, o admin aprova, cria a aventura, o tabuleiro desenha, apaga a mesa digitando "confirmar" | `pip install playwright && playwright install chromium` |

## Como rodar

Suba o servidor com o administrador de teste e um limite de senha alto (o roteiro entra em muitas contas seguidas):

```bash
cd server
ConnectionStrings__Banco="Host=localhost;Database=rpg_teste;Username=rpg;Password=..." \
AdminEmail=admin@teste.local LimiteSenhaPorMinuto=500 dotnet run
```

Depois, em outro terminal, na raiz do projeto:

```bash
RPG_URL=http://localhost:5080 python3 tests/e2e/api.py
RPG_URL=http://localhost:5080 python3 tests/e2e/navegador.py
```

A senha do administrador de teste é `senha-do-admin` (se a conta não existir, o roteiro cria). Troque com
`RPG_ADMIN_EMAIL` e `RPG_ADMIN_SENHA`. Use um banco só de teste: o roteiro cria e apaga contas e mesas.
Cada um termina com "N passaram, M falharam." (ou "navegador: ok") e sai com erro se algo falhar.
