// ─────────────────────────────────────────────────────────────
//  HTML Dashboard Generator
// ─────────────────────────────────────────────────────────────

function fmtUSD(val) {
  if (val === null || val === undefined) return null;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000)     return `$${(val / 1_000).toFixed(2)}K`;
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function generateHTML(holders, mpsolPrice = null) {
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
  const priceLabel = mpsolPrice ? `$${mpsolPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} USDC` : null;
  const supplyUSD  = mpsolPrice ? fmtUSD(totalSupply * mpsolPrice) : null;
  const avgUSD     = mpsolPrice ? fmtUSD(avg * mpsolPrice) : null;
  const medianUSD  = mpsolPrice ? fmtUSD(median * mpsolPrice) : null;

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

  /* Modal */
  .modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.7);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:100;opacity:0;pointer-events:none;transition:opacity .25s}
  .modal-overlay.show{opacity:1;pointer-events:all}
  .modal{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:32px;max-width:620px;width:90%;max-height:85vh;overflow-y:auto;transform:translateY(16px);transition:transform .25s}
  .modal-overlay.show .modal{transform:translateY(0)}
  .modal-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:24px}
  .modal-header h3{font-size:1.1rem;font-weight:700}
  .modal-close{background:none;border:none;color:var(--muted);font-size:1.4rem;cursor:pointer;line-height:1;padding:4px}
  .modal-close:hover{color:var(--text)}
  .modal-section{margin-bottom:24px}
  .modal-section:last-child{margin-bottom:0}
  .modal-section h4{font-size:.8rem;font-weight:600;color:var(--accent2);text-transform:uppercase;letter-spacing:.05em;margin-bottom:10px}
  .modal-section p{font-size:.875rem;color:#94a3b8;line-height:1.7}
  .modal-section ul{list-style:none;padding:0}
  .modal-section ul li{font-size:.875rem;color:#94a3b8;line-height:1.7;padding-left:16px;position:relative}
  .modal-section ul li::before{content:"→";position:absolute;left:0;color:var(--accent)}
  .step-list{display:flex;flex-direction:column;gap:12px}
  .step{display:flex;gap:14px;align-items:flex-start}
  .step-num{background:var(--accent);color:#fff;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:.75rem;font-weight:700;flex-shrink:0;margin-top:2px}
  .step-text{font-size:.875rem;color:#94a3b8;line-height:1.6}
  .step-text strong{color:var(--text)}
  .info-pill{display:inline-block;background:rgba(124,58,237,.15);border:1px solid rgba(124,58,237,.3);color:#a78bfa;border-radius:6px;padding:2px 8px;font-size:.75rem;font-family:monospace;margin:2px}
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
    <div class="updated">Última actualización: ${now} (ART)${priceLabel ? ` · mpSOL ${priceLabel}` : ''}</div>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    <button class="refresh-btn" onclick="location.href='/refresh'">Actualizar datos</button>
    <button class="refresh-btn" onclick="document.getElementById('modalOverlay').classList.add('show')">¿Cómo funciona?</button>
  </div>
</div>

<!-- Modal metodología -->
<div class="modal-overlay" id="modalOverlay" onclick="if(event.target===this)this.classList.remove('show')">
  <div class="modal">
    <div class="modal-header">
      <h3>¿Cómo funciona este dashboard?</h3>
      <button class="modal-close" onclick="document.getElementById('modalOverlay').classList.remove('show')">✕</button>
    </div>

    <div class="modal-section">
      <h4>Fuente de datos</h4>
      <p>Los datos provienen de <strong style="color:var(--text)">Helius</strong>, un proveedor de RPC e indexación para Solana. Utilizamos su método <span class="info-pill">getTokenAccounts</span> que devuelve todas las token accounts asociadas al mint de mpSOL.</p>
    </div>

    <div class="modal-section">
      <h4>Proceso de extracción</h4>
      <div class="step-list">
        <div class="step">
          <div class="step-num">1</div>
          <div class="step-text"><strong>Paginación completa</strong> — Se consultan todas las token accounts de a 1.000 por página, con un delay de 300ms entre requests para respetar el rate limit de la API gratuita.</div>
        </div>
        <div class="step">
          <div class="step-num">2</div>
          <div class="step-text"><strong>Agregación por wallet</strong> — Una misma wallet puede tener múltiples token accounts (por ejemplo, si recibió mpSOL desde distintas fuentes). Los balances se suman para obtener el balance real por holder.</div>
        </div>
        <div class="step">
          <div class="step-num">3</div>
          <div class="step-text"><strong>Cálculo de porcentajes</strong> — El % de supply se calcula sobre la suma total de todos los balances encontrados, no sobre el supply máximo del token.</div>
        </div>
        <div class="step">
          <div class="step-num">4</div>
          <div class="step-text"><strong>Caché de 1 hora</strong> — Los datos se cachean en memoria para evitar consultas innecesarias a la API. El botón "Actualizar datos" fuerza una nueva extracción.</div>
        </div>
      </div>
    </div>

    <div class="modal-section">
      <h4>Métricas calculadas</h4>
      <ul>
        <li><strong style="color:var(--text)">Balance promedio</strong> — supply total dividido la cantidad de holders únicos</li>
        <li><strong style="color:var(--text)">Mediana</strong> — balance del holder en la posición central del ranking</li>
        <li><strong style="color:var(--text)">Concentración TOP N</strong> — suma del % de supply de los N mayores holders</li>
        <li><strong style="color:var(--text)">Distribución por rango</strong> — cantidad de holders agrupados por tamaño de posición</li>
      </ul>
    </div>

    <div class="modal-section">
      <h4>Token mpSOL</h4>
      <p>mpSOL es el token de liquid staking de <strong style="color:var(--text)">Meta Pool</strong> en Solana. Representa SOL en staking y acumula recompensas automáticamente. El mint address es:<br><span class="info-pill">mPsoLV53uAGXnPJw63W91t2VDqCVZcU5rTh3PWzxnLr</span></p>
    </div>
  </div>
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
    <div class="sub">mpSOL${supplyUSD ? ` · <span style="color:var(--accent2)">${supplyUSD}</span>` : ''}</div>
  </div>
  <div class="stat">
    <div class="label">Mayor Holder</div>
    <div class="value">${withPct[0]?.balance.toLocaleString('en-US', {maximumFractionDigits: 0})}</div>
    <div class="sub">${withPct[0]?.pct.toFixed(2)}% del supply</div>
  </div>
  <div class="stat">
    <div class="label">Balance Promedio</div>
    <div class="value">${avg.toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">mpSOL por holder${avgUSD ? ` · <span style="color:var(--accent2)">${avgUSD}</span>` : ''}</div>
  </div>
  <div class="stat">
    <div class="label">Balance Mediana</div>
    <div class="value">${median.toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">holder #${Math.floor(totalHolders / 2)}${medianUSD ? ` · <span style="color:var(--accent2)">${medianUSD}</span>` : ''}</div>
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
