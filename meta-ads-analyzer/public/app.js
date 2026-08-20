// ---------------------------------------------------------------------------
// Utilidades de formatação
// ---------------------------------------------------------------------------
const fmtNumber = (n) => (n == null ? '—' : new Intl.NumberFormat('pt-BR').format(n));

function fmtCurrency(n, currency) {
  if (n == null) return '—';
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency || 'USD' }).format(n);
  } catch {
    return fmtNumber(n);
  }
}

function fmtDate(iso) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR').format(new Date(iso));
  } catch {
    return iso;
  }
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const truncate = (t, max = 140) => (!t ? '(sem texto)' : t.length > max ? `${t.slice(0, max)}…` : t);
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function setStatus(el, message, kind = '') {
  el.hidden = !message;
  el.textContent = message;
  el.className = `status ${kind}`.trim();
}

// ---------------------------------------------------------------------------
// Abas
// ---------------------------------------------------------------------------
const tabs = document.querySelectorAll('.tab');
const panels = document.querySelectorAll('.panel');

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    tabs.forEach((t) => t.classList.toggle('active', t === tab));
    panels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
    if (target === 'scaled') {
      loadProfiles();
      loadScheduler();
    }
  });
});

// ---------------------------------------------------------------------------
// Aba Pesquisa
// ---------------------------------------------------------------------------
const searchForm = document.getElementById('search-form');
const searchStatus = document.getElementById('search-status');
const searchResults = document.getElementById('search-results');
const searchStats = document.getElementById('search-stats');
const topBody = document.querySelector('#top-table tbody');
const groupsBody = document.querySelector('#groups-table tbody');
const pagesBody = document.querySelector('#pages-table tbody');

function renderStats(data) {
  const items = [
    { value: fmtNumber(data.totalAdsFetched), label: 'anúncios analisados' },
    { value: fmtNumber(data.topByImpressions.length), label: 'com impressões' },
    { value: fmtNumber(data.groups.length), label: 'criativos reutilizados' },
    { value: fmtNumber(data.pages.length), label: 'perfis encontrados' },
  ];
  searchStats.innerHTML = items
    .map((i) => `<div class="stat"><div class="value">${i.value}</div><div class="label">${i.label}</div></div>`)
    .join('');
}

function renderTopAds(ads) {
  if (!ads.length) {
    topBody.innerHTML =
      '<tr><td colspan="6">Sem dados de impressões nesta busca. A Meta só retorna faixas de impressões/gasto para anúncios políticos/de interesse público ou exibidos na União Europeia.</td></tr>';
    return;
  }
  topBody.innerHTML = ads
    .map((ad) => {
      const impressions =
        ad.impressionsUpper != null
          ? `${fmtNumber(ad.impressionsLower)} – ${fmtNumber(ad.impressionsUpper)}`
          : fmtNumber(ad.impressionsLower);
      const spend =
        ad.spendUpper != null
          ? `${fmtCurrency(ad.spendLower, ad.currency)} – ${fmtCurrency(ad.spendUpper, ad.currency)}`
          : fmtCurrency(ad.spendLower, ad.currency);
      return `<tr>
        <td>${escapeHtml(ad.pageName || '—')}</td>
        <td class="wrap">${escapeHtml(truncate(ad.text))}</td>
        <td>${impressions}</td>
        <td>${spend}</td>
        <td>${fmtDate(ad.startDate)}</td>
        <td>${ad.snapshotUrl ? `<a href="${escapeHtml(ad.snapshotUrl)}" target="_blank" rel="noopener">ver</a>` : ''}</td>
      </tr>`;
    })
    .join('');
}

function renderGroups(groups) {
  if (!groups.length) {
    groupsBody.innerHTML = '<tr><td colspan="5">Nenhum criativo apareceu em mais de um anúncio nesta busca.</td></tr>';
    return;
  }
  groupsBody.innerHTML = groups
    .map(
      (g) => `<tr>
        <td class="wrap">${escapeHtml(truncate(g.text))}</td>
        <td>${g.adCount}</td>
        <td class="wrap">${escapeHtml(truncate(g.pages.join(', '), 100))}</td>
        <td>${g.totalImpressions != null ? fmtNumber(g.totalImpressions) : '—'}</td>
        <td>${g.snapshotUrl ? `<a href="${escapeHtml(g.snapshotUrl)}" target="_blank" rel="noopener">ver exemplo</a>` : ''}</td>
      </tr>`
    )
    .join('');
}

function renderPages(pages) {
  if (!pages.length) {
    pagesBody.innerHTML = '<tr><td colspan="3">Nenhum perfil identificado.</td></tr>';
    return;
  }
  pagesBody.innerHTML = pages
    .map(
      (p) => `<tr>
        <td>${escapeHtml(p.pageName || p.pageId)} <span class="profile-id">#${escapeHtml(p.pageId)}</span></td>
        <td>${p.adCount}</td>
        <td><button class="btn ghost small track-btn"
              data-page-id="${escapeHtml(p.pageId)}"
              data-page-name="${escapeHtml(p.pageName || '')}">+ Acompanhar</button></td>
      </tr>`
    )
    .join('');

  pagesBody.querySelectorAll('.track-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = 'Adicionando…';
      const ok = await addProfile({
        pageId: btn.dataset.pageId,
        pageName: btn.dataset.pageName,
        countries: document.getElementById('countries').value.trim() || 'BR',
      });
      btn.textContent = ok ? '✓ Acompanhando' : '+ Acompanhar';
      btn.disabled = ok;
    });
  });
}

searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = document.getElementById('keywords').value.trim();
  if (!q) return;

  const query = new URLSearchParams({
    q,
    countries: document.getElementById('countries').value.trim() || 'BR',
    mediaType: document.getElementById('mediaType').value,
    adType: document.getElementById('adType').value,
    activeStatus: document.getElementById('activeStatus').value,
    maxPages: document.getElementById('maxPages').value || '3',
  });

  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  searchResults.hidden = true;
  setStatus(searchStatus, 'Buscando anúncios na Meta Ad Library', 'loading');

  try {
    const resp = await fetch(`/api/search?${query.toString()}`);
    const data = await resp.json();
    if (!resp.ok) {
      setStatus(searchStatus, data.error || 'Erro ao buscar anúncios.', 'error');
      return;
    }
    setStatus(searchStatus, '');
    renderStats(data);
    renderTopAds(data.topByImpressions);
    renderGroups(data.groups);
    renderPages(data.pages);
    searchResults.hidden = false;
  } catch (err) {
    setStatus(searchStatus, `Falha na requisição: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
  }
});

// ---------------------------------------------------------------------------
// Aba Perfil Escalado
// ---------------------------------------------------------------------------
const addForm = document.getElementById('add-profile-form');
const scaledStatus = document.getElementById('scaled-status');
const profilesList = document.getElementById('profiles-list');
const refreshAllBtn = document.getElementById('refresh-all-btn');
const schedulerBar = document.getElementById('scheduler-bar');

async function loadScheduler() {
  try {
    const resp = await fetch('/api/scheduler');
    const s = await resp.json();
    const dot = s.enabled ? '<span class="sched-dot on"></span>' : '<span class="sched-dot off"></span>';
    let info;
    if (s.enabled) {
      info = `${dot}<span class="sched-info">Checagem automática <strong>ativa</strong> a cada <strong>${s.intervalHours}h</strong>.` +
        (s.lastRun ? ` Última: <strong>${fmtDateTime(s.lastRun)}</strong>.` : '') +
        (s.nextRun ? ` Próxima: <strong>${fmtDateTime(s.nextRun)}</strong>.` : '') +
        '</span>';
    } else {
      info = `${dot}<span class="sched-info">Checagem automática <strong>desativada</strong> (defina <code>AUTO_REFRESH_HOURS</code> no .env).</span>`;
    }
    schedulerBar.innerHTML = `<div>${info}</div>
      <button type="button" id="run-now-btn" class="btn ghost small">Checar agora</button>`;
    schedulerBar.hidden = false;
    document.getElementById('run-now-btn').addEventListener('click', runSchedulerNow);
  } catch {
    schedulerBar.hidden = true;
  }
}

async function runSchedulerNow() {
  const btn = document.getElementById('run-now-btn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Checando…';
  }
  setStatus(scaledStatus, 'Checando todos os perfis agora, aguarde', 'loading');
  try {
    const resp = await fetch('/api/scheduler/run', { method: 'POST' });
    const data = await resp.json();
    if (!resp.ok) {
      setStatus(scaledStatus, data.error || 'Erro na checagem automática.', 'error');
    } else {
      setStatus(scaledStatus, data.lastResult || '', '');
    }
  } catch (err) {
    setStatus(scaledStatus, `Falha: ${err.message}`, 'error');
  } finally {
    await loadProfiles();
    await loadScheduler();
  }
}

async function addProfile({ pageId, pageName, countries }) {
  try {
    const resp = await fetch('/api/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageId, pageName, countries }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setStatus(scaledStatus, data.error || 'Erro ao adicionar perfil.', 'error');
      return false;
    }
    return true;
  } catch (err) {
    setStatus(scaledStatus, `Falha: ${err.message}`, 'error');
    return false;
  }
}

function deltaBadge(snapshots) {
  if (!snapshots.length) return '<span class="badge new">sem checagem</span>';
  if (snapshots.length === 1) return '<span class="badge new">1ª checagem</span>';
  const cur = snapshots[snapshots.length - 1].total;
  const prev = snapshots[snapshots.length - 2].total;
  const diff = cur - prev;
  if (diff > 0) return `<span class="badge up">▲ escalou +${diff}</span>`;
  if (diff < 0) return `<span class="badge down">▼ reduziu ${diff}</span>`;
  return '<span class="badge flat">estável</span>';
}

function deltaText(snapshots) {
  if (snapshots.length < 2) return '<span class="delta flat">—</span>';
  const cur = snapshots[snapshots.length - 1].total;
  const prev = snapshots[snapshots.length - 2].total;
  const diff = cur - prev;
  const cls = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
  const sign = diff > 0 ? '+' : '';
  return `<span class="delta ${cls}">${sign}${diff} desde a última</span>`;
}

function historyTable(snapshots) {
  const rows = [...snapshots]
    .reverse()
    .map(
      (s) => `<tr>
        <td>${fmtDateTime(s.timestamp)}</td>
        <td>${fmtNumber(s.total)}${s.totalCapped ? '+' : ''}</td>
        <td>${fmtNumber(s.image)}</td>
        <td>${fmtNumber(s.video)}</td>
      </tr>`
    )
    .join('');
  return `<div class="table-wrap history-table">
    <table>
      <thead><tr><th>Quando</th><th>Total ativos</th><th>Imagem</th><th>Vídeo</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

function renderProfiles(profiles) {
  if (!profiles.length) {
    profilesList.innerHTML =
      '<div class="empty">Nenhum perfil sendo acompanhado ainda.<br>Adicione um pelo ID acima ou pela aba “Pesquisa”.</div>';
    return;
  }

  // Ordena por quem mais escalou na última checagem.
  const withDelta = profiles.map((p) => {
    const s = p.snapshots || [];
    const diff = s.length >= 2 ? s[s.length - 1].total - s[s.length - 2].total : -Infinity;
    return { p, diff };
  });
  withDelta.sort((a, b) => b.diff - a.diff);

  profilesList.innerHTML = withDelta
    .map(({ p }) => {
      const snaps = p.snapshots || [];
      const last = snaps[snaps.length - 1];
      const total = last ? `${fmtNumber(last.total)}${last.totalCapped ? '+' : ''}` : '—';
      const image = last ? fmtNumber(last.image) : '—';
      const video = last ? fmtNumber(last.video) : '—';
      const checked = last ? fmtDateTime(last.timestamp) : 'nunca';
      return `<div class="profile-card">
        <div class="profile-top">
          <div>
            <div class="profile-name">${escapeHtml(p.pageName || p.pageId)} ${deltaBadge(snaps)}</div>
            <div class="profile-id">#${escapeHtml(p.pageId)} · países: ${escapeHtml(p.countries || 'BR')}</div>
          </div>
          <div class="row-actions">
            <button class="btn primary small refresh-btn" data-id="${escapeHtml(p.pageId)}">Atualizar</button>
            <button class="btn ghost small remove-btn" data-id="${escapeHtml(p.pageId)}">Remover</button>
          </div>
        </div>
        <div class="profile-metrics">
          <div class="metric"><div class="value">${total}</div><div class="label">anúncios ativos</div></div>
          <div class="metric"><div class="value">${image}</div><div class="label">imagem</div></div>
          <div class="metric"><div class="value">${video}</div><div class="label">vídeo</div></div>
          <div class="metric"><div class="value" style="font-size:0.95rem">${deltaText(snaps)}</div><div class="label">variação</div></div>
        </div>
        <div class="profile-id">Última checagem: ${checked}</div>
        ${snaps.length ? `<details class="history"><summary>Histórico (${snaps.length} checagem${snaps.length > 1 ? 's' : ''})</summary>${historyTable(snaps)}</details>` : ''}
      </div>`;
    })
    .join('');

  profilesList.querySelectorAll('.refresh-btn').forEach((btn) =>
    btn.addEventListener('click', () => refreshProfile(btn.dataset.id, btn))
  );
  profilesList.querySelectorAll('.remove-btn').forEach((btn) =>
    btn.addEventListener('click', () => removeProfile(btn.dataset.id))
  );
}

async function loadProfiles() {
  try {
    const resp = await fetch('/api/watchlist');
    const data = await resp.json();
    renderProfiles(data.profiles || []);
  } catch (err) {
    setStatus(scaledStatus, `Falha ao carregar perfis: ${err.message}`, 'error');
  }
}

async function refreshProfile(pageId, btn) {
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Checando…';
  }
  setStatus(scaledStatus, '');
  try {
    const resp = await fetch(`/api/watchlist/${encodeURIComponent(pageId)}/refresh`, { method: 'POST' });
    const data = await resp.json();
    if (!resp.ok) {
      setStatus(scaledStatus, data.error || 'Erro ao atualizar perfil.', 'error');
    }
  } catch (err) {
    setStatus(scaledStatus, `Falha: ${err.message}`, 'error');
  } finally {
    await loadProfiles();
  }
}

async function removeProfile(pageId) {
  if (!confirm('Remover este perfil da watchlist? O histórico será apagado.')) return;
  try {
    await fetch(`/api/watchlist/${encodeURIComponent(pageId)}`, { method: 'DELETE' });
    await loadProfiles();
  } catch (err) {
    setStatus(scaledStatus, `Falha ao remover: ${err.message}`, 'error');
  }
}

addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pageId = document.getElementById('profile-id').value.trim();
  if (!pageId) return;
  setStatus(scaledStatus, '');
  const ok = await addProfile({
    pageId,
    pageName: document.getElementById('profile-name').value.trim(),
    countries: document.getElementById('profile-countries').value.trim() || 'BR',
  });
  if (ok) {
    document.getElementById('profile-id').value = '';
    document.getElementById('profile-name').value = '';
    await loadProfiles();
  }
});

refreshAllBtn.addEventListener('click', async () => {
  refreshAllBtn.disabled = true;
  refreshAllBtn.textContent = 'Atualizando…';
  setStatus(scaledStatus, 'Atualizando todos os perfis, aguarde', 'loading');
  try {
    const resp = await fetch('/api/watchlist');
    const data = await resp.json();
    const profiles = data.profiles || [];
    for (const p of profiles) {
      await refreshProfile(p.pageId, null);
    }
    setStatus(scaledStatus, '');
  } catch (err) {
    setStatus(scaledStatus, `Falha: ${err.message}`, 'error');
  } finally {
    refreshAllBtn.disabled = false;
    refreshAllBtn.textContent = 'Atualizar todos';
  }
});

// Carrega perfis na primeira vez caso a aba já esteja ativa.
if (document.getElementById('tab-scaled').classList.contains('active')) {
  loadProfiles();
  loadScheduler();
}
