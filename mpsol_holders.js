// ─────────────────────────────────────────────────────────────
//  mpSOL Token Holders Extractor
//  Helius API — Node 18+ (fetch nativo)
// ─────────────────────────────────────────────────────────────
// Si usás Node 16 o menor, descomentá la línea siguiente y ejecutá:
//   npm install node-fetch
// const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));

import { writeFileSync } from 'fs';

const HELIUS_API_KEY = "63352217-0d1b-4f39-b544-f6bc0e6f7d5a"; // ← pegá tu API key acá
const MINT = "mPsoLV53uAGXnPJw63W91t2VDqCVZcU5rTh3PWzxnLr";
const DECIMALS = 9;
const PAGE_LIMIT = 1000;
const DELAY_MS = 300;

const HELIUS_URL = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

// ─── Helpers ──────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function formatNumber(n) {
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

// ─── Helius getTokenAccounts (paginado) ───────────────────────

async function fetchPage(cursor) {
  const params = {
    limit: PAGE_LIMIT,
    mint: MINT,
  };
  if (cursor) params.cursor = cursor;

  const res = await fetch(HELIUS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 'mpsol-holders',
      method: 'getTokenAccounts',
      params,
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  }

  const json = await res.json();

  if (json.error) {
    throw new Error(`RPC error ${json.error.code}: ${json.error.message}`);
  }

  return json.result; // { token_accounts: [...], cursor }
}

// ─── Agregar por owner (wallet) ───────────────────────────────

function aggregateHolders(accounts) {
  const map = new Map();

  for (const acc of accounts) {
    const owner = acc.owner;
    const raw = BigInt(acc.amount ?? '0');
    map.set(owner, (map.get(owner) ?? 0n) + raw);
  }

  return map;
}

// ─── Main ─────────────────────────────────────────────────────

async function main() {
  console.log('');
  console.log('━'.repeat(42));
  console.log('  mpSOL Token Holders Extractor');
  console.log(`  Mint: ${MINT}`);
  console.log('━'.repeat(42));

  if (HELIUS_API_KEY === 'TU_API_KEY_AQUI') {
    console.error('\n  ⛔  Reemplazá HELIUS_API_KEY en el script antes de ejecutar.\n');
    process.exit(1);
  }

  const allAccounts = [];
  let cursor = undefined;
  let page = 0;

  // ── Paginación ──
  while (true) {
    page++;
    process.stdout.write(`\r  Página ${page} — ${allAccounts.length.toLocaleString()} accounts leídas...`);

    const result = await fetchPage(cursor);
    const accounts = result.token_accounts ?? [];

    allAccounts.push(...accounts);

    if (!result.cursor || accounts.length < PAGE_LIMIT) break;

    cursor = result.cursor;
    await sleep(DELAY_MS);
  }

  console.log(''); // nueva línea tras el progreso

  // ── Agregar por wallet ──
  const holderMap = aggregateHolders(allAccounts);

  // ── Calcular supply total ──
  let totalRaw = 0n;
  for (const bal of holderMap.values()) totalRaw += bal;
  const totalSupply = Number(totalRaw) / 10 ** DECIMALS;

  // ── Ordenar por balance descendente ──
  const sorted = [...holderMap.entries()]
    .map(([wallet, raw]) => ({
      wallet,
      balance: Number(raw) / 10 ** DECIMALS,
    }))
    .sort((a, b) => b.balance - a.balance);

  // ── CSV ──
  const filename = `mpsol_holders_${today()}.csv`;
  const lines = ['rank,wallet,balance_mpsol,pct_supply'];

  sorted.forEach(({ wallet, balance }, i) => {
    const pct = totalSupply > 0 ? ((balance / totalSupply) * 100).toFixed(6) : '0';
    lines.push(`${i + 1},${wallet},${balance},${pct}`);
  });

  writeFileSync(filename, lines.join('\n'), 'utf8');

  // ── Resumen ──
  console.log(`  ✓ Total token accounts leídas: ${allAccounts.length.toLocaleString()}`);
  console.log(`  ✓ Wallets únicas (holders):    ${sorted.length.toLocaleString()}`);
  console.log(`  ✓ Archivo guardado: ${filename}`);

  // ── TOP 10 ──
  console.log('');
  console.log('  TOP 10 HOLDERS:');
  console.log(`  ${'rank'.padEnd(5)} | ${'wallet'.padEnd(44)} | ${'balance mpSOL'.padEnd(16)} | % supply`);
  console.log(`  ${'-'.repeat(5)}-+-${'-'.repeat(44)}-+-${'-'.repeat(16)}-+-${'-'.repeat(10)}`);

  sorted.slice(0, 10).forEach(({ wallet, balance }, i) => {
    const pct = totalSupply > 0 ? ((balance / totalSupply) * 100).toFixed(4) : '0';
    console.log(
      `  ${String(i + 1).padEnd(5)} | ${wallet.padEnd(44)} | ${formatNumber(balance).padEnd(16)} | ${pct}%`
    );
  });

  console.log('');
}

main().catch(err => {
  console.error('\n  ⛔  Error:', err.message);
  process.exit(1);
});
