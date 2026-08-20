# Meta Ads Analyzer

Ferramenta local para pesquisar a **Meta Ad Library API** por palavra-chave e
analisar anúncios. Tem duas abas:

**1. Pesquisa**

- os anúncios com mais impressões (faixa estimada pela Meta);
- quantos anúncios diferentes reutilizam o mesmo texto/criativo (mesma peça
  rodando em várias campanhas/segmentações);
- filtro por tipo de mídia: **imagem**, **vídeo**, meme ou somente texto;
- lista dos perfis encontrados, com botão para começar a acompanhá-los.

**2. Perfil Escalado**

- watchlist de perfis (páginas) que você quer monitorar;
- a cada "checagem", conta os anúncios **ativos** do perfil (total, imagem e
  vídeo) e guarda um snapshot datado;
- mostra se o perfil **escalou** (aumentou o número de anúncios) ou reduziu
  desde a última checagem, com histórico completo;
- ordena os perfis por quem mais escalou.

Os dados da watchlist ficam num arquivo local (`data/watchlist.json`), nunca
saem da sua máquina.

O token de acesso fica apenas no servidor (`.env`), nunca é exposto ao
navegador — o frontend chama sempre `/api/search` no seu próprio backend.

## 1. Pré-requisitos: token de acesso à Ad Library API

A Meta exige verificação para usar essa API:

1. Crie um app em https://developers.facebook.com/apps.
2. Complete a **verificação de identidade** exigida para acesso à Ad Library
   API (Meta for Developers → "Identity confirmation"/"Ad Library API
   access"). Isso é feito pela própria Meta, fora desta ferramenta.
3. Gere um **User Access Token** ou **App Access Token** com esse acesso
   liberado, via Graph API Explorer (https://developers.facebook.com/tools/explorer/).
4. Copie o token.

> Observação: faixas de **impressões** e **gasto** só são retornadas pela
> Meta para anúncios da categoria "Político e de interesse público" ou para
> anúncios exibidos a públicos da União Europeia (exigência do DSA). Para
> outros anúncios comerciais fora da UE, esses campos podem vir vazios — a
> ferramenta avisa quando isso acontece.

## 2. Instalação

```bash
cd meta-ads-analyzer
npm install
cp .env.example .env
# edite .env e cole seu META_ACCESS_TOKEN
```

## 3. Rodar

```bash
npm start
```

Acesse http://localhost:3000.

## 4. Uso

1. Digite as palavras-chave (ex: `curso de inglês online`).
2. Ajuste países (códigos ISO-2, separados por vírgula, ex: `BR,PT`).
3. Escolha o tipo de mídia (Todos / Imagem / Vídeo / Meme / Somente texto).
4. Escolha quantas páginas de resultados buscar (cada página traz até ~100
   anúncios; mais páginas = busca mais completa, porém mais lenta).
5. Clique em **Buscar**.

Os resultados aparecem em duas tabelas:

- **Anúncios com mais impressões**: ordenados pela estimativa de impressões,
  com link para o snapshot original do anúncio na Ad Library.
- **Criativos mais reutilizados**: anúncios agrupados pelo mesmo texto de
  criativo, mostrando quantos anúncios distintos usam aquele conteúdo e a
  soma estimada de impressões do grupo.
- **Perfis encontrados**: cada perfil da busca com um botão **+ Acompanhar**
  que o adiciona à aba "Perfil Escalado".

## 5. Perfil Escalado (monitoramento)

Nesta aba você acompanha perfis ao longo do tempo:

1. Adicione um perfil pelo **ID da página** (ou clique em **+ Acompanhar** na
   aba Pesquisa, que já preenche o ID automaticamente).
2. Clique em **Atualizar** (ou **Atualizar todos**) para fazer uma checagem: a
   ferramenta consulta a Ad Library e conta quantos anúncios **ativos** o
   perfil tem naquele momento (total, imagem e vídeo).
3. Cada checagem vira um snapshot datado. A ferramenta compara com a checagem
   anterior e mostra se o perfil **escalou** (▲), **reduziu** (▼) ou ficou
   estável. O histórico completo fica disponível em cada card.

> Como achar o **Page ID**: ele aparece na tabela "Perfis encontrados" da aba
> Pesquisa (o número após `#`). Faça uma busca por uma palavra-chave da marca
> e use o botão **+ Acompanhar**.
>
> Para uma foto mais fiel da escalada, rode as checagens periodicamente (ex.:
> uma vez por dia) — cada execução acrescenta um ponto ao histórico.

### Checagem automática

O servidor pode atualizar todos os perfis sozinho, sem você clicar. Controle
pelo `.env`:

```
AUTO_REFRESH_HOURS=24   # a cada 24h (padrão). Use 0 para desativar.
```

Enquanto o servidor estiver rodando (`npm start`), ele refaz a checagem de
todos os perfis no intervalo definido e vai acumulando o histórico. A aba
"Perfil Escalado" mostra uma barra com o status (ativa/desativada, última e
próxima checagem) e um botão **Checar agora** para disparar na hora.

> Observação: a checagem automática só roda com o servidor ligado. Se você
> fechar o terminal, ela para até você rodar `npm start` de novo.

## Detalhes técnicos

- Backend: Node.js + Express (`server.js`), faz proxy para
  `GET https://graph.facebook.com/{version}/ads_archive`.
- O filtro de mídia usa o parâmetro nativo `media_type` da própria Ad
  Library API (`ALL`, `IMAGE`, `VIDEO`, `MEME`, `NONE`).
- O agrupamento de criativos é feito no servidor, usando um hash do texto do
  anúncio (`ad_creative_bodies`) + título/descrição do link.
- Nenhuma chave de API é enviada ao navegador; todas as chamadas à Graph API
  partem do servidor.
