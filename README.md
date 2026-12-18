# TikTok Rewards México — Integración XPAG SPEI Interbancario (v2.0.0)

Funil de alta conversão adaptado 100% para o México (`es-MX`) com geração de transferências interbancárias SPEI (Banxico / STP) via gateway XPAG Global, modal de pagamento nativo com QR Code e CLABE de 18 dígitos, persistência de dados em 1-clique, sincronização em tempo real entre Webhook e Frontend, e integração TikTok Events API (CAPI).

---

## 🚀 Como Rodar Localmente

1. Tenha o **Node.js** (versão 18+) instalado.
2. Na pasta do projeto, execute:
   ```bash
   npm run dev
   ```
   *(ou `node server.js 3000`)*
3. Acesse no navegador:
   - Verificação / Entrada: `http://localhost:3000/` ou `http://localhost:3000/pressel.html`
   - Etapa 1 (Oferta TikTok México): `http://localhost:3000/1`
   - Etapa 2 (Quiz de Recompensas): `http://localhost:3000/2`
   - Etapa 3 (Seleção de Banco e CLABE): `http://localhost:3000/3`
   - Etapa 4 (Vídeo de Autorização): `http://localhost:3000/4`
   - Etapa 5 (Checkout SPEI): `http://localhost:3000/5`
   - Upsells: `http://localhost:3000/up1` até `http://localhost:3000/up9` e `http://localhost:3000/back`

---

## 🌐 Como Subir na Vercel

1. Importe esta pasta para o seu repositório GitHub ou suba diretamente via Vercel CLI (`vercel`).
2. As seguintes **Variáveis de Ambiente** são lidas automaticamente do `.env` ou podem ser adicionadas no painel da Vercel:

| Variável | Valor Padrão | Descrição |
| :--- | :--- | :--- |
| `XPAG_CLIENT_ID` | `bloquinho_24783586` | Identificador da conta na XPAG Global México |
| `XPAG_CLIENT_SECRET` | `1bs304intzllu11p71q1f069` | Chave secreta de autenticação na XPAG |
| `XPAG_BASE_URL` | `https://api.xpag.global` | Endpoint base da API XPAG |
| `TAXA_CONFIRMACAO` | `49.00` | Valor cobrado na etapa 5 ($ 49.00 MXN) |
| `OBRIGADO_URL` | `../up1/index.html` | Redirecionamento após pagamento da etapa 5 |
| `TIKTOK_PIXEL_ID` | `DBT4EU3C77UDJDVPBSH0` | Pixel ID do TikTok Ads |
| `TIKTOK_ACCESS_TOKEN` | `eecf271ca4e76c73573a6bdf3a944a9813056b9b` | Token da TikTok Events API (CAPI) |
| `WEBHOOK_URL` | *(Automático)* | URL de webhook enviada à XPAG (opcional se quiser fixar) |

---

## ⚙️ Arquitetura das Rotas e APIs

- `/` ou `/pressel.html`: Pré-quiz e filtro de tráfego adaptado para `🇲🇽 MX`.
- `/1`: Página de oferta com contadores em tempo real e comentários em MXN.
- `/2`: Quiz de recompensas acumulando saldo até $ 3,475.00 MXN.
- `/3`: Seleção de banco mexicano (BBVA, Nu, Banamex, Santander, etc.) e CLABE de 18 dígitos com gravação em `localStorage`.
- `/4`: Vídeo institucional de liberação com contador regressivo.
- `/5`: Checkout principal com auto-preenchimento dos dados do lead.
- `/api/spei`: Gera a cobrança SPEI na XPAG retornando CLABE de 18 dígitos e QR Code.
- `/api/spei-status`: Consulta status da transação com sincronização instantânea em cache.
- `/api/xpag-webhook`: Endpoint oficial que recebe a liquidação bancária da XPag e aciona o TikTok CAPI.
- `/up1` a `/up9` e `/back`: Upsells e Downsells com geração SPEI de 1-clique (reutilizam os dados salvos sem pedir preenchimento novamente).
