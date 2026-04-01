// ─────────────────────────────────────────────────────────────
//  Helius API — fetch all mpSOL token holders
// ─────────────────────────────────────────────────────────────

const MINT     = 'mPsoLV53uAGXnPJw63W91t2VDqCVZcU5rTh3PWzxnLr';
const DECIMALS = 9;
const LIMIT    = 1000;
const DELAY_MS = 300;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function fetchPage(apiKey, cursor) {
  const params = { limit: LIMIT, mint: MINT };
  if (cursor) params.cursor = cursor;

  const res = await fetch(`https://mainnet.helius-rpc.com/?api-key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 'mpsol', method: 'getTokenAccounts', params }),
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.error) throw new Error(`RPC ${json.error.code}: ${json.error.message}`);
  return json.result;
}

const PROMETHEUS = 'https://stats.metapool.app/api/datasources/proxy/2/api/v1/query';

async function promQuery(metric) {
  const res = await fetch(`${PROMETHEUS}?query=${metric}`);
  const json = await res.json();
  const val = parseFloat(json?.data?.result?.[0]?.value?.[1]);
  return isNaN(val) ? null : val;
}

export async function fetchMetaPoolMetrics() {
  try {
    const [mpsolSolPrice, solUsdPrice, tvlSol, apy15d] = await Promise.all([
      promQuery('mp_sol_mp_sol_sol_price'),
      promQuery('metapool_sol_price_usd'),
      promQuery('mp_sol_assets_sol_value'),
      promQuery('mp_sol_mp_sol_15_day_apy'),
    ]);

    const mpsolUsdPrice = (mpsolSolPrice && solUsdPrice) ? mpsolSolPrice * solUsdPrice : null;
    const tvlUsd = (tvlSol && solUsdPrice) ? tvlSol * solUsdPrice : null;

    return { mpsolUsdPrice, mpsolSolPrice, solUsdPrice, tvlSol, tvlUsd, apy15d };
  } catch {
    return { mpsolUsdPrice: null, mpsolSolPrice: null, solUsdPrice: null, tvlSol: null, tvlUsd: null, apy15d: null };
  }
}

export async function fetchAllHolders() {
  const apiKey = process.env.HELIUS_API_KEY;
  if (!apiKey) throw new Error('HELIUS_API_KEY no configurada');

  const allAccounts = [];
  let cursor;
  let page = 0;

  while (true) {
    page++;
    process.stdout.write(`\r  Página ${page} — ${allAccounts.length.toLocaleString()} accounts...`);
    const result = await fetchPage(apiKey, cursor);
    const accounts = result.token_accounts ?? [];
    allAccounts.push(...accounts);
    if (!result.cursor || accounts.length < LIMIT) break;
    cursor = result.cursor;
    await sleep(DELAY_MS);
  }
  process.stdout.write('\n');

  // Agregar por wallet
  const map = new Map();
  for (const acc of allAccounts) {
    const raw = BigInt(acc.amount ?? '0');
    map.set(acc.owner, (map.get(acc.owner) ?? 0n) + raw);
  }

  // Convertir y ordenar
  const holders = [...map.entries()]
    .map(([wallet, raw]) => ({ wallet, balance: Number(raw) / 10 ** DECIMALS }))
    .sort((a, b) => b.balance - a.balance)
    .map((h, i) => ({ rank: i + 1, ...h }));

  return holders;
}
