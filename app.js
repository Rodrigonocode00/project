// ===== State =====
const STORAGE_KEY = 'stockTracker.v1';

const state = {
    portfolios: {},        // { [id]: { id, name, transactions: [] } }
    activePortfolioId: null,
    prices: {},            // { TICKER: { price, date, time } }
    lastUpdate: null,
};

function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function load() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        Object.assign(state, data);
    } catch (e) {
        console.warn('Falha a carregar estado:', e);
    }
}

function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
        portfolios: state.portfolios,
        activePortfolioId: state.activePortfolioId,
        prices: state.prices,
        lastUpdate: state.lastUpdate,
    }));
}

function ensureInitialPortfolio() {
    if (Object.keys(state.portfolios).length === 0) {
        const id = uid();
        state.portfolios[id] = { id, name: 'Principal', transactions: [] };
        state.activePortfolioId = id;
    }
    if (!state.portfolios[state.activePortfolioId]) {
        state.activePortfolioId = Object.keys(state.portfolios)[0];
    }
}

function getActivePortfolio() {
    return state.portfolios[state.activePortfolioId];
}

// ===== Computações =====
// Calcula posições agregadas a partir do histórico de transações.
// Vendas reduzem a quantidade ao preço médio de compra, mantendo o cost basis proporcional.
function computePositions(transactions) {
    const positions = {};
    const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
    for (const tx of sorted) {
        const t = tx.ticker.toUpperCase();
        if (!positions[t]) positions[t] = { ticker: t, quantity: 0, costBasis: 0, realizedPL: 0 };
        const p = positions[t];
        if (tx.type === 'BUY') {
            p.quantity += tx.quantity;
            p.costBasis += tx.quantity * tx.price;
        } else {
            const avgPrice = p.quantity > 0 ? p.costBasis / p.quantity : 0;
            const sellQty = Math.min(tx.quantity, p.quantity);
            p.realizedPL += sellQty * (tx.price - avgPrice);
            p.costBasis -= sellQty * avgPrice;
            p.quantity -= sellQty;
            if (p.quantity < 1e-9) {
                p.quantity = 0;
                p.costBasis = 0;
            }
        }
    }
    return Object.values(positions).filter(p => p.quantity > 0);
}

function fmtMoney(v) {
    const sign = v < 0 ? '-' : '';
    return `${sign}€${Math.abs(v).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtPct(v) {
    return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
}

function fmtQty(v) {
    return v.toLocaleString('pt-PT', { maximumFractionDigits: 6 });
}

// ===== Render =====
function renderPortfolioSelect() {
    const sel = document.getElementById('portfolio-select');
    sel.innerHTML = '';
    for (const p of Object.values(state.portfolios)) {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name;
        if (p.id === state.activePortfolioId) opt.selected = true;
        sel.appendChild(opt);
    }
}

function renderSummary(positions) {
    let invested = 0, market = 0;
    for (const p of positions) {
        invested += p.costBasis;
        const price = state.prices[p.ticker]?.price;
        if (price) market += p.quantity * price;
    }
    const pl = market - invested;
    const ret = invested > 0 ? (pl / invested) * 100 : 0;

    document.getElementById('market-value').textContent = fmtMoney(market);
    document.getElementById('invested-value').textContent = fmtMoney(invested);
    const plEl = document.getElementById('total-pl');
    plEl.textContent = fmtMoney(pl);
    plEl.className = 'stat-value ' + (pl >= 0 ? 'positive' : 'negative');
    const retEl = document.getElementById('total-return');
    retEl.textContent = fmtPct(ret);
    retEl.className = 'stat-value ' + (ret >= 0 ? 'positive' : 'negative');

    const lu = document.getElementById('last-update');
    lu.textContent = state.lastUpdate ? `Atualizado: ${new Date(state.lastUpdate).toLocaleString('pt-PT')}` : '';
}

function renderPositions(positions) {
    const tbody = document.getElementById('positions-tbody');
    const empty = document.getElementById('no-positions');
    tbody.innerHTML = '';
    if (positions.length === 0) {
        empty.classList.remove('hidden');
        return;
    }
    empty.classList.add('hidden');

    for (const p of positions) {
        const avg = p.costBasis / p.quantity;
        const priceData = state.prices[p.ticker];
        const price = priceData?.price;
        const value = price ? p.quantity * price : null;
        const pl = value !== null ? value - p.costBasis : null;
        const plPct = pl !== null && p.costBasis > 0 ? (pl / p.costBasis) * 100 : null;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="ticker">${p.ticker}</td>
            <td>${fmtQty(p.quantity)}</td>
            <td>${fmtMoney(avg)}</td>
            <td>${price ? fmtMoney(price) : '<span class="muted">—</span>'}</td>
            <td>${value !== null ? fmtMoney(value) : '<span class="muted">—</span>'}</td>
            <td class="${pl === null ? '' : pl >= 0 ? 'positive' : 'negative'}">${pl !== null ? fmtMoney(pl) : '<span class="muted">—</span>'}</td>
            <td class="${plPct === null ? '' : plPct >= 0 ? 'positive' : 'negative'}">${plPct !== null ? fmtPct(plPct) : '<span class="muted">—</span>'}</td>
        `;
        tbody.appendChild(tr);
    }
}

function renderTransactions() {
    const tbody = document.getElementById('transactions-tbody');
    const empty = document.getElementById('no-transactions');
    const portfolio = getActivePortfolio();
    tbody.innerHTML = '';
    if (!portfolio || portfolio.transactions.length === 0) {
        empty.classList.remove('hidden');
        return;
    }
    empty.classList.add('hidden');

    const sorted = [...portfolio.transactions].sort((a, b) => b.date.localeCompare(a.date));
    for (const tx of sorted) {
        const tr = document.createElement('tr');
        const total = tx.quantity * tx.price;
        tr.innerHTML = `
            <td>${tx.date}</td>
            <td class="${tx.type === 'BUY' ? 'tx-type-buy' : 'tx-type-sell'}">${tx.type === 'BUY' ? 'Compra' : 'Venda'}</td>
            <td class="ticker">${tx.ticker}</td>
            <td>${fmtQty(tx.quantity)}</td>
            <td>${fmtMoney(tx.price)}</td>
            <td>${fmtMoney(total)}</td>
            <td><button class="delete-tx" data-id="${tx.id}" title="Eliminar">×</button></td>
        `;
        tbody.appendChild(tr);
    }

    tbody.querySelectorAll('.delete-tx').forEach(btn => {
        btn.addEventListener('click', () => deleteTransaction(btn.dataset.id));
    });
}

function render() {
    renderPortfolioSelect();
    const portfolio = getActivePortfolio();
    const positions = portfolio ? computePositions(portfolio.transactions) : [];
    renderSummary(positions);
    renderPositions(positions);
    renderTransactions();
}

// ===== Ações =====
async function refreshPrices() {
    const portfolio = getActivePortfolio();
    if (!portfolio) return;
    const tickers = [...new Set(portfolio.transactions.map(t => t.ticker.toUpperCase()))];
    if (tickers.length === 0) return;

    const btn = document.getElementById('refresh-prices');
    btn.disabled = true;
    btn.textContent = '⏳ A atualizar...';

    try {
        const results = await fetchQuotes(tickers);
        for (const [ticker, data] of Object.entries(results)) {
            if (!data.error) state.prices[ticker] = data;
        }
        state.lastUpdate = Date.now();
        save();
        render();
        const failed = Object.entries(results).filter(([, d]) => d.error).map(([t]) => t);
        if (failed.length) {
            alert(`Não foi possível obter preço para: ${failed.join(', ')}`);
        }
    } catch (e) {
        alert(`Erro ao obter preços: ${e.message}`);
    } finally {
        btn.disabled = false;
        btn.textContent = '🔄 Atualizar preços';
    }
}

function deleteTransaction(id) {
    const portfolio = getActivePortfolio();
    if (!portfolio) return;
    if (!confirm('Eliminar esta transação?')) return;
    portfolio.transactions = portfolio.transactions.filter(t => t.id !== id);
    save();
    render();
}

// ===== Modal: transações =====
function openTxModal() {
    document.getElementById('tx-type').value = 'BUY';
    document.getElementById('tx-date').value = new Date().toISOString().slice(0, 10);
    document.getElementById('tx-ticker').value = '';
    document.getElementById('tx-quantity').value = '';
    document.getElementById('tx-price').value = '';
    document.getElementById('tx-error').classList.add('hidden');
    updateTxPreview();
    document.getElementById('tx-modal').classList.remove('hidden');
    document.getElementById('tx-ticker').focus();
}

function closeTxModal() {
    document.getElementById('tx-modal').classList.add('hidden');
}

function updateTxPreview() {
    const q = parseFloat(document.getElementById('tx-quantity').value) || 0;
    const p = parseFloat(document.getElementById('tx-price').value) || 0;
    document.getElementById('tx-total-preview').textContent = fmtMoney(q * p);
}

async function fetchPriceForModal() {
    const ticker = document.getElementById('tx-ticker').value.trim();
    const errEl = document.getElementById('tx-error');
    errEl.classList.add('hidden');
    if (!ticker) {
        errEl.textContent = 'Insere um ticker primeiro';
        errEl.classList.remove('hidden');
        return;
    }
    const btn = document.getElementById('tx-fetch-price');
    btn.disabled = true;
    btn.textContent = 'A obter...';
    try {
        const q = await fetchQuote(ticker);
        document.getElementById('tx-price').value = q.price.toFixed(2);
        updateTxPreview();
    } catch (e) {
        errEl.textContent = e.message;
        errEl.classList.remove('hidden');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Obter preço atual';
    }
}

function saveTx() {
    const errEl = document.getElementById('tx-error');
    errEl.classList.add('hidden');

    const type = document.getElementById('tx-type').value;
    const date = document.getElementById('tx-date').value;
    const ticker = document.getElementById('tx-ticker').value.trim().toUpperCase();
    const quantity = parseFloat(document.getElementById('tx-quantity').value);
    const price = parseFloat(document.getElementById('tx-price').value);

    if (!date || !ticker || !(quantity > 0) || !(price > 0)) {
        errEl.textContent = 'Preenche todos os campos com valores válidos.';
        errEl.classList.remove('hidden');
        return;
    }

    const portfolio = getActivePortfolio();
    if (type === 'SELL') {
        const positions = computePositions(portfolio.transactions);
        const pos = positions.find(p => p.ticker === ticker);
        if (!pos || pos.quantity < quantity) {
            errEl.textContent = `Não tens ${quantity} de ${ticker} para vender (disponível: ${pos ? fmtQty(pos.quantity) : 0}).`;
            errEl.classList.remove('hidden');
            return;
        }
    }

    portfolio.transactions.push({ id: uid(), type, date, ticker, quantity, price });
    save();
    closeTxModal();
    render();
}

// ===== Modal: nome do portefólio =====
let nameModalMode = 'new'; // 'new' | 'rename'

function openNameModal(mode) {
    nameModalMode = mode;
    const title = document.getElementById('name-modal-title');
    const input = document.getElementById('portfolio-name-input');
    if (mode === 'new') {
        title.textContent = 'Novo Portefólio';
        input.value = '';
    } else {
        title.textContent = 'Renomear Portefólio';
        input.value = getActivePortfolio()?.name || '';
    }
    document.getElementById('name-modal').classList.remove('hidden');
    input.focus();
    input.select();
}

function closeNameModal() {
    document.getElementById('name-modal').classList.add('hidden');
}

function savePortfolioName() {
    const name = document.getElementById('portfolio-name-input').value.trim();
    if (!name) return;
    if (nameModalMode === 'new') {
        const id = uid();
        state.portfolios[id] = { id, name, transactions: [] };
        state.activePortfolioId = id;
    } else {
        getActivePortfolio().name = name;
    }
    save();
    closeNameModal();
    render();
}

function deletePortfolio() {
    const portfolio = getActivePortfolio();
    if (!portfolio) return;
    const ids = Object.keys(state.portfolios);
    if (ids.length === 1) {
        alert('Tens que ter pelo menos um portefólio.');
        return;
    }
    if (!confirm(`Eliminar o portefólio "${portfolio.name}" e todas as suas transações?`)) return;
    delete state.portfolios[portfolio.id];
    state.activePortfolioId = Object.keys(state.portfolios)[0];
    save();
    render();
}

// ===== Init =====
function attachEvents() {
    document.getElementById('portfolio-select').addEventListener('change', (e) => {
        state.activePortfolioId = e.target.value;
        save();
        render();
    });
    document.getElementById('new-portfolio').addEventListener('click', () => openNameModal('new'));
    document.getElementById('rename-portfolio').addEventListener('click', () => openNameModal('rename'));
    document.getElementById('delete-portfolio').addEventListener('click', deletePortfolio);

    document.getElementById('refresh-prices').addEventListener('click', refreshPrices);
    document.getElementById('add-transaction').addEventListener('click', openTxModal);

    document.getElementById('tx-cancel').addEventListener('click', closeTxModal);
    document.getElementById('tx-save').addEventListener('click', saveTx);
    document.getElementById('tx-fetch-price').addEventListener('click', fetchPriceForModal);
    document.getElementById('tx-quantity').addEventListener('input', updateTxPreview);
    document.getElementById('tx-price').addEventListener('input', updateTxPreview);

    document.getElementById('name-cancel').addEventListener('click', closeNameModal);
    document.getElementById('name-save').addEventListener('click', savePortfolioName);
    document.getElementById('portfolio-name-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') savePortfolioName();
    });

    document.querySelectorAll('.modal').forEach(m => {
        m.addEventListener('click', (e) => {
            if (e.target === m) m.classList.add('hidden');
        });
    });
}

function init() {
    load();
    ensureInitialPortfolio();
    attachEvents();
    render();
}

init();
