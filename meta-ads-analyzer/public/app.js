const form = document.getElementById('search-form');
const submitBtn = document.getElementById('submit-btn');
const statusEl = document.getElementById('status');
const resultsEl = document.getElementById('results');
const summaryEl = document.getElementById('summary');
const topTableBody = document.querySelector('#top-table tbody');
const groupsTableBody = document.querySelector('#groups-table tbody');

function formatNumber(n) {
  if (n === null || n === undefined) return '—';
  return new Intl.NumberFormat('pt-BR').format(n);
}

function formatCurrency(n, currency) {
  if (n === null || n === undefined) return '—';
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency || 'USD' }).format(n);
  } catch {
    return formatNumber(n);
  }
}

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR').format(new Date(iso));
  } catch {
    return iso;
  }
}

function truncate(text, max = 140) {
  if (!text) return '(sem texto)';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function setStatus(message, isError = false) {
  statusEl.hidden = !message;
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

function renderTopAds(ads) {
  topTableBody.innerHTML = '';
  if (!ads.length) {
    topTableBody.innerHTML = '<tr><td colspan="6">Nenhum dado de impressões disponível para esta busca. A Meta só retorna faixas de impressões para anúncios políticos/de interesse público ou exibidos na União Europeia.</td></tr>';
    return;
  }
  for (const ad of ads) {
    const impressions = ad.impressionsUpper != null
      ? `${formatNumber(ad.impressionsLower)} – ${formatNumber(ad.impressionsUpper)}`
      : formatNumber(ad.impressionsLower);
    const spend = ad.spendUpper != null
      ? `${formatCurrency(ad.spendLower, ad.currency)} – ${formatCurrency(ad.spendUpper, ad.currency)}`
      : formatCurrency(ad.spendLower, ad.currency);

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${ad.pageName || '—'}</td>
      <td>${truncate(ad.text)}</td>
      <td>${impressions}</td>
      <td>${spend}</td>
      <td>${formatDate(ad.startDate)}</td>
      <td>${ad.snapshotUrl ? `<a href="${ad.snapshotUrl}" target="_blank" rel="noopener">ver</a>` : ''}</td>
    `;
    topTableBody.appendChild(tr);
  }
}

function renderGroups(groups) {
  groupsTableBody.innerHTML = '';
  if (!groups.length) {
    groupsTableBody.innerHTML = '<tr><td colspan="5">Nenhum criativo apareceu em mais de um anúncio nesta busca.</td></tr>';
    return;
  }
  for (const g of groups) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${truncate(g.text)}</td>
      <td>${g.adCount}</td>
      <td>${truncate(g.pages.join(', '), 100)}</td>
      <td>${g.totalImpressions !== null ? formatNumber(g.totalImpressions) : '—'}</td>
      <td>${g.snapshotUrl ? `<a href="${g.snapshotUrl}" target="_blank" rel="noopener">ver exemplo</a>` : ''}</td>
    `;
    groupsTableBody.appendChild(tr);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const keywords = document.getElementById('keywords').value.trim();
  if (!keywords) return;

  const countries = document.getElementById('countries').value.trim() || 'BR';
  const mediaType = document.getElementById('mediaType').value;
  const adType = document.getElementById('adType').value;
  const activeStatus = document.getElementById('activeStatus').value;
  const maxPages = document.getElementById('maxPages').value || '3';

  const query = new URLSearchParams({
    q: keywords,
    countries,
    mediaType,
    adType,
    activeStatus,
    maxPages,
  });

  submitBtn.disabled = true;
  resultsEl.hidden = true;
  setStatus('Buscando anúncios na Meta Ad Library…');

  try {
    const resp = await fetch(`/api/search?${query.toString()}`);
    const data = await resp.json();

    if (!resp.ok) {
      setStatus(data.error || 'Erro ao buscar anúncios.', true);
      return;
    }

    setStatus('');
    summaryEl.textContent = `${data.totalAdsFetched} anúncios encontrados (${data.pagesFetched} página(s) buscada(s)).` +
      (data.impressionsAvailable ? '' : ' Faixas de impressões/gasto não disponíveis para esta combinação de filtros.');

    renderTopAds(data.topByImpressions);
    renderGroups(data.groups);
    resultsEl.hidden = false;
  } catch (err) {
    setStatus(`Falha na requisição: ${err.message}`, true);
  } finally {
    submitBtn.disabled = false;
  }
});
