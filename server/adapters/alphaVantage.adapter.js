const BASE_URL = 'https://www.alphavantage.co/query';

// Fallback only — Alpha Vantage's free tier (5 req/min, 25 req/day) can't cover
// history/fundamentals/search at any real usage volume, so it's scoped to the one
// thing that actually needs a safety net: current price for the portfolio summary.
async function getCurrentPrice(ticker) {
  const symbol = ticker.replace(/\.(NS|BO)$/, ''); // Alpha Vantage doesn't use Yahoo's exchange suffixes
  const url = `${BASE_URL}?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${process.env.ALPHA_VANTAGE_KEY}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Alpha Vantage request failed: ${res.status}`);

  const data = await res.json();
  const quote = data['Global Quote'];
  if (!quote || !quote['05. price']) {
    throw new Error(`No Alpha Vantage quote returned for ${ticker}`);
  }

  return {
    price: parseFloat(quote['05. price']),
    change: parseFloat(quote['09. change']),
    changePercent: parseFloat(quote['10. change percent']),
    currency: 'INR',
  };
}

module.exports = { getCurrentPrice };
