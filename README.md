# bangkok-55b-live

GitHub Pages live dashboard for the Bangkok 5.5억 portfolio (QQQI+SGOV 관망 vs v8 장기 기본형).

- `index.html` — 4 tabs: **Markets · Chart · Signals · Portfolio**
- `assets/` — the dark trading-terminal UI (vanilla JS, no build step)
- `data/market.json` — quotes, 52-week drawdown, TTM yields, FRED/Treasury rates (refreshed by GitHub Actions every 30 min)
- `data/holdings.json` — share counts snapshot (numbers only; edit after trades)
- `scripts/update_data.py` — pulls Yahoo Finance chart API + FRED / U.S. Treasury / NY Fed (no API keys)
- `.github/workflows/update-market.yml` — cron `*/30 * * * *` + `workflow_dispatch`

## Data flow

| Layer | Source | Refresh |
|---|---|---|
| Chart + ticker tape | TradingView official embed (realtime WebSocket) | live |
| Quotes · yields · 52W drawdown | Yahoo Finance → `data/market.json` | 30 min (Actions) |
| Policy rates / Treasury yields | FRED → U.S. Treasury / NY Fed fallback | 30 min (Actions) |
| Browser | polls `data/market.json` + manual refresh button | 60 s |

Run locally: `python3 -m http.server 8765` then open `http://127.0.0.1:8765/`.
Refresh data: `python3 scripts/update_data.py`.
