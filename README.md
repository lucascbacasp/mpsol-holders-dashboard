# mpSOL Holders Dashboard

Dashboard web en tiempo real que muestra los holders del token **mpSOL** (Meta Pool Solana Liquid Staking) junto con métricas de mercado obtenidas directamente de las fuentes oficiales de Meta Pool.

URL pública: **https://grateful-energy-production.up.railway.app**

---

## Arquitectura

```
server.js               Servidor HTTP (Node built-in), caché en memoria
lib/fetcher.js          Lógica de extracción de datos (Helius + Meta Pool)
lib/dashboard.js        Generador del HTML del dashboard
mpsol_holders.js        Script CLI standalone (genera CSV)
dashboard.js            Script CLI standalone (genera HTML local)
```

---

## Fuentes de datos

### 1. Helius API — Holders de mpSOL

**Endpoint:** `POST https://mainnet.helius-rpc.com/?api-key=<HELIUS_API_KEY>`
**Método RPC:** `getTokenAccounts`
**Requiere API key:** Sí (variable de entorno `HELIUS_API_KEY`)
**Plan gratuito:** 100.000 créditos/mes

Se consultan todas las token accounts del mint:
```
mPsoLV53uAGXnPJw63W91t2VDqCVZcU5rTh3PWzxnLr
```

**Proceso de extracción:**
- Paginación de 1.000 accounts por request con cursor
- Delay de 300ms entre páginas para respetar el rate limit
- Agregación por wallet owner (una wallet puede tener múltiples token accounts)
- Los balances raw se dividen por `10^9` (9 decimales)
- Resultado ordenado por balance descendente

**Campos retornados por holder:**
| Campo | Descripción |
|-------|-------------|
| `rank` | Posición en el ranking (1 = mayor holder) |
| `wallet` | Dirección pública de la wallet |
| `balance` | Balance en mpSOL |
| `pct` | Porcentaje del supply total |

---

### 2. Meta Pool Prometheus API — Métricas de mercado

**Endpoint base:** `GET https://stats.metapool.app/api/datasources/proxy/2/api/v1/query`
**Requiere API key:** No (endpoint público)
**Fuente:** Dashboard público de Meta Pool en Grafana v8.1.2
**Dashboard:** https://stats.metapool.app/d/o6-y_wQ7k/meta-pool-public-dashboard

Métricas consultadas via PromQL:

| Métrica Prometheus | Descripción | Cálculo derivado |
|--------------------|-------------|-----------------|
| `mp_sol_mp_sol_sol_price` | Precio mpSOL expresado en SOL | — |
| `metapool_sol_price_usd` | Precio de SOL en USD | — |
| `mp_sol_assets_sol_value` | TVL del protocolo en SOL | TVL USD = TVL SOL × SOL/USD |
| `mp_sol_mp_sol_15_day_apy` | APY a 15 días del staking | — |

**Precio mpSOL/USD** se calcula como:
```
mpSOL/USD = mp_sol_mp_sol_sol_price × metapool_sol_price_usd
```

Todas las métricas se obtienen en paralelo con `Promise.all()` para minimizar latencia.

---

## Métricas del dashboard

### Fila 1 — Métricas Meta Pool (live)
| Card | Dato | Fuente |
|------|------|--------|
| mpSOL / USD | Precio actual en dólares | Meta Pool Prometheus |
| APY 15 días | Rendimiento anualizado a 15 días | Meta Pool Prometheus |
| TVL | Total Value Locked en SOL y USD | Meta Pool Prometheus |
| SOL / USD | Precio de referencia de SOL | Meta Pool Prometheus |

### Fila 2 — Métricas de holders
| Card | Dato | Fuente |
|------|------|--------|
| Total Holders | Wallets únicas con balance > 0 | Helius API |
| Supply Circulante | Suma de todos los balances | Helius API |
| Mayor Holder | Balance del holder #1 | Helius API |
| Balance Promedio | Supply ÷ cantidad de holders | Calculado |
| Balance Mediana | Holder en la posición central | Calculado |

Los valores en USD de Supply, Promedio y Mediana se calculan multiplicando por el precio obtenido de Meta Pool.

### Fila 3 — Concentración
Porcentaje acumulado del supply en manos de los TOP 10, 50 y 100 holders.

### Gráficos
| Gráfico | Descripción | Librería |
|---------|-------------|---------|
| Barras — Top 20 | Balance de los 20 mayores holders | Chart.js 4.4 |
| Doughnut — Distribución | Holders agrupados por rango de balance | Chart.js 4.4 |

**Rangos de distribución:**
- `> 1000 mpSOL`
- `100 – 1000 mpSOL`
- `10 – 100 mpSOL`
- `1 – 10 mpSOL`
- `< 1 mpSOL`

### Tabla de holders
- Paginada (50 por página)
- Búsqueda por wallet address
- Click en wallet copia la dirección completa al clipboard

---

## Caché y actualización

Los datos se cachean en memoria por **1 hora** para evitar requests innecesarios a Helius (que consume créditos del plan gratuito).

El endpoint `/refresh` fuerza una nueva extracción inmediata.

```
GET /           Dashboard HTML
GET /refresh    Fuerza actualización del caché y redirige a /
GET /health     Estado del servidor y antigüedad del caché (JSON)
```

---

## Variables de entorno

| Variable | Descripción | Requerida |
|----------|-------------|-----------|
| `HELIUS_API_KEY` | API key de Helius para consultar token accounts | Sí |
| `PORT` | Puerto del servidor (Railway lo setea automáticamente) | No (default: 3000) |

---

## Scripts CLI (uso local)

### `mpsol_holders.js` — Extractor a CSV
Extrae todos los holders y genera un archivo `mpsol_holders_YYYY-MM-DD.csv`.

```bash
node mpsol_holders.js
```

Requiere editar la constante `HELIUS_API_KEY` en el archivo.
Requiere Node.js >= 18 (usa `fetch` nativo).

### `dashboard.js` — Dashboard local
Lee el CSV más reciente y genera `dashboard.html`, que se abre automáticamente en el browser.

```bash
node dashboard.js
```

---

## Deploy

El proyecto corre en **Railway** conectado al repositorio GitHub `lucascbacasp/mpsol-holders-dashboard`.

```bash
# Deploy manual
railway up

# Ver logs
railway logs

# Ver variables de entorno configuradas
railway variable list
```

---

## Requisitos

- Node.js >= 18
- API key de Helius (https://helius.dev) — plan gratuito suficiente
- Sin dependencias npm (usa fetch nativo de Node 18+)
