// ─────────────────────────────────────────────────────────────
//  HTML Dashboard Generator
// ─────────────────────────────────────────────────────────────

export function generateHTML(holders) {
  const totalHolders = holders.length;
  const totalSupply  = holders.reduce((s, h) => s + h.balance, 0);

  const withPct = holders.map(h => ({
    ...h,
    pct: totalSupply > 0 ? (h.balance / totalSupply) * 100 : 0,
  }));

  const top10pct  = withPct.slice(0, 10).reduce((s, h) => s + h.pct, 0);
  const top50pct  = withPct.slice(0, 50).reduce((s, h) => s + h.pct, 0);
  const top100pct = withPct.slice(0, 100).reduce((s, h) => s + h.pct, 0);

  const ranges = [
    { label: '> 1000 mpSOL', min: 1000, max: Infinity },
    { label: '100 – 1000',   min: 100,  max: 1000 },
    { label: '10 – 100',     min: 10,   max: 100 },
    { label: '1 – 10',       min: 1,    max: 10 },
    { label: '< 1 mpSOL',   min: 0,    max: 1 },
  ];
  const distData = ranges.map(r => ({
    label: r.label,
    count: withPct.filter(h => h.balance >= r.min && h.balance < r.max).length,
  }));

  const top20 = withPct.slice(0, 20);
  const avg   = totalSupply / totalHolders;
  const median = withPct[Math.floor(totalHolders / 2)]?.balance ?? 0;
  const now   = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });

  const tableRows = withPct.map(h => `
    <tr>
      <td class="rank">${h.rank}</td>
      <td class="wallet" data-full="${h.wallet}">${h.wallet.slice(0,6)}...${h.wallet.slice(-4)}</td>
      <td class="num">${h.balance.toLocaleString('en-US', {maximumFractionDigits: 4})}</td>
      <td class="num">${h.pct.toFixed(4)}%</td>
      <td><div class="bar-wrap"><div class="bar" style="width:${Math.min(h.pct * 5, 100)}%"></div></div></td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>mpSOL Holders Dashboard</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"><\/script>
<style>
  :root {
    --bg:#0f1117; --card:#1a1d27; --border:#2a2d3e;
    --accent:#7c3aed; --accent2:#06b6d4; --text:#e2e8f0;
    --muted:#64748b; --green:#10b981;
  }
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg);color:var(--text);font-family:system-ui,sans-serif;padding:24px}
  h1{font-size:1.5rem;font-weight:700}
  h2{font-size:.75rem;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:16px}
  .header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:32px;flex-wrap:wrap;gap:12px}
  .badge{background:var(--accent);color:#fff;font-size:.7rem;padding:3px 10px;border-radius:999px;font-weight:600}
  .mint{font-size:.75rem;color:var(--muted);margin-top:4px;font-family:monospace}
  .refresh-btn{background:var(--border);border:none;color:var(--text);border-radius:8px;padding:8px 16px;cursor:pointer;font-size:.8rem;align-self:flex-start}
  .refresh-btn:hover{background:var(--accent)}
  .updated{font-size:.72rem;color:var(--muted);margin-top:4px}

  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px;margin-bottom:32px}
  .stat{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:20px}
  .stat .label{font-size:.75rem;color:var(--muted);margin-bottom:6px}
  .stat .value{font-size:1.6rem;font-weight:700}
  .stat .sub{font-size:.75rem;color:var(--muted);margin-top:4px}

  .concentration{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:32px}
  .con-card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px;text-align:center}
  .con-card .val{font-size:1.8rem;font-weight:700;color:var(--accent2)}
  .con-card .lbl{font-size:.75rem;color:var(--muted);margin-top:4px}

  .charts{display:grid;grid-template-columns:2fr 1fr;gap:16px;margin-bottom:32px}
  @media(max-width:800px){.charts{grid-template-columns:1fr}}
  .card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:20px}
  .chart-wrap{position:relative;height:260px}

  .table-card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:20px}
  .table-controls{display:flex;gap:12px;align-items:center;margin-bottom:16px;flex-wrap:wrap}
  .search-input{background:var(--bg);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 12px;font-size:.85rem;flex:1;min-width:200px}
  .search-input:focus{outline:none;border-color:var(--accent)}
  .page-info{font-size:.8rem;color:var(--muted);margin-left:auto}
  .btn{background:var(--border);border:none;color:var(--text);border-radius:6px;padding:6px 14px;cursor:pointer;font-size:.8rem}
  .btn:hover{background:var(--accent)}
  .btn:disabled{opacity:.3;cursor:default}

  table{width:100%;border-collapse:collapse;font-size:.85rem}
  th{text-align:left;color:var(--muted);font-weight:500;padding:8px 12px;border-bottom:1px solid var(--border)}
  td{padding:10px 12px;border-bottom:1px solid #1e2130;vertical-align:middle}
  tr:last-child td{border-bottom:none}
  tr:hover td{background:#1e2130}
  .rank{color:var(--muted);font-size:.8rem}
  .wallet{font-family:monospace;font-size:.8rem;cursor:pointer}
  .wallet:hover{color:var(--accent2)}
  .num{text-align:right;font-variant-numeric:tabular-nums}
  .bar-wrap{background:var(--border);border-radius:4px;height:6px;min-width:60px}
  .bar{background:linear-gradient(90deg,var(--accent),var(--accent2));border-radius:4px;height:6px}

  .toast{position:fixed;bottom:20px;right:20px;background:var(--green);color:#fff;padding:8px 16px;border-radius:8px;font-size:.8rem;opacity:0;transition:opacity .3s;pointer-events:none}
  .toast.show{opacity:1}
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
    <div class="updated">Última actualización: ${now} (ART)</div>
  </div>
  <button class="refresh-btn" onclick="location.href='/refresh'">Actualizar datos</button>
</div>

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
    <div class="value">${withPct[0]?.balance.toLocaleString('en-US', {maximumFractionDigits: 0})}</div>
    <div class="sub">${withPct[0]?.pct.toFixed(2)}% del supply</div>
  </div>
  <div class="stat">
    <div class="label">Balance Promedio</div>
    <div class="value">${avg.toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">mpSOL por holder</div>
  </div>
  <div class="stat">
    <div class="label">Balance Mediana</div>
    <div class="value">${median.toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">holder #${Math.floor(totalHolders / 2)}</div>
  </div>
</div>

<div class="concentration">
  <div class="con-card"><div class="val">${top10pct.toFixed(1)}%</div><div class="lbl">TOP 10 holders</div></div>
  <div class="con-card"><div class="val">${top50pct.toFixed(1)}%</div><div class="lbl">TOP 50 holders</div></div>
  <div class="con-card"><div class="val">${top100pct.toFixed(1)}%</div><div class="lbl">TOP 100 holders</div></div>
</div>

<div class="charts">
  <div class="card">
    <h2>Top 20 Holders — Balance mpSOL</h2>
    <div class="chart-wrap"><canvas id="barChart"></canvas></div>
  </div>
  <div class="card">
    <h2>Distribución por Rango</h2>
    <div class="chart-wrap"><canvas id="doughnutChart"></canvas></div>
  </div>
</div>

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
        <th>#</th><th>Wallet</th>
        <th style="text-align:right">Balance mpSOL</th>
        <th style="text-align:right">% Supply</th>
        <th>Distribución</th>
      </tr>
    </thead>
    <tbody id="tableBody">${tableRows}</tbody>
  </table>
</div>

<div class="toast" id="toast">Copiado!</div>

<script>
new Chart(document.getElementById('barChart'), {
  type: 'bar',
  data: {
    labels: ${JSON.stringify(top20.map(h => h.wallet.slice(0,6)+'...'+h.wallet.slice(-4)))},
    datasets: [{
      label: 'mpSOL',
      data: ${JSON.stringify(top20.map(h => h.balance))},
      backgroundColor: ${JSON.stringify(top20.map((_, i) => `hsl(${260 + i * 6}, 70%, ${60 - i}%)`))},
      borderRadius: 6,
    }]
  },
  options: {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#1e2130' } },
      y: { ticks: { color: '#64748b' }, grid: { color: '#1e2130' } },
    }
  }
});

new Chart(document.getElementById('doughnutChart'), {
  type: 'doughnut',
  data: {
    labels: ${JSON.stringify(distData.map(d => d.label))},
    datasets: [{
      data: ${JSON.stringify(distData.map(d => d.count))},
      backgroundColor: ['#7c3aed','#06b6d4','#10b981','#f59e0b','#ef4444'],
      borderWidth: 2, borderColor: '#1a1d27',
    }]
  },
  options: {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 }, padding: 12 } } }
  }
});

const allRows = Array.from(document.querySelectorAll('#tableBody tr'));
let filtered = [...allRows], currentPage = 1;
const perPage = 50;

function filterTable() {
  const q = document.getElementById('search').value.toLowerCase();
  filtered = allRows.filter(tr => tr.querySelector('.wallet')?.dataset.full?.toLowerCase().includes(q));
  currentPage = 1;
  renderPage();
}

function renderPage() {
  const start = (currentPage - 1) * perPage;
  allRows.forEach(tr => tr.style.display = 'none');
  filtered.slice(start, start + perPage).forEach(tr => tr.style.display = '');
  const total = Math.ceil(filtered.length / perPage);
  document.getElementById('pageInfo').textContent = \`Página \${currentPage} de \${total} — \${filtered.length} resultados\`;
  document.getElementById('btnPrev').disabled = currentPage === 1;
  document.getElementById('btnNext').disabled = currentPage >= total;
}

function changePage(dir) {
  const total = Math.ceil(filtered.length / perPage);
  currentPage = Math.max(1, Math.min(total, currentPage + dir));
  renderPage();
}

document.querySelectorAll('.wallet').forEach(td => {
  td.addEventListener('click', () => {
    navigator.clipboard.writeText(td.dataset.full);
    const t = document.getElementById('toast');
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 1500);
  });
});

renderPage();
<\/script>
</body>
</html>`;
}
