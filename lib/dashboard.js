// ─────────────────────────────────────────────────────────────
//  HTML Dashboard Generator
// ─────────────────────────────────────────────────────────────

function fmtUSD(val) {
  if (val === null || val === undefined) return null;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000)     return `$${(val / 1_000).toFixed(2)}K`;
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function generateHTML(holders, metrics = {}) {
  const { mpsolUsdPrice: mpsolPrice = null, mpsolSolPrice = null, solUsdPrice = null, tvlSol = null, tvlUsd = null, apy15d = null } = metrics;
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
  const priceLabel = mpsolPrice ? `$${mpsolPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}` : null;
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
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
  :root {
    --bg:#070d1a;
    --bg2:#0b1221;
    --card:#0f1a2e;
    --card2:#111f35;
    --border:#1a2d4a;
    --border2:#1e3452;
    --lime:#c8f135;
    --lime-dim:#a8cc20;
    --blue:#4d9fff;
    --purple:#9b7fe8;
    --text:#ffffff;
    --muted:#5a7a9e;
    --muted2:#8aa4c0;
  }
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg);color:var(--text);font-family:'Inter',system-ui,sans-serif;padding:28px;min-height:100vh}
  h1{font-size:1.45rem;font-weight:700;letter-spacing:-.02em}
  h2{font-size:.7rem;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:16px}

  /* Header */
  .header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:36px;flex-wrap:wrap;gap:14px}
  .logo-row{display:flex;align-items:center;gap:10px}
  .badge{background:var(--lime);color:#0a1200;font-size:.65rem;padding:3px 10px;border-radius:999px;font-weight:700;letter-spacing:.03em}
  .mint{font-size:.72rem;color:var(--muted);margin-top:5px;font-family:monospace}
  .updated{font-size:.7rem;color:var(--muted);margin-top:3px}
  .btn-group{display:flex;gap:8px;flex-wrap:wrap}
  .refresh-btn{background:var(--lime);border:none;color:#0a1200;border-radius:10px;padding:9px 18px;cursor:pointer;font-size:.8rem;font-weight:700;letter-spacing:.01em;transition:background .15s,transform .1s}
  .refresh-btn:hover{background:var(--lime-dim)}
  .refresh-btn:active{transform:scale(.97)}
  .outline-btn{background:transparent;border:1px solid var(--border2);color:var(--muted2);border-radius:10px;padding:9px 18px;cursor:pointer;font-size:.8rem;font-weight:500;transition:border-color .15s,color .15s}
  .outline-btn:hover{border-color:var(--lime);color:var(--lime)}

  /* Meta Pool live metrics row */
  .metapool-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin-bottom:28px}
  .mp-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:18px 22px}
  .mp-card--highlight{border-color:rgba(200,241,53,.35);background:rgba(200,241,53,.06)}
  .mp-label{font-size:.68rem;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px}
  .mp-value{font-size:1.6rem;font-weight:700;letter-spacing:-.02em;color:var(--lime)}
  .mp-card--highlight .mp-value{color:var(--lime)}
  .mp-card:not(.mp-card--highlight) .mp-value{color:var(--text)}
  .mp-sub{font-size:.72rem;color:var(--muted);margin-top:4px}

  /* Stats */
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-bottom:28px}
  .stat{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:20px 22px;transition:border-color .2s}
  .stat:hover{border-color:var(--border2)}
  .stat .label{font-size:.72rem;color:var(--muted);margin-bottom:8px;font-weight:500}
  .stat .value{font-size:1.55rem;font-weight:700;letter-spacing:-.02em;color:var(--text)}
  .stat .sub{font-size:.72rem;color:var(--muted);margin-top:5px}
  .stat .usd{color:var(--lime);font-weight:600}

  /* Concentración */
  .concentration{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:28px}
  .con-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:18px;text-align:center}
  .con-card .val{font-size:1.75rem;font-weight:700;color:var(--lime);letter-spacing:-.02em}
  .con-card .lbl{font-size:.72rem;color:var(--muted);margin-top:5px;font-weight:500}

  /* Charts */
  .charts{display:grid;grid-template-columns:2fr 1fr;gap:14px;margin-bottom:28px}
  @media(max-width:800px){.charts{grid-template-columns:1fr}}
  .card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:22px}
  .chart-wrap{position:relative;height:260px}

  /* Table */
  .table-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:22px}
  .table-controls{display:flex;gap:10px;align-items:center;margin-bottom:18px;flex-wrap:wrap}
  .search-input{background:var(--bg2);border:1px solid var(--border);color:var(--text);border-radius:10px;padding:9px 14px;font-size:.82rem;flex:1;min-width:200px;font-family:inherit}
  .search-input::placeholder{color:var(--muted)}
  .search-input:focus{outline:none;border-color:var(--lime)}
  .page-info{font-size:.75rem;color:var(--muted);margin-left:auto}
  .btn{background:var(--card2);border:1px solid var(--border);color:var(--muted2);border-radius:8px;padding:7px 14px;cursor:pointer;font-size:.78rem;font-family:inherit;transition:border-color .15s,color .15s}
  .btn:hover{border-color:var(--lime);color:var(--lime)}
  .btn:disabled{opacity:.25;cursor:default}

  table{width:100%;border-collapse:collapse;font-size:.83rem}
  th{text-align:left;color:var(--muted);font-weight:500;padding:9px 14px;border-bottom:1px solid var(--border);font-size:.72rem;text-transform:uppercase;letter-spacing:.05em}
  td{padding:11px 14px;border-bottom:1px solid rgba(26,45,74,.6);vertical-align:middle}
  tr:last-child td{border-bottom:none}
  tr:hover td{background:rgba(15,26,46,.8)}
  .rank{color:var(--muted);font-size:.75rem;font-weight:600}
  .wallet{font-family:'SF Mono','Fira Code',monospace;font-size:.78rem;cursor:pointer;color:var(--muted2)}
  .wallet:hover{color:var(--lime)}
  .num{text-align:right;font-variant-numeric:tabular-nums;color:var(--text)}
  .bar-wrap{background:var(--border);border-radius:4px;height:5px;min-width:60px}
  .bar{background:var(--lime);border-radius:4px;height:5px;opacity:.85}

  /* Toast */
  .toast{position:fixed;bottom:22px;right:22px;background:var(--lime);color:#0a1200;padding:9px 18px;border-radius:10px;font-size:.8rem;font-weight:700;opacity:0;transition:opacity .25s;pointer-events:none}
  .toast.show{opacity:1}

  /* Modal */
  .modal-overlay{position:fixed;inset:0;background:rgba(4,8,18,.85);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;z-index:100;opacity:0;pointer-events:none;transition:opacity .25s}
  .modal-overlay.show{opacity:1;pointer-events:all}
  .modal{background:var(--card);border:1px solid var(--border2);border-radius:18px;padding:32px;max-width:620px;width:92%;max-height:85vh;overflow-y:auto;transform:translateY(14px);transition:transform .25s}
  .modal-overlay.show .modal{transform:translateY(0)}
  .modal-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:26px}
  .modal-header h3{font-size:1.05rem;font-weight:700}
  .modal-close{background:none;border:none;color:var(--muted);font-size:1.3rem;cursor:pointer;padding:4px;transition:color .15s}
  .modal-close:hover{color:var(--text)}
  .modal-section{margin-bottom:24px}
  .modal-section:last-child{margin-bottom:0}
  .modal-section h4{font-size:.72rem;font-weight:600;color:var(--lime);text-transform:uppercase;letter-spacing:.07em;margin-bottom:10px}
  .modal-section p{font-size:.875rem;color:var(--muted2);line-height:1.75}
  .modal-section ul{list-style:none;padding:0}
  .modal-section ul li{font-size:.875rem;color:var(--muted2);line-height:1.75;padding-left:16px;position:relative}
  .modal-section ul li::before{content:"→";position:absolute;left:0;color:var(--lime)}
  .step-list{display:flex;flex-direction:column;gap:12px}
  .step{display:flex;gap:14px;align-items:flex-start}
  .step-num{background:var(--lime);color:#0a1200;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:.72rem;font-weight:800;flex-shrink:0;margin-top:2px}
  .step-text{font-size:.875rem;color:var(--muted2);line-height:1.65}
  .step-text strong{color:var(--text)}
  .info-pill{display:inline-block;background:rgba(200,241,53,.1);border:1px solid rgba(200,241,53,.25);color:var(--lime);border-radius:6px;padding:2px 8px;font-size:.73rem;font-family:monospace;margin:2px}
</style>
</head>
<body>

<div class="header">
  <div>
    <div class="logo-row">
      <h1>mpSOL Holders Dashboard</h1>
      <span class="badge">Solana</span>
    </div>
    <div class="mint">Mint: mPsoLV53uAGXnPJw63W91t2VDqCVZcU5rTh3PWzxnLr</div>
    <div class="updated">Última actualización: ${now} (ART)${priceLabel ? ` · mpSOL <span style="color:var(--lime)">${priceLabel}</span>` : ''}</div>
  </div>
  <div class="btn-group">
    <button class="refresh-btn" onclick="location.href='/refresh'">Actualizar datos</button>
    <button class="outline-btn" onclick="document.getElementById('modalOverlay').classList.add('show')">¿Cómo funciona?</button>
  </div>
</div>

${(mpsolPrice || apy15d || tvlUsd) ? `
<!-- Meta Pool Live Metrics -->
<div class="metapool-metrics">
  ${mpsolPrice ? `
  <div class="mp-card mp-card--highlight">
    <div class="mp-label">mpSOL / USD</div>
    <div class="mp-value">$${mpsolPrice.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 4})}</div>
    ${mpsolSolPrice ? `<div class="mp-sub">${mpsolSolPrice.toFixed(6)} SOL</div>` : ''}
  </div>` : ''}
  ${apy15d ? `
  <div class="mp-card">
    <div class="mp-label">APY 15 días</div>
    <div class="mp-value">${apy15d.toFixed(2)}%</div>
    <div class="mp-sub">Solana Leveraged Stake</div>
  </div>` : ''}
  ${tvlSol ? `
  <div class="mp-card">
    <div class="mp-label">TVL</div>
    <div class="mp-value">${tvlSol.toLocaleString('en-US', {maximumFractionDigits: 0})} SOL</div>
    ${tvlUsd ? `<div class="mp-sub">${fmtUSD(tvlUsd)}</div>` : ''}
  </div>` : ''}
  ${solUsdPrice ? `
  <div class="mp-card">
    <div class="mp-label">SOL / USD</div>
    <div class="mp-value">$${solUsdPrice.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
    <div class="mp-sub">precio de referencia</div>
  </div>` : ''}
</div>` : ''}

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
    <div class="sub">mpSOL${supplyUSD ? ` · <span class="usd">${supplyUSD}</span>` : ''}</div>
  </div>
  <div class="stat">
    <div class="label">Mayor Holder</div>
    <div class="value">${withPct[0]?.balance.toLocaleString('en-US', {maximumFractionDigits: 0})}</div>
    <div class="sub">${withPct[0]?.pct.toFixed(2)}% del supply</div>
  </div>
  <div class="stat">
    <div class="label">Balance Promedio</div>
    <div class="value">${avg.toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">mpSOL por holder${avgUSD ? ` · <span class="usd">${avgUSD}</span>` : ''}</div>
  </div>
  <div class="stat">
    <div class="label">Balance Mediana</div>
    <div class="value">${median.toLocaleString('en-US', {maximumFractionDigits: 2})}</div>
    <div class="sub">holder #${Math.floor(totalHolders / 2)}${medianUSD ? ` · <span class="usd">${medianUSD}</span>` : ''}</div>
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
      backgroundColor: ${JSON.stringify(top20.map((_, i) => `rgba(200, 241, 53, ${1 - i * 0.035})`))},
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
      backgroundColor: ['#c8f135','#4d9fff','#9b7fe8','#ff7043','#2dd4bf'],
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
