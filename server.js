// ─────────────────────────────────────────────────────────────
//  mpSOL Holders Dashboard — Web Server
//  Railway: set HELIUS_API_KEY as env variable
// ─────────────────────────────────────────────────────────────

import http from 'http';
import { generateHTML } from './lib/dashboard.js';
import { fetchAllHolders, fetchMetaPoolMetrics } from './lib/fetcher.js';

const PORT = process.env.PORT || 3000;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = { html: null, ts: 0 };

async function getHTML(force = false) {
  const age = Date.now() - cache.ts;
  if (!force && cache.html && age < CACHE_TTL_MS) return cache.html;

  console.log('  Fetching holders from Helius...');
  const [holders, metrics] = await Promise.all([fetchAllHolders(), fetchMetaPoolMetrics()]);
  console.log(`  ✓ ${holders.length} holders — mpSOL $${metrics.mpsolUsdPrice?.toFixed(2) ?? 'N/A'} — APY ${metrics.apy15d ?? 'N/A'}%`);
  cache.html = generateHTML(holders, metrics);
  cache.ts = Date.now();
  return cache.html;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost`);

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, cached: !!cache.html, age_min: Math.round((Date.now() - cache.ts) / 60000) }));
    return;
  }

  if (url.pathname === '/refresh') {
    try {
      await getHTML(true);
      res.writeHead(302, { Location: '/' });
      res.end();
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Error: ' + e.message);
    }
    return;
  }

  if (url.pathname === '/') {
    try {
      const html = await getHTML();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Error al obtener datos: ' + e.message);
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`\n  ✓ mpSOL Dashboard corriendo en http://localhost:${PORT}\n`);
  // Pre-calentar el caché al arrancar
  getHTML().catch(e => console.error('  ⛔ Error inicial:', e.message));
});
