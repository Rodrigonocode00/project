require('dotenv').config();
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v20.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}/ads_archive`;

const DATA_DIR = path.join(__dirname, 'data');
const WATCHLIST_FILE = path.join(DATA_DIR, 'watchlist.json');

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

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// Armazenamento local (arquivo JSON) da watchlist de perfis.
// ---------------------------------------------------------------------------
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadWatchlist() {
  try {
    ensureDataDir();
    if (!fs.existsSync(WATCHLIST_FILE)) return {};
    const raw = fs.readFileSync(WATCHLIST_FILE, 'utf8');
    return raw.trim() ? JSON.parse(raw) : {};
  } catch (err) {
    console.error('Falha ao ler watchlist:', err.message);
    return {};
  }
}

function saveWatchlist(data) {
  ensureDataDir();
  fs.writeFileSync(WATCHLIST_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ---------------------------------------------------------------------------
// Helpers da Graph API.
// ---------------------------------------------------------------------------
function getToken() {
  return process.env.META_ACCESS_TOKEN;
}

function parseCountries(countries) {
  const list = String(countries || 'BR')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  return list.length ? list : ['BR'];
}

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
  const raw = `${body}${title}${desc}`;
  return crypto.createHash('sha1').update(raw).digest('hex');
}

// Busca paginada generica. Retorna { ads, capped }.
async function fetchAds(params, maxPages) {
  let url = `${GRAPH_BASE}?${params.toString()}`;
  const ads = [];
  let pages = 0;
  while (url && pages < maxPages) {
    const resp = await fetch(url);
    const data = await resp.json();
    if (!resp.ok) {
      const message = data && data.error ? data.error.message : `Erro HTTP ${resp.status}`;
      const e = new Error(message);
      e.status = resp.status;
      throw e;
    }
    ads.push(...(data.data || []));
    url = data.paging && data.paging.next ? data.paging.next : null;
    pages += 1;
  }
  return { ads, capped: Boolean(url), pages };
}

// Conta anuncios ATIVOS de uma pagina, opcionalmente por tipo de midia.
async function countActiveAdsByPage({ pageId, countries, mediaType, maxPages }) {
  const params = new URLSearchParams({
    access_token: getToken(),
    search_page_ids: JSON.stringify([String(pageId)]),
    ad_reached_countries: JSON.stringify(parseCountries(countries)),
    ad_active_status: 'ACTIVE',
    media_type: mediaType || 'ALL',
    fields: 'id',
    limit: '100',
  });
  const { ads, capped } = await fetchAds(params, maxPages);
  return { count: ads.length, capped };
}

// ---------------------------------------------------------------------------
// Endpoint de busca por palavra-chave.
// ---------------------------------------------------------------------------
app.get('/api/search', async (req, res) => {
  if (!getToken()) {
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

  const params = new URLSearchParams({
    access_token: getToken(),
    search_terms: q,
    ad_reached_countries: JSON.stringify(parseCountries(countries)),
    ad_type: adType,
    ad_active_status: activeStatus,
    media_type: mediaType,
    fields: FIELDS,
    limit: '100',
  });

  let allAds;
  let pagesFetched;
  try {
    const result = await fetchAds(params, pagesToFetch);
    allAds = result.ads;
    pagesFetched = result.pages;
  } catch (err) {
    const status = err.status || 502;
    return res.status(status).json({ error: err.message });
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
      pageId: ad.page_id,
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

  // Agregacao por pagina/perfil, util para escolher quem acompanhar.
  const pagesMap = new Map();
  for (const ad of adsWithMetrics) {
    if (!ad.page_id) continue;
    if (!pagesMap.has(ad.page_id)) {
      pagesMap.set(ad.page_id, { pageId: ad.page_id, pageName: ad.page_name, adCount: 0 });
    }
    pagesMap.get(ad.page_id).adCount += 1;
  }
  const pages = [...pagesMap.values()].sort((a, b) => b.adCount - a.adCount).slice(0, 50);

  res.json({
    totalAdsFetched: allAds.length,
    pagesFetched,
    impressionsAvailable: topByImpressions.length > 0,
    topByImpressions,
    groups,
    pages,
  });
});

// ---------------------------------------------------------------------------
// Endpoints da watchlist ("Perfil Escalado").
// ---------------------------------------------------------------------------
app.get('/api/watchlist', (req, res) => {
  const wl = loadWatchlist();
  res.json({ profiles: Object.values(wl) });
});

app.post('/api/watchlist', (req, res) => {
  const { pageId, pageName, countries } = req.body || {};
  if (!pageId) return res.status(400).json({ error: 'pageId e obrigatorio.' });

  const wl = loadWatchlist();
  const id = String(pageId);
  if (!wl[id]) {
    wl[id] = {
      pageId: id,
      pageName: pageName || id,
      countries: parseCountries(countries).join(','),
      addedAt: new Date().toISOString(),
      snapshots: [],
    };
  } else {
    if (pageName) wl[id].pageName = pageName;
    if (countries) wl[id].countries = parseCountries(countries).join(',');
  }
  saveWatchlist(wl);
  res.json({ profile: wl[id] });
});

app.delete('/api/watchlist/:pageId', (req, res) => {
  const wl = loadWatchlist();
  const id = String(req.params.pageId);
  if (wl[id]) {
    delete wl[id];
    saveWatchlist(wl);
  }
  res.json({ ok: true });
});

// Faz uma nova checagem: conta anuncios ativos (total, imagem e video) e
// guarda um snapshot datado para acompanhar a escalada do perfil.
app.post('/api/watchlist/:pageId/refresh', async (req, res) => {
  if (!getToken()) {
    return res.status(500).json({ error: 'META_ACCESS_TOKEN nao configurado no servidor.' });
  }

  const wl = loadWatchlist();
  const id = String(req.params.pageId);
  const profile = wl[id];
  if (!profile) return res.status(404).json({ error: 'Perfil nao esta na watchlist.' });

  try {
    await performCheck(profile);
    saveWatchlist(wl);
    res.json({ profile });
  } catch (err) {
    const status = err.status || 502;
    return res.status(status).json({ error: err.message });
  }
});

// Executa uma checagem para um perfil e adiciona um snapshot (nao salva o
// arquivo — quem chama decide quando persistir).
async function performCheck(profile) {
  const maxPages = 15;
  const [total, image, video] = await Promise.all([
    countActiveAdsByPage({ pageId: profile.pageId, countries: profile.countries, mediaType: 'ALL', maxPages }),
    countActiveAdsByPage({ pageId: profile.pageId, countries: profile.countries, mediaType: 'IMAGE', maxPages }),
    countActiveAdsByPage({ pageId: profile.pageId, countries: profile.countries, mediaType: 'VIDEO', maxPages }),
  ]);
  const snapshot = {
    timestamp: new Date().toISOString(),
    total: total.count,
    totalCapped: total.capped,
    image: image.count,
    video: video.count,
  };
  profile.snapshots.push(snapshot);
  if (profile.snapshots.length > 200) {
    profile.snapshots = profile.snapshots.slice(-200);
  }
  return snapshot;
}

// ---------------------------------------------------------------------------
// Agendador de checagens automaticas.
// ---------------------------------------------------------------------------
const AUTO_REFRESH_HOURS = Number(process.env.AUTO_REFRESH_HOURS ?? 24);
const scheduler = {
  enabled: false,
  intervalHours: AUTO_REFRESH_HOURS,
  running: false,
  lastRun: null,
  nextRun: null,
  lastResult: null,
};

async function runAutoRefresh() {
  if (scheduler.running) return;
  if (!getToken()) {
    scheduler.lastResult = 'Sem token: checagem automatica ignorada.';
    return;
  }
  scheduler.running = true;
  const wl = loadWatchlist();
  const profiles = Object.values(wl);
  let ok = 0;
  let fail = 0;
  for (const profile of profiles) {
    try {
      await performCheck(profile);
      saveWatchlist(wl); // salva a cada perfil para nao perder progresso
      ok += 1;
    } catch (err) {
      fail += 1;
      console.error(`Auto-refresh falhou para ${profile.pageId}:`, err.message);
    }
  }
  scheduler.running = false;
  scheduler.lastRun = new Date().toISOString();
  scheduler.nextRun = new Date(Date.now() + scheduler.intervalHours * 3600 * 1000).toISOString();
  scheduler.lastResult = `${ok} perfil(is) atualizado(s)${fail ? `, ${fail} falha(s)` : ''}.`;
  console.log(`[auto-refresh] ${scheduler.lastResult}`);
}

function startScheduler() {
  if (!AUTO_REFRESH_HOURS || AUTO_REFRESH_HOURS <= 0) {
    console.log('Checagem automatica desativada (AUTO_REFRESH_HOURS=0).');
    return;
  }
  scheduler.enabled = true;
  scheduler.nextRun = new Date(Date.now() + AUTO_REFRESH_HOURS * 3600 * 1000).toISOString();
  setInterval(runAutoRefresh, AUTO_REFRESH_HOURS * 3600 * 1000);
  console.log(`Checagem automatica ativa: a cada ${AUTO_REFRESH_HOURS}h.`);
}

app.get('/api/scheduler', (req, res) => {
  res.json(scheduler);
});

// Dispara uma checagem automatica agora (todos os perfis), sem esperar o timer.
app.post('/api/scheduler/run', async (req, res) => {
  if (!getToken()) return res.status(500).json({ error: 'META_ACCESS_TOKEN nao configurado no servidor.' });
  if (scheduler.running) return res.status(409).json({ error: 'Ja existe uma checagem em andamento.' });
  await runAutoRefresh();
  res.json(scheduler);
});

app.listen(PORT, () => {
  console.log(`Meta Ads Analyzer rodando em http://localhost:${PORT}`);
  startScheduler();
});
