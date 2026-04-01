// ─────────────────────────────────────────────────────────────
//  mpSOL Dashboard Generator
//  Lee el CSV más reciente y genera dashboard.html
// ─────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { execSync } from 'child_process';

// ── Encontrar el CSV más reciente ──────────────────────────────
const files = readdirSync('.').filter(f => f.startsWith('mpsol_holders_') && f.endsWith('.csv'));
if (files.length === 0) {
  console.error('⛔  No se encontró ningún archivo mpsol_holders_*.csv. Ejecutá primero mpsol_holders.js');
  process.exit(1);
}
const csvFile = files.sort().at(-1);
console.log(`  Leyendo: ${csvFile}`);

// ── Parsear CSV ────────────────────────────────────────────────
const rows = readFileSync(csvFile, 'utf8').trim().split('\n').slice(1).map(line => {
  const [rank, wallet, balance_mpsol, pct_supply] = line.split(',');
  return {
    rank: Number(rank),
    wallet,
    balance: parseFloat(balance_mpsol),
    pct: parseFloat(pct_supply),
  };
});

// ── Métricas ───────────────────────────────────────────────────
const totalHolders = rows.length;
const totalSupply = rows.reduce((s, r) => s + r.balance, 0);

const top10pct   = rows.slice(0, 10).reduce((s, r) => s + r.pct, 0);
const top50pct   = rows.slice(0, 50).reduce((s, r) => s + r.pct, 0);
const top100pct  = rows.slice(0, 100).reduce((s, r) => s + r.pct, 0);

// Distribución por rangos
const ranges = [
  { label: '> 1000 mpSOL',  min: 1000,  max: Infinity },
  { label: '100–1000',       min: 100,   max: 1000 },
  { label: '10–100',         min: 10,    max: 100 },
  { label: '1–10',           min: 1,     max: 10 },
  { label: '< 1 mpSOL',     min: 0,     max: 1 },
];
const distData = ranges.map(r => ({
  label: r.label,
  count: rows.filter(h => h.balance >= r.min && h.balance < r.max).length,
}));

// ── Data para gráficos ─────────────────────────────────────────
const top20 = rows.slice(0, 20);

// ── Tabla HTML (todos los holders, con paginación JS) ──────────
const tableRows = rows.map(r => `
  <tr>
    <td class="rank">${r.rank}</td>
    <td class="wallet">${r.wallet.slice(0,6)}...${r.wallet.slice(-4)}<span class="full-wallet" style="display:none">${r.wallet}</span></td>
    <td class="num">${r.balance.toLocaleString('en-US', {maximumFractionDigits: 4})}</td>
    <td class="num">${r.pct.toFixed(4)}%</td>
    <td>
      <div class="bar-wrap"><div class="bar" style="width:${Math.min(r.pct * 5, 100)}%"></div></div>
    </td>
  </tr>`).join('');

// ── HTML ───────────────────────────────────────────────────────
const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>mpSOL Holders Dashboard</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"><\/script>
<style>
  :root {
    --bg: #0f1117;
    --card: #1a1d27;
    --border: #2a2d3e;
    --accent: #7c3aed;
    --accent2: #06b6d4;
    --text: #e2e8f0;
    --muted: #64748b;
    --green: #10b981;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: var(--bg); color: var(--text); font-family: 'Inter', system-ui, sans-serif; padding: 24px; }
  h1 { font-size: 1.5rem; font-weight: 700; }
  h2 { font-size: 1rem; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; margin-bottom: 16px; }
  .header { display: flex; align-items: center; gap: 12px; margin-bottom: 32px; }
  .badge { background: var(--accent); color: white; font-size: .7rem; padding: 3px 10px; border-radius: 999px; font-weight: 600; }
  .mint { font-size: .75rem; color: var(--muted); margin-top: 4px; font-family: monospace; }
  .csv-name { font-size: .75rem; color: var(--muted); }

  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 32px; }
  .stat { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 20px; }
  .stat .label { font-size: .75rem; color: var(--muted); margin-bottom: 6px; }
  .stat .value { font-size: 1.6rem; font-weight: 700; }
  .stat .sub { font-size: .75rem; color: var(--muted); margin-top: 4px; }

  .charts { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; margin-bottom: 32px; }
  @media (max-width: 800px) { .charts { grid-template-columns: 1fr; } }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 20px; }
  .chart-wrap { position: relative; height: 260px; }

  .concentration { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 32px; }
  .con-card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 16px; text-align: center; }
  .con-card .val { font-size: 1.8rem; font-weight: 700; color: var(--accent2); }
  .con-card .lbl { font-size: .75rem; color: var(--muted); margin-top: 4px; }

  /* Table */
  .table-card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 20px; }
  .table-controls { display: flex; gap: 12px; align-items: center; margin-bottom: 16px; flex-wrap: wrap; }
  .search-input { background: var(--bg); border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 8px 12px; font-size: .85rem; flex: 1; min-width: 200px; }
  .search-input:focus { outline: none; border-color: var(--accent); }
  .page-info { font-size: .8rem; color: var(--muted); margin-left: auto; }
  .btn { background: var(--border); border: none; color: var(--text); border-radius: 6px; padding: 6px 14px; cursor: pointer; font-size: .8rem; }
  .btn:hover { background: var(--accent); }
  .btn:disabled { opacity: .3; cursor: default; }

  table { width: 100%; border-collapse: collapse; font-size: .85rem; }
  th { text-align: left; color: var(--muted); font-weight: 500; padding: 8px 12px; border-bottom: 1px solid var(--border); }
  td { padding: 10px 12px; border-bottom: 1px solid #1e2130; vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: #1e2130; }
  .rank { color: var(--muted); font-size: .8rem; }
  .wallet { font-family: monospace; font-size: .8rem; cursor: pointer; }
  .wallet:hover { color: var(--accent2); }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .bar-wrap { background: var(--border); border-radius: 4px; height: 6px; min-width: 60px; }
  .bar { background: linear-gradient(90deg, var(--accent), var(--accent2)); border-radius: 4px; height: 6px; transition: width .3s; }

  .copied { position: fixed; bottom: 20px; right: 20px; background: var(--green); color: white; padding: 8px 16px; border-radius: 8px; font-size: .8rem; opacity: 0; transition: opacity .3s; }
  .copied.show { opacity: 1; }
</style>
</head>
<body>

<div class="header">
  <div>
    <div style="display:flex;align-items:center;gap:10px">
      <h1>mpSOL Holders Dashboard</h1>
      <span class="badge">Solana</span>
    </div>
    <div class="mint">Mint: mPsoLV53uAGXnPJw63W91t2VDqCVZcU5rTh3PWzxnLr</div>
    <div class="mint" style="margin-top:2px">Fuente: ${csvFile}</div>
  </div>
</div>

<!-- Stats -->
<div class="stats">
  <div class="stat">
    <div class="label">Total Holders</div>
    <div class="value">${totalHolders.toLocaleString('en-US')}</div>
    <div class="sub">wallets únicas</div>
  </div>
  <div class="stat">
    <div class="label">Supply Circulante</div>
    <div class="value">${totalSupply.toLocaleString('en-US', {maximumFractionDigits: 0})}</div>
    <div class="sub">mpSOL</div>
  </div>
  <div class="stat">
    <div class="label">Mayor Holder</div>
    <div class="value">${rows[0]?.balance.toLocaleString('en-US', {maximumFractionDigits: 0})}</div>
    <div class="sub">${rows[0]?.pct.toFixed(2)}% del supply</div>
  </div>
  <div class="stat">
    <div class="label">Balance Promedio</div>
    <div class="value">${(totalSupply / totalHolders).toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">mpSOL por holder</div>
  </div>
  <div class="stat">
    <div class="label">Balance Mediana</div>
    <div class="value">${rows[Math.floor(totalHolders / 2)]?.balance.toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">holder #${Math.floor(totalHolders / 2)}</div>
  </div>
</div>

<!-- Concentración -->
<div class="concentration">
  <div class="con-card">
    <div class="val">${top10pct.toFixed(1)}%</div>
    <div class="lbl">TOP 10 holders</div>
  </div>
  <div class="con-card">
    <div class="val">${top50pct.toFixed(1)}%</div>
    <div class="lbl">TOP 50 holders</div>
  </div>
  <div class="con-card">
    <div class="val">${top100pct.toFixed(1)}%</div>
    <div class="lbl">TOP 100 holders</div>
  </div>
</div>

<!-- Charts -->
<div class="charts">
  <div class="card">
    <h2>Top 20 Holders — Balance mpSOL</h2>
    <div class="chart-wrap">
      <canvas id="barChart"></canvas>
    </div>
  </div>
  <div class="card">
    <h2>Distribución por Rango</h2>
    <div class="chart-wrap">
      <canvas id="doughnutChart"></canvas>
    </div>
  </div>
</div>

<!-- Tabla -->
<div class="table-card">
  <h2>Todos los Holders</h2>
  <div class="table-controls">
    <input class="search-input" id="search" placeholder="Buscar wallet..." oninput="filterTable()">
    <button class="btn" id="btnPrev" onclick="changePage(-1)">← Anterior</button>
    <button class="btn" id="btnNext" onclick="changePage(1)">Siguiente →</button>
    <span class="page-info" id="pageInfo"></span>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Wallet</th>
        <th style="text-align:right">Balance mpSOL</th>
        <th style="text-align:right">% Supply</th>
        <th>Distribución</th>
      </tr>
    </thead>
    <tbody id="tableBody">${tableRows}</tbody>
  </table>
</div>

<div class="copied" id="copied">Copiado!</div>

<script>
// ── Chart: Top 20 barras ──
const top20labels = ${JSON.stringify(top20.map(r => r.wallet.slice(0,6)+'...'+r.wallet.slice(-4)))};
const top20data   = ${JSON.stringify(top20.map(r => r.balance))};

new Chart(document.getElementById('barChart'), {
  type: 'bar',
  data: {
    labels: top20labels,
    datasets: [{
      label: 'mpSOL',
      data: top20data,
      backgroundColor: top20data.map((_, i) => \`hsl(\${260 + i * 6}, 70%, \${60 - i}%)\`),
      borderRadius: 6,
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#1e2130' } },
      y: { ticks: { color: '#64748b' }, grid: { color: '#1e2130' } },
    }
  }
});

// ── Chart: Doughnut distribución ──
const distLabels = ${JSON.stringify(distData.map(d => d.label))};
const distCounts = ${JSON.stringify(distData.map(d => d.count))};

new Chart(document.getElementById('doughnutChart'), {
  type: 'doughnut',
  data: {
    labels: distLabels,
    datasets: [{
      data: distCounts,
      backgroundColor: ['#7c3aed','#06b6d4','#10b981','#f59e0b','#ef4444'],
      borderWidth: 2,
      borderColor: '#1a1d27',
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 }, padding: 12 } }
    }
  }
});

// ── Tabla con paginación y búsqueda ──
const allRows = Array.from(document.querySelectorAll('#tableBody tr'));
let filtered = [...allRows];
let currentPage = 1;
const perPage = 50;

function filterTable() {
  const q = document.getElementById('search').value.toLowerCase();
  filtered = allRows.filter(tr => {
    const full = tr.querySelector('.full-wallet')?.textContent.toLowerCase() ?? '';
    const wallet = tr.querySelector('.wallet')?.textContent.toLowerCase() ?? '';
    return full.includes(q) || wallet.includes(q);
  });
  currentPage = 1;
  renderPage();
}

function renderPage() {
  const start = (currentPage - 1) * perPage;
  const end = start + perPage;
  allRows.forEach(tr => tr.style.display = 'none');
  filtered.slice(start, end).forEach(tr => tr.style.display = '');
  const total = Math.ceil(filtered.length / perPage);
  document.getElementById('pageInfo').textContent =
    \`Página \${currentPage} de \${total} — \${filtered.length} resultados\`;
  document.getElementById('btnPrev').disabled = currentPage === 1;
  document.getElementById('btnNext').disabled = currentPage >= total;
}

function changePage(dir) {
  const total = Math.ceil(filtered.length / perPage);
  currentPage = Math.max(1, Math.min(total, currentPage + dir));
  renderPage();
}

// Click en wallet → copiar al clipboard
document.querySelectorAll('.wallet').forEach(td => {
  td.addEventListener('click', () => {
    const full = td.querySelector('.full-wallet')?.textContent ?? td.textContent;
    navigator.clipboard.writeText(full.trim());
    const el = document.getElementById('copied');
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1500);
  });
});

renderPage();
<\/script>
</body>
</html>`;

writeFileSync('dashboard.html', html, 'utf8');
console.log('  ✓ dashboard.html generado');

// Abrir en el browser
try {
  execSync('open dashboard.html');
  console.log('  ✓ Abriendo en el browser...\n');
} catch {
  console.log('  → Abrí manualmente: dashboard.html\n');
}
