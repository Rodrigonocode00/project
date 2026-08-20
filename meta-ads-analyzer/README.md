# Meta Ads Analyzer

Ferramenta para pesquisar a **Meta Ad Library API** por palavra-chave e analisar:

- os anúncios com mais impressões (faixa estimada pela Meta);
- quantos anúncios diferentes reutilizam o mesmo texto/criativo (mesma peça
  rodando em várias campanhas/segmentações);
- filtro por tipo de mídia: **imagem**, **vídeo**, meme ou somente texto.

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

## Detalhes técnicos

- Backend: Node.js + Express (`server.js`), faz proxy para
  `GET https://graph.facebook.com/{version}/ads_archive`.
- O filtro de mídia usa o parâmetro nativo `media_type` da própria Ad
  Library API (`ALL`, `IMAGE`, `VIDEO`, `MEME`, `NONE`).
- O agrupamento de criativos é feito no servidor, usando um hash do texto do
  anúncio (`ad_creative_bodies`) + título/descrição do link.
- Nenhuma chave de API é enviada ao navegador; todas as chamadas à Graph API
  partem do servidor.
