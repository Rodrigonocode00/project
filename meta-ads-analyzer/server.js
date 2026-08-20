require('dotenv').config();
const express = require('express');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v20.0';

const FIELDS = [
  'id',
  'page_id',
  'page_name',
  'ad_creation_time',
  'ad_delivery_start_time',
  'ad_delivery_stop_time',
  'ad_creative_bodies',
  'ad_creative_link_captions',
  'ad_creative_link_descriptions',
  'ad_creative_link_titles',
  'ad_snapshot_url',
  'currency',
  'impressions',
  'spend',
  'publisher_platforms',
  'languages',
  'estimated_audience_size',
].join(',');

app.use(express.static(path.join(__dirname, 'public')));

// Ponto medio de uma faixa {lower_bound, upper_bound} retornada pela API.
function midpoint(range) {
  if (!range) return null;
  const lower = Number(range.lower_bound);
  const upper = range.upper_bound != null ? Number(range.upper_bound) : lower;
  if (Number.isNaN(lower)) return null;
  return Number.isNaN(upper) ? lower : (lower + upper) / 2;
}

// Assinatura do conteudo criativo (texto do anuncio + titulo/descricao do link)
// usada para agrupar anuncios que reutilizam o mesmo criativo.
function creativeSignature(ad) {
  const body = (ad.ad_creative_bodies || []).join(' || ').trim().toLowerCase();
  const title = (ad.ad_creative_link_titles || []).join(' || ').trim().toLowerCase();
  const desc = (ad.ad_creative_link_descriptions || []).join(' || ').trim().toLowerCase();
  const raw = `${body}${title}${desc}`;
  return crypto.createHash('sha1').update(raw).digest('hex');
}

app.get('/api/search', async (req, res) => {
  const token = process.env.META_ACCESS_TOKEN;
  if (!token) {
    return res.status(500).json({
      error: 'META_ACCESS_TOKEN nao configurado no servidor. Veja o README para gerar um token.',
    });
  }

  const {
    q,
    countries = 'BR',
    mediaType = 'ALL',
    adType = 'ALL',
    activeStatus = 'ACTIVE',
    maxPages = '3',
  } = req.query;

  if (!q || !q.trim()) {
    return res.status(400).json({ error: 'Informe ao menos uma palavra-chave de busca.' });
  }

  const validMediaTypes = ['ALL', 'IMAGE', 'MEME', 'VIDEO', 'NONE'];
  const validAdTypes = ['ALL', 'POLITICAL_AND_ISSUE_ADS'];
  const validActiveStatus = ['ACTIVE', 'INACTIVE', 'ALL'];

  if (!validMediaTypes.includes(mediaType)) {
    return res.status(400).json({ error: `mediaType invalido. Use um de: ${validMediaTypes.join(', ')}` });
  }
  if (!validAdTypes.includes(adType)) {
    return res.status(400).json({ error: `adType invalido. Use um de: ${validAdTypes.join(', ')}` });
  }
  if (!validActiveStatus.includes(activeStatus)) {
    return res.status(400).json({ error: `activeStatus invalido. Use um de: ${validActiveStatus.join(', ')}` });
  }

  const pagesToFetch = Math.min(Math.max(parseInt(maxPages, 10) || 1, 1), 10);
  const countryList = countries
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

  const baseUrl = `https://graph.facebook.com/${GRAPH_VERSION}/ads_archive`;
  const params = new URLSearchParams({
    access_token: token,
    search_terms: q,
    ad_reached_countries: JSON.stringify(countryList.length ? countryList : ['BR']),
    ad_type: adType,
    ad_active_status: activeStatus,
    media_type: mediaType,
    fields: FIELDS,
    limit: '100',
  });

  let url = `${baseUrl}?${params.toString()}`;
  const allAds = [];
  let pageCount = 0;

  try {
    while (url && pageCount < pagesToFetch) {
      const resp = await fetch(url);
      const data = await resp.json();
      if (!resp.ok) {
        const message = data && data.error ? data.error.message : `Erro HTTP ${resp.status}`;
        return res.status(resp.status).json({ error: message });
      }
      allAds.push(...(data.data || []));
      url = data.paging && data.paging.next ? data.paging.next : null;
      pageCount += 1;
    }
  } catch (err) {
    return res.status(502).json({ error: `Falha ao contatar a Meta Ad Library API: ${err.message}` });
  }

  const adsWithMetrics = allAds.map((ad) => ({
    ...ad,
    impressions_mid: midpoint(ad.impressions),
    spend_mid: midpoint(ad.spend),
  }));

  const topByImpressions = [...adsWithMetrics]
    .filter((ad) => ad.impressions_mid !== null)
    .sort((a, b) => b.impressions_mid - a.impressions_mid)
    .slice(0, 50)
    .map((ad) => ({
      id: ad.id,
      pageName: ad.page_name,
      text: (ad.ad_creative_bodies || [])[0] || (ad.ad_creative_link_titles || [])[0] || '(sem texto)',
      impressionsLower: ad.impressions ? Number(ad.impressions.lower_bound) : null,
      impressionsUpper: ad.impressions && ad.impressions.upper_bound != null ? Number(ad.impressions.upper_bound) : null,
      spendLower: ad.spend ? Number(ad.spend.lower_bound) : null,
      spendUpper: ad.spend && ad.spend.upper_bound != null ? Number(ad.spend.upper_bound) : null,
      currency: ad.currency,
      startDate: ad.ad_delivery_start_time,
      snapshotUrl: ad.ad_snapshot_url,
    }));

  const groupsMap = new Map();
  for (const ad of adsWithMetrics) {
    const sig = creativeSignature(ad);
    if (!groupsMap.has(sig)) {
      groupsMap.set(sig, {
        text: (ad.ad_creative_bodies || [])[0] || (ad.ad_creative_link_titles || [])[0] || '(sem texto)',
        pages: new Set(),
        adIds: [],
        totalImpressions: 0,
        hasImpressions: false,
        snapshotUrl: ad.ad_snapshot_url,
      });
    }
    const group = groupsMap.get(sig);
    group.adIds.push(ad.id);
    group.pages.add(ad.page_name);
    if (ad.impressions_mid !== null) {
      group.totalImpressions += ad.impressions_mid;
      group.hasImpressions = true;
    }
  }

  const groups = [...groupsMap.values()]
    .map((g) => ({
      text: g.text,
      adCount: g.adIds.length,
      pages: [...g.pages],
      totalImpressions: g.hasImpressions ? Math.round(g.totalImpressions) : null,
      snapshotUrl: g.snapshotUrl,
    }))
    .filter((g) => g.adCount > 1)
    .sort((a, b) => b.adCount - a.adCount)
    .slice(0, 50);

  res.json({
    totalAdsFetched: allAds.length,
    pagesFetched: pageCount,
    impressionsAvailable: topByImpressions.length > 0,
    topByImpressions,
    groups,
  });
});

app.listen(PORT, () => {
  console.log(`Meta Ads Analyzer rodando em http://localhost:${PORT}`);
});
