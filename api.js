// Stooq quote fetcher. Stooq serves CSV with permissive CORS for browser fetches.
// Ticker rules:
//   - "AAPL"     -> "aapl.us"
//   - "VWCE.DE"  -> "vwce.de" (already has market suffix)
//   - "BRK-B"    -> "brk-b.us"

const STOOQ_URL = 'https://stooq.com/q/l/';

function normalizeTicker(ticker) {
    const t = ticker.trim().toLowerCase();
    if (!t) return '';
    return t.includes('.') ? t : `${t}.us`;
}

async function fetchQuote(ticker) {
    const symbol = normalizeTicker(ticker);
    const url = `${STOOQ_URL}?s=${encodeURIComponent(symbol)}&f=sd2t2ohlcv&h&e=csv`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const lines = text.trim().split('\n');
    if (lines.length < 2) throw new Error('Resposta inválida');
    const headers = lines[0].split(',');
    const values = lines[1].split(',');
    const row = Object.fromEntries(headers.map((h, i) => [h.trim(), values[i]]));
    const close = parseFloat(row.Close);
    if (!isFinite(close) || close <= 0) {
        throw new Error(`Ticker "${ticker}" não encontrado`);
    }
    return {
        symbol: row.Symbol || symbol,
        price: close,
        date: row.Date,
        time: row.Time,
    };
}

async function fetchQuotes(tickers) {
    const results = {};
    await Promise.all(tickers.map(async (t) => {
        try {
            results[t] = await fetchQuote(t);
        } catch (e) {
            results[t] = { error: e.message };
        }
    }));
    return results;
}
