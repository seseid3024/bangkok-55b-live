/* Bangkok 55B Live — front-end (no build step) */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const nf = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const eok = (n, d = 2) => (n / 1e8).toFixed(d) + '억';
  const man = (n, d = 1) => (n / 1e4).toFixed(d) + '만';
  const pctStr = (v, d = 2) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d) + '%';
  const sgnPct = (v, d = 2) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) + '%';
  const signNum = (v, d = 2) => (v >= 0 ? '+$' : '−$') + Math.abs(v).toFixed(d);
  const cls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : '');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function fmtKstTime(iso) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
      return parts;
    } catch (e) { return '--:--'; }
  }
  function md(dateStr) {
    if (!dateStr) return '';
    const m = String(dateStr).match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${Number(m[2])}/${Number(m[3])}` : String(dateStr);
  }
  function rangePos(price, low, high) {
    if (!(high > low)) return 50;
    return clamp((price - low) / (high - low) * 100, 0, 100);
  }
  function sparkSVG(arr, up) {
    if (!arr || arr.length < 2) return '';
    const w = 50, h = 22, pad = 2;
    const min = Math.min.apply(null, arr), max = Math.max.apply(null, arr);
    const span = (max - min) || 1;
    const pts = arr.map((v, i) => {
      const x = pad + (w - pad * 2) * i / (arr.length - 1);
      const y = pad + (h - pad * 2) * (1 - (v - min) / span);
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${up ? '#00C087' : '#F6465D'}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" points="${pts}"/></svg>`;
  }

  /* ------------------------------------------------------------------ */
  /* constants                                                           */
  /* ------------------------------------------------------------------ */
  const TV = {
    // Widget-verified TradingView IDs (NASDAQ:NDX / SP:SPX / TVC bonds are refused in the embed widget)
    NDX: 'OANDA:NAS100USD', SPX: 'OANDA:SPX500USD', QQQI: 'NASDAQ:QQQI', SGOV: 'NYSE:SGOV',
    JEPQ: 'NASDAQ:JEPQ', GPIQ: 'NASDAQ:GPIQ', SPYI: 'CBOE:SPYI', SCHD: 'AMEX:SCHD', VOO: 'AMEX:VOO',
  };
  const INDEX_SUB = {
    NDX: 'NASDAQ-100 CFD (OANDA) 실시간 · 52주 고점(ATH) 기준',
    SPX: 'S&P 500 CFD (OANDA) 실시간 · 52주 고점(ATH) 기준',
  };
  const SYMBOL_ORDER = ['NDX', 'QQQI', 'SGOV', 'JEPQ', 'GPIQ', 'SPYI', 'SCHD', 'VOO'];
  const SHORT_NAME = {
    QQQI: 'NEOS Nasdaq-100 High Income', SGOV: 'iShares 0-3M Treasury',
    JEPQ: 'JPMorgan Nasdaq Equity Premium', GPIQ: 'Goldman Sachs Nasdaq-100 Premium',
    SPYI: 'NEOS S&P 500 High Income', SCHD: 'Schwab US Dividend Equity', VOO: 'Vanguard S&P 500',
  };
  const COLORS = {
    QQQI: '#F0A020', SGOV: '#00C087', JEPQ: '#F0A020', GPIQ: '#9B7BFF',
    SPYI: '#2E9BFF', SCHD: '#14B8A6', VOO: '#E05B7A', CASH: '#5D606B',
  };
  const RATE_FLOOR = 3.5;

  const SCEN_A = {
    1: {
      title: '① −10% · 1단계', short: 'SGOV 1.0억 → SCHD·VOO', sellKrw: 100000000,
      buys: [['SCHD', 50000000, '50%'], ['VOO', 50000000, '50%']], trig: { type: 'dd', level: -10 },
    },
    2: {
      title: '② −20% · 2단계', short: 'SGOV 1.0억 → GPIQ·SPYI', sellKrw: 100000000,
      buys: [['GPIQ', 50000000, '50%'], ['SPYI', 50000000, '50%']], trig: { type: 'dd', level: -20 },
    },
    3: {
      title: '③ −30% · 3단계', short: 'SGOV 0.75억 → 3종목', sellKrw: 75000000,
      buys: [['JEPQ', 25000000, '33.3%'], ['SPYI', 25000000, '33.3%'], ['SCHD', 25000000, '33.4%']], trig: { type: 'dd', level: -30 },
    },
    4: {
      title: '④ 금리 3.5%↓', short: 'SGOV 2.75억 → v8', sellKrw: 275000000,
      buys: [['JEPQ', 55000000, '20%'], ['GPIQ', 55000000, '20%'], ['SPYI', 82500000, '30%'], ['SCHD', 55000000, '20%'], ['VOO', 27500000, '10%']],
      trig: { type: 'rate', level: 3.5 },
    },
  };
  const SCEN_B = {
    1: { title: '① 부분 방어 30%', short: 'v8 각 30% → SGOV', sellPct: 0.30, mode: 'sgov', trig: { type: 'defend' } },
    2: { title: '② 완전 관망 100%', short: 'v8 전량 → QQQI+SGOV', sellPct: 1.0, mode: 'q9', trig: { type: 'rate_high', level: 5.0 } },
  };
  const CHECKS = [
    ['정규장 지정가 주문', 'KST 23:30~06:00 (서머타임 22:30~05:00) · 시장가 금지'],
    ['건보 급여정지', '출국 90일 후 신청 · 월 0원 (연 +408만)'],
    ['토스 2통장 분리', '생활비 전용 통장 / 나눠모으기 통장'],
    ['태국 P.N.D. 90', '연 180일+ 거주 · 다음 해 1~3월 신고 (연 139만)'],
    ['국내보험 13.6만/월', '삼성생명+흥국화재 · 2035.07 완납 후 0원'],
  ];

  /* ------------------------------------------------------------------ */
  /* state                                                               */
  /* ------------------------------------------------------------------ */
  const state = {
    tab: 'markets',
    symbol: 'NDX',
    portfolio: 'q9',
    mode: 'A',
    scenA: 1,
    scenB: 1,
    aAmt: null,
    aShares: null,
    sellPctB: null,
    manualOpen: false,
    overrides: {},
    market: null,
    holdings: null,
    chartMounted: false,
    chartSym: null,
    prevVals: {},
  };

  function applyFlash(cur) {
    const prev = state.prevVals || {};
    Object.keys(cur).forEach((k) => {
      const v = cur[k];
      if (prev[k] !== undefined && v != null && prev[k] !== null && prev[k] !== v) {
        const up = v > prev[k];
        $$('[data-f="' + k + '"]').forEach((el) => {
          el.classList.remove('fl-up', 'fl-down');
          void el.offsetWidth;
          el.classList.add(up ? 'fl-up' : 'fl-down');
        });
      }
    });
    state.prevVals = Object.assign({}, prev, cur);
  }

  /* ------------------------------------------------------------------ */
  /* derived model                                                       */
  /* ------------------------------------------------------------------ */
  function livePrices(useOverride) {
    const m = state.market;
    const p = { FX: m.fx.price };
    Object.keys(m.etfs).forEach((k) => { p[k] = m.etfs[k].price; });
    if (useOverride) {
      Object.keys(state.overrides).forEach((k) => { if (state.overrides[k] > 0) p[k] = state.overrides[k]; });
    }
    return p;
  }
  function effYield(tk) {
    const e = state.market.etfs[tk];
    const fb = (state.holdings.fallback_yield_pct || {})[tk] || 0;
    return (e && e.yield_pct != null) ? e.yield_pct : fb;
  }
  function pfStats(key) {
    const H = state.holdings;
    const p = H.portfolios[key];
    const pr = livePrices(false);
    let inv = 0, grossUsd = 0;
    const rows = p.positions.map((pos) => {
      const px = pr[pos.ticker];
      const valKrw = pos.shares * px * pr.FX;
      const y = effYield(pos.ticker);
      grossUsd += pos.shares * px * y / 100;
      inv += valKrw;
      return { ticker: pos.ticker, shares: pos.shares, px, valKrw, yield: y };
    });
    const total = inv + (p.buffer_krw || 0);
    const grossY = grossUsd * pr.FX;
    const tax = H.tax;
    const netY = grossY * (1 - tax.us_wht);
    const localY = grossY * tax.local_of_gross;
    const thaiY = tax.thai_annual_krw;
    const fixedY = H.fixed_yearly_krw;
    const netM = netY / 12, localM = localY / 12, thaiM = thaiY / 12, fixedM = fixedY / 12;
    return { p, rows, total, inv, grossY, netY, netM, localM, thaiM, fixedM, leftM: netM - localM - thaiM - fixedM };
  }
  function triggerInfo() {
    const M = state.market;
    const dd = M.indices.NDX.dd_pct;
    const ft = M.rates.fed_target;
    let stage = 0;
    if (dd <= -30) stage = 3; else if (dd <= -20) stage = 2; else if (dd <= -10) stage = 1;
    return { dd, fedLow: ft.low, fedHigh: ft.high, stage, rateSw: ft.high <= RATE_FLOOR };
  }
  function triggerBadge() {
    const t = triggerInfo();
    if (t.rateSw) return { cls: 'blue', text: '금리전환' };
    if (t.stage === 3) return { cls: 'red', text: '3단계' };
    if (t.stage === 2) return { cls: 'red', text: '2단계' };
    if (t.stage === 1) return { cls: 'amber', text: '1단계' };
    return { cls: '', text: '대기' };
  }
  function execStatus() {
    const t = triggerInfo();
    if (state.mode === 'A') {
      const s = SCEN_A[state.scenA];
      if (s.trig.type === 'dd') {
        const ready = t.dd <= s.trig.level;
        const gap = s.trig.level - t.dd; // negative until level is reached
        const lvl = '−' + Math.abs(s.trig.level) + '%';
        return {
          ready,
          detail: ready
            ? `NDX <b>${pctStr(t.dd)}</b> ≤ ${lvl} 도달`
            : `NDX ${lvl}까지 <b>−${Math.abs(gap).toFixed(1)}%p</b> 남음`,
        };
      }
      const ready = t.fedHigh <= RATE_FLOOR + 1e-9;
      return {
        ready,
        detail: ready
          ? `Fed <b>${t.fedHigh.toFixed(2)}%</b> ≤ 3.50% 충족`
          : `Fed ${t.fedLow.toFixed(2)}–${t.fedHigh.toFixed(2)}% → 3.50%까지 <b>−${(t.fedHigh - RATE_FLOOR).toFixed(2)}%p</b>`,
      };
    }
    const s = SCEN_B[state.scenB];
    if (s.trig.type === 'defend') {
      const rateOk = t.fedHigh >= 4.5;
      const heatOk = t.dd >= -3;
      const parts = [
        rateOk ? '금리 4.50% 충족' : `금리 4.50%까지 <b>−${(4.5 - t.fedHigh).toFixed(2)}%p</b>`,
        heatOk ? '고점 3% 이내' : `고점까지 <b>${pctStr(t.dd, 1)}</b>`,
      ];
      return { ready: rateOk || heatOk, detail: parts.join(' · ') };
    }
    const ready = t.fedHigh >= 5.0;
    return {
      ready,
      detail: ready ? `Fed <b>${t.fedHigh.toFixed(2)}%</b> ≥ 5.00% 충족` : `금리 5.00%까지 <b>−${(5.0 - t.fedHigh).toFixed(2)}%p</b>`,
    };
  }

  /* ------------------------------------------------------------------ */
  /* order ticket model                                                  */
  /* ------------------------------------------------------------------ */
  function computeTicket() {
    const pr = livePrices(true);
    const fx = pr.FX;
    const H = state.holdings;
    const out = { fx, sell: [], buys: [], leftUsd: 0, leftKrw: 0, note: '' };

    if (state.mode === 'A') {
      const s = SCEN_A[state.scenA];
      const held = H.portfolios.q9.positions.find((x) => x.ticker === 'SGOV').shares;
      const px = pr.SGOV;
      let shares;
      if (state.aShares != null) {
        shares = clamp(Math.floor(state.aShares), 0, held);
      } else {
        const amt = state.aAmt != null ? state.aAmt : s.sellKrw;
        shares = clamp(Math.floor((amt / fx) / px), 0, held);
      }
      const usd = shares * px;
      const krw = usd * fx;
      out.sell = [{
        ticker: 'SGOV', held, shares,
        pctOfHeld: held ? shares / held * 100 : 0,
        px, usd, krw,
        remainShares: held - shares,
        remainKrw: (held - shares) * px * fx,
      }];
      out.sellUsd = usd;
      out.sellKrw = krw;
      out.baseKrw = s.sellKrw;
      out.buys = s.buys.map(([tk, baseAmt, label]) => {
        const weight = baseAmt / s.sellKrw;
        const allocUsd = usd * weight;
        const p = pr[tk];
        const sh = Math.floor(allocUsd / p);
        const costUsd = sh * p;
        return { ticker: tk, wLabel: label, weight, allocUsd, shares: sh, px: p, costUsd, costKrw: costUsd * fx };
      });
      const spent = out.buys.reduce((a, b) => a + b.costUsd, 0);
      out.leftUsd = Math.max(0, usd - spent);
      out.leftKrw = out.leftUsd * fx;
      out.scen = s;
      if (shares >= held) out.note = '보유 SGOV 전체 한도';
      return out;
    }

    const s = SCEN_B[state.scenB];
    const v8 = H.portfolios.v8;
    let pct = 1;
    if (state.scenB === 1) {
      pct = state.sellPctB != null ? clamp(state.sellPctB, 0, 1) : 0.30;
    }
    out.pctUsed = pct;
    out.sell = v8.positions.map((pos) => {
      const p = pr[pos.ticker];
      const sh = Math.floor(pos.shares * pct);
      const usd = sh * p;
      return {
        ticker: pos.ticker, held: pos.shares, shares: sh,
        pctOfHeld: pos.shares ? sh / pos.shares * 100 : 0,
        px: p, usd, krw: usd * fx,
        remainShares: pos.shares - sh,
        remainKrw: (pos.shares - sh) * p * fx,
      };
    });
    out.sellUsd = out.sell.reduce((a, b) => a + b.usd, 0);
    out.sellKrw = out.sellUsd * fx;
    if (s.mode === 'sgov') {
      const p = pr.SGOV;
      const sh = Math.floor(out.sellUsd / p);
      const cost = sh * p;
      out.buys = [{ ticker: 'SGOV', wLabel: '전액', weight: 1, allocUsd: out.sellUsd, shares: sh, px: p, costUsd: cost, costKrw: cost * fx }];
      out.cashUsd = out.sellUsd;
    } else {
      out.cashUsd = out.sellUsd + v8.buffer_krw / fx;
      const plan = [['QQQI', 0.4545, '45.5%'], ['SGOV', 0.5455, '54.5%']];
      out.buys = plan.map(([tk, w, label]) => {
        const p = pr[tk];
        const sh = Math.floor(out.cashUsd * w / p);
        const cost = sh * p;
        return { ticker: tk, wLabel: label, weight: w, allocUsd: out.cashUsd * w, shares: sh, px: p, costUsd: cost, costKrw: cost * fx };
      });
    }
    const spent = out.buys.reduce((a, b) => a + b.costUsd, 0);
    out.leftUsd = Math.max(0, out.cashUsd - spent);
    out.leftKrw = out.leftUsd * fx;
    out.scen = s;
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* TradingView widgets                                                 */
  /* ------------------------------------------------------------------ */
  function mountTv(el, scriptSrc, cfg, fill) {
    el.innerHTML = '';
    const cont = document.createElement('div');
    cont.className = 'tradingview-widget-container';
    if (fill) cont.style.height = '100%';
    const w = document.createElement('div');
    w.className = 'tradingview-widget-container__widget';
    if (fill) w.style.height = '100%';
    const s = document.createElement('script');
    s.type = 'text/javascript';
    s.async = true;
    s.src = scriptSrc;
    s.text = JSON.stringify(cfg);
    cont.appendChild(w);
    cont.appendChild(s);
    el.appendChild(cont);
  }
  function mountTape() {
    mountTv($('#tvTape'), 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js', {
      symbols: [
        { proName: 'OANDA:NAS100USD', title: 'NDX' },
        { proName: 'OANDA:SPX500USD', title: 'SPX' },
        { proName: 'FX_IDC:USDKRW', title: 'USD/KRW' },
        { proName: 'NASDAQ:QQQI', title: 'QQQI' },
        { proName: 'NYSE:SGOV', title: 'SGOV' },
        { proName: 'NASDAQ:JEPQ', title: 'JEPQ' },
        { proName: 'NASDAQ:GPIQ', title: 'GPIQ' },
        { proName: 'AMEX:SCHD', title: 'SCHD' },
        { proName: 'AMEX:VOO', title: 'VOO' },
      ],
      showSymbolLogo: false,
      isTransparent: false,
      displayMode: 'regular',
      colorTheme: 'dark',
      locale: 'en',
      backgroundColor: '#0B0E11',
    }, false);
  }
  function mountTvChart(sym) {
    const tvSym = (state.market && state.market.tv && state.market.tv[sym]) || TV[sym];
    const mobile = window.innerWidth < 900;
    mountTv($('#tvChart'), 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js', {
      autosize: true,
      symbol: tvSym,
      interval: 'D',
      timezone: 'Asia/Seoul',
      theme: 'dark',
      style: '1',
      locale: 'en',
      backgroundColor: '#131722',
      gridColor: 'rgba(42,46,57,0.55)',
      hide_side_toolbar: mobile,
      allow_symbol_change: false,
      details: false,
      calendar: false,
      studies: [],
      support_host: 'https://www.tradingview.com',
    });
    state.chartMounted = true;
    state.chartSym = sym;
  }

  /* ------------------------------------------------------------------ */
  /* header / markets                                                    */
  /* ------------------------------------------------------------------ */
  function renderTopStatus() {
    const M = state.market;
    const ageMin = (Date.now() - Date.parse(M.updated_at)) / 60000;
    const stale = !!M.stale || ageMin > 95;
    $('#topStatus').innerHTML =
      '<span class="live-pill ws" title="TradingView 실시간 웹소켓 (Chart · 티커 테이프)"><i class="blink"></i>LIVE WS<em class="hide-sm"> · Chart</em></span>' +
      `<span class="live-pill" title="시세 API 갱신 시각 (KST · GitHub Actions 30분)"><i class="dot ${stale ? 'stale' : ''}"></i>API ${fmtKstTime(M.updated_at)} KST</span>` +
      (stale ? '<span class="stale-chip">STALE</span>' : '');
  }

  function renderMarkets() {
    const M = state.market;
    const S = pfStats(state.portfolio);
    const fx = M.fx.price;
    $$('#pfSeg button').forEach((b) => b.classList.toggle('on', b.dataset.pf === state.portfolio));
    const tb = triggerBadge();
    const badge = $('#trigBadge');
    badge.className = 'trig-badge ' + tb.cls;
    badge.innerHTML = `<span class="td"></span>트리거 ${tb.text}`;

    const leftCls = S.leftM >= 0 ? 'up' : 'down';
    $('#kpiGrid').innerHTML = `
      <div class="kpi"><div class="l">실시간 평가액</div><div class="v">${eok(S.total)}</div><div class="s">${S.p.label} · USD/KRW ${nf(fx, 2)}</div></div>
      <div class="kpi"><div class="l">추정 세후 월배당</div><div class="v">${man(S.netM)}</div><div class="s">연 ${eok(S.netY)} · 15% 원천 후</div></div>
      <div class="kpi"><div class="l">월 고정비</div><div class="v">${man(S.fixedM)}</div><div class="s">생활 200 · 양육 100 · 보험 13.6 · 안심 3.5</div></div>
      <div class="kpi"><div class="l">월 잔여</div><div class="v ${leftCls}">${(S.leftM >= 0 ? '+' : '−') + man(Math.abs(S.leftM))}</div><div class="s">지방세·태국세 ${man(S.thaiM)} 차감 후</div></div>`;

    // rates
    const R = M.rates;
    const cur = {};
    const cells = [
      { f: 'rate-fed', k: 'Fed 기준금리', big: `${R.fed_target.low.toFixed(2)}–${R.fed_target.high.toFixed(2)}%`, range: true, val: R.fed_target.high, sub: `EFFR ${R.fed_effr.value.toFixed(2)}% · ${md(R.fed_target.date)}` },
      { f: 'rate-3m', k: 'US 3M', big: `${R.us3m.value.toFixed(2)}%`, val: R.us3m.value, sub: md(R.us3m.date) },
      { f: 'rate-2y', k: 'US 2Y', big: `${R.us2y.value.toFixed(2)}%`, val: R.us2y.value, sub: md(R.us2y.date) },
      { f: 'rate-10y', k: 'US 10Y', big: `${R.us10y.value.toFixed(2)}%`, val: R.us10y.value, sub: md(R.us10y.date) },
    ];
    const LO = 3.0, HI = 5.5, tpos = (RATE_FLOOR - LO) / (HI - LO) * 100;
    let rh = '';
    cells.forEach((c) => {
      cur[c.f] = c.val;
      const pos = clamp((c.val - LO) / (HI - LO) * 100, 0, 100);
      const above = c.val > RATE_FLOOR;
      const a = Math.min(pos, tpos), b = Math.max(pos, tpos);
      rh += `<div class="rate">
        <div class="rl">${c.k}</div>
        <div class="rv ${c.range ? 'range' : ''}" data-f="${c.f}">${c.big}</div>
        <div class="rs">${c.sub}</div>
        <div class="rate-bar">
          <div class="fill ${above ? 'above' : 'below'}" style="left:${a.toFixed(1)}%;width:${(b - a).toFixed(1)}%"></div>
          <div class="tgt" style="left:${tpos}%"></div>
          <div class="pin ${above ? 'above' : 'below'}" style="left:${pos.toFixed(1)}%"></div>
        </div>
        <div class="rd ${above ? 'above' : 'below'}">${above ? `3.50%까지 −${(c.val - RATE_FLOOR).toFixed(2)}%p` : `전환선 충족 +${(RATE_FLOOR - c.val).toFixed(2)}%p`}</div>
      </div>`;
    });
    $('#ratesGrid').innerHTML = rh;
    $('#ratesMeta').textContent = `${md(R.us10y.date)} 기준 · ${(R.sources || []).join(' / ')}`;

    // drawdown
    const ndx = M.indices.NDX;
    const dd = ndx.dd_pct;
    cur['dd-ndx'] = dd;
    const w = clamp(Math.abs(dd) / 40 * 100, 0, 100);
    const t = triggerInfo();
    const nextLvl = t.stage < 3 ? -(t.stage + 1) * 10 : null;
    const footRight = nextLvl
      ? `다음 트리거 ${nextLvl}%까지 <b>−${Math.abs(nextLvl - dd).toFixed(1)}%p</b>`
      : '<b>3단계 도달</b>';
    const ticks = [-10, -20, -30];
    $('#ddCard').innerHTML = `
      <div class="dd-head">
        <div>
          <div class="dd-val ${dd < 0 ? 'down' : 'up'}" data-f="dd-ndx">${pctStr(dd)}</div>
          <div class="dd-cap">^NDX 52주 고점(ATH) 대비 낙폭</div>
        </div>
        <div class="dd-sub">현재 <b>${nf(ndx.price, 2)}</b><br>52주 고점 <b>${nf(ndx.high52, 2)}</b><br>52주 저점 <b>${nf(ndx.low52, 2)}</b></div>
      </div>
      <div class="gauge">
        <div class="gauge-track"><div class="gauge-fill" style="width:${w.toFixed(1)}%"></div></div>
        ${ticks.map((x) => `<div class="gauge-tick ${dd <= x ? 'hit' : ''}" style="left:${(Math.abs(x) / 40 * 100).toFixed(1)}%"><i>${x}</i></div>`).join('')}
        <div class="gauge-ptr" style="left:${w.toFixed(1)}%"></div>
      </div>
      <div class="dd-foot"><span>고점 0%</span><span>${footRight}</span></div>
      <div class="dd-rule">트리거 기준 · 내 평단이 아닌 <b>시장 52주 고점(ATH) 대비 ^NDX −10% / −20% / −30%</b></div>`;
    $('#ddMeta').textContent = `52주 ${md(ndx.asof)}`;

    // watchlist
    const heldMap = {};
    state.holdings.portfolios.q9.positions.forEach((p) => { heldMap[p.ticker] = p.shares; });
    state.holdings.portfolios.v8.positions.forEach((p) => { if (!heldMap[p.ticker]) heldMap[p.ticker] = p.shares; });
    const ddTag = (v) => `<span class="ddtag ${v < 0 ? 'down' : 'up'}" data-f="dd-KEY">52W ${pctStr(v, 1)}</span>`;
    const wl = [];
    wl.push('<div class="wl-group">지수 · 환율</div>');
    ['NDX', 'SPX'].forEach((k) => {
      const d = M.indices[k];
      const ddv = d.drawdown_52w_pct != null ? d.drawdown_52w_pct : d.dd_pct;
      cur['px-' + k] = d.price; cur['chg-' + k] = d.chg_pct; cur['dd-' + k] = ddv;
      wl.push(`<div class="wl-row" data-action="openChart" data-sym="${k}">
        <div class="wl-l"><div class="wl-tk">${k}</div><div class="wl-nm">${d.name}</div></div>
        <div class="wl-spark">${sparkSVG(d.spark, d.chg_pct >= 0)}</div>
        <div class="wl-r"><div class="wl-px" data-f="px-${k}">${nf(d.price, 2)}</div><div class="badge-row"><span class="chg ${cls(d.chg_pct)}" data-f="chg-${k}">${sgnPct(d.chg_pct)}</span>${ddTag(ddv).replace('KEY', k)}</div></div>
      </div>`);
    });
    {
      const fxDd = M.fx.high52 ? (M.fx.price / M.fx.high52 - 1) * 100 : 0;
      cur['px-FX'] = M.fx.price; cur['chg-FX'] = M.fx.chg_pct; cur['dd-FX'] = fxDd;
      wl.push(`<div class="wl-row static">
        <div class="wl-l"><div class="wl-tk">USD/KRW</div><div class="wl-nm">원/달러 환율</div></div>
        <div class="wl-spark">${sparkSVG(M.fx.spark, M.fx.chg_pct >= 0)}</div>
        <div class="wl-r"><div class="wl-px" data-f="px-FX">${nf(M.fx.price, 2)}</div><div class="badge-row"><span class="chg ${cls(M.fx.chg_pct)}" data-f="chg-FX">${sgnPct(M.fx.chg_pct)}</span>${ddTag(fxDd).replace('KEY', 'FX')}</div></div>
      </div>`);
    }
    wl.push('<div class="wl-group" style="margin-top:8px">ETF · 보유</div>');
    ['QQQI', 'SGOV', 'JEPQ', 'GPIQ', 'SPYI', 'SCHD', 'VOO'].forEach((tk) => {
      const e = M.etfs[tk];
      const ddv = e.drawdown_52w_pct != null ? e.drawdown_52w_pct : e.dd_pct;
      cur['px-' + tk] = e.price; cur['chg-' + tk] = e.chg_pct; cur['dd-' + tk] = ddv;
      wl.push(`<div class="wl-row" data-action="openChart" data-sym="${tk}">
        <div class="wl-l"><div class="wl-tk">${tk}<i>${nf(heldMap[tk] || 0)}주</i></div><div class="wl-nm">${SHORT_NAME[tk] || e.name}</div></div>
        <div class="wl-spark">${sparkSVG(e.spark, e.chg_pct >= 0)}</div>
        <div class="wl-r"><div class="wl-px" data-f="px-${tk}">$${nf(e.price, 2)}</div><div class="badge-row"><span class="chg ${cls(e.chg_pct)}" data-f="chg-${tk}">${sgnPct(e.chg_pct)}</span>${ddTag(ddv).replace('KEY', tk)}</div></div>
      </div>`);
    });
    $('#watchlist').innerHTML = wl.join('');

    // 52W drawdown ranking (all tickers, deepest first)
    const ranks = [['NDX', ndx.dd_pct], ['SPX', M.indices.SPX.dd_pct]];
    ['QQQI', 'SGOV', 'JEPQ', 'GPIQ', 'SPYI', 'SCHD', 'VOO'].forEach((tk) => {
      const e = M.etfs[tk];
      ranks.push([tk, e.drawdown_52w_pct != null ? e.drawdown_52w_pct : e.dd_pct]);
    });
    ranks.sort((a, b) => a[1] - b[1]);
    let rk = '<div class="rk-row rk-head"><span class="rk-t">티커</span><span class="rk-m">52주 고점(ATH) 대비 낙폭 · 0 → −40%</span><span class="rk-v">낙폭</span></div>';
    ranks.forEach(([tk, v]) => {
      const bw = clamp(Math.abs(v) / 40 * 100, 0, 100);
      cur['rk-' + tk] = v;
      rk += `<div class="rk-row"><span class="rk-t">${tk}</span><span class="rk-bar"><span class="rk-fill" style="width:${bw.toFixed(1)}%"></span></span><span class="rk-v" data-f="rk-${tk}">${pctStr(v, 1)}</span></div>`;
    });
    $('#ddRank').innerHTML = rk;
    applyFlash(cur);
  }

  /* ------------------------------------------------------------------ */
  /* chart tab                                                           */
  /* ------------------------------------------------------------------ */
  function renderChartHead() {
    const M = state.market;
    const sym = state.symbol;
    $('#symBar').innerHTML = SYMBOL_ORDER.map((s) => `<button class="sym-chip ${s === sym ? 'on' : ''}" data-action="sym" data-sym="${s}">${s}</button>`).join('');

    const cur = {};
    let qh = '', specs = '';
    if (sym === 'NDX' || sym === 'SPX') {
      const d = M.indices[sym];
      const chgAbs = d.price - d.prev_close;
      const ddv = d.drawdown_52w_pct != null ? d.drawdown_52w_pct : d.dd_pct;
      cur['quote-px'] = d.price; cur['quote-chg'] = d.chg_pct; cur['quote-dd'] = ddv;
      qh = `<div class="quote-head">
        <div class="quote-l"><div class="quote-name">${d.name}</div><div class="quote-sub">${INDEX_SUB[sym] || d.tv}</div></div>
        <div class="quote-r"><div class="quote-px" data-f="quote-px">${nf(d.price, 2)}</div><div class="quote-chg ${cls(d.chg_pct)}" data-f="quote-chg">${signNum(chgAbs, 2)} (${sgnPct(d.chg_pct)})</div><div class="badge-row"><span class="ddtag ${ddv < 0 ? 'down' : 'up'}" data-f="quote-dd">52W High ${pctStr(ddv, 1)}</span></div></div>
      </div>`;
      const rng = d.pos_52w_pct != null ? d.pos_52w_pct : rangePos(d.price, d.low52, d.high52);
      specs = `
        <div class="spec"><div class="sl">1일 등락</div><div class="sv ${cls(d.chg_pct)}">${sgnPct(d.chg_pct)}</div><div class="ss">전일 ${nf(d.prev_close, 2)}</div></div>
        <div class="spec"><div class="sl">52주 고점 대비</div><div class="sv ${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv)}</div><div class="ss">ATH ${nf(d.high52, 2)}</div></div>
        <div class="spec"><div class="sl">52주 범위</div><div class="sv">${rng.toFixed(0)}%</div><div class="rng"><div class="fill" style="width:${rng.toFixed(1)}%"></div><div class="pin" style="left:${rng.toFixed(1)}%"></div></div><div class="rng-lab"><span>${nf(d.low52, 2)}</span><span>${nf(d.high52, 2)}</span></div></div>
        <div class="spec"><div class="sl">52주 저점</div><div class="sv">${nf(d.low52, 2)}</div><div class="ss">저점 대비 +${((d.price / d.low52 - 1) * 100).toFixed(1)}%</div></div>`;
    } else {
      const e = M.etfs[sym];
      const chgAbs = e.price - e.prev_close;
      const y = effYield(sym);
      const ddv = e.drawdown_52w_pct != null ? e.drawdown_52w_pct : e.dd_pct;
      cur['quote-px'] = e.price; cur['quote-chg'] = e.chg_pct; cur['quote-dd'] = ddv;
      qh = `<div class="quote-head">
        <div class="quote-l"><div class="quote-name">${e.long_name || e.name}</div><div class="quote-sub">${e.tv} · ${e.exchange}</div></div>
        <div class="quote-r"><div class="quote-px" data-f="quote-px">$${nf(e.price, 2)}</div><div class="quote-chg ${cls(e.chg_pct)}" data-f="quote-chg">${signNum(chgAbs, 2)} (${sgnPct(e.chg_pct)})</div><div class="badge-row"><span class="ddtag ${ddv < 0 ? 'down' : 'up'}" data-f="quote-dd">52W High ${pctStr(ddv, 1)}</span></div></div>
      </div>`;
      const rng = e.pos_52w_pct != null ? e.pos_52w_pct : rangePos(e.price, e.low52, e.high52);
      const fx = M.fx.price;
      const hq = state.holdings.portfolios.q9.positions.find((x) => x.ticker === sym);
      const hv = state.holdings.portfolios.v8.positions.find((x) => x.ticker === sym);
      const hold = hq ? { shares: hq.shares, pf: 'QQQI+SGOV' } : hv ? { shares: hv.shares, pf: 'v8' } : null;
      const holdSpec = hold
        ? `<div class="spec"><div class="sl">보유 · ${hold.pf}</div><div class="sv">${nf(hold.shares)}주</div><div class="ss">${eok(hold.shares * e.price * fx)}</div></div>`
        : '<div class="spec"><div class="sl">보유</div><div class="sv">—</div><div class="ss">보유 없음</div></div>';
      specs = `
        <div class="spec"><div class="sl">1일 등락</div><div class="sv ${cls(e.chg_pct)}">${sgnPct(e.chg_pct)}</div><div class="ss">전일 $${nf(e.prev_close, 2)}</div></div>
        <div class="spec"><div class="sl">52주 고점 대비</div><div class="sv ${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv)}</div><div class="ss">ATH $${nf(e.high52, 2)}</div></div>
        <div class="spec"><div class="sl">TTM 배당률</div><div class="sv">${y.toFixed(2)}%</div><div class="ss">주당 $${(e.div_ttm || 0).toFixed(3)} · TTM</div></div>
        <div class="spec"><div class="sl">52주 범위</div><div class="sv">${rng.toFixed(0)}%</div><div class="rng"><div class="fill" style="width:${rng.toFixed(1)}%"></div><div class="pin" style="left:${rng.toFixed(1)}%"></div></div><div class="rng-lab"><span>${nf(e.low52, 2)}</span><span>${nf(e.high52, 2)}</span></div></div>
        ${holdSpec}`;
    }
    $('#quoteHead').innerHTML = qh;
    $('#chartSpecs').innerHTML = specs;
    applyFlash(cur);
  }

  /* ------------------------------------------------------------------ */
  /* signals tab                                                         */
  /* ------------------------------------------------------------------ */
  function renderCalcTop() {
    const M = state.market;
    const pr = livePrices(true);
    const ndx = M.indices.NDX;
    const ft = M.rates.fed_target;
    let h = `<div class="seg" style="grid-template-columns:1fr 1fr">
      <button class="${state.mode === 'A' ? 'on' : ''}" data-action="mode" data-mode="A">QQQI+SGOV → v8</button>
      <button class="${state.mode === 'B' ? 'on' : ''}" data-action="mode" data-mode="B">v8 → QQQI+SGOV</button>
    </div>`;
    h += `<div class="calc-now"><span>NDX</span> <b class="${ndx.dd_pct < 0 ? 'down' : 'up'}">${pctStr(ndx.dd_pct)}</b> <span>고점 대비</span><em>·</em><span>Fed</span> <b>${ft.low.toFixed(2)}–${ft.high.toFixed(2)}%</b><em>·</em><span>USD/KRW</span> <b>${nf(pr.FX, 2)}</b></div>`;
    h += '<div class="scen-grid">';
    if (state.mode === 'A') {
      [1, 2, 3, 4].forEach((id) => {
        const s = SCEN_A[id];
        h += `<button class="scen ${state.scenA === id ? 'on' : ''}" data-action="scen" data-scen="${id}"><div class="t">${s.title}</div><div class="s">${s.short}</div></button>`;
      });
    } else {
      [1, 2].forEach((id) => {
        const s = SCEN_B[id];
        h += `<button class="scen ${state.scenB === id ? 'on' : ''}" data-action="scen" data-scen="${id}"><div class="t">${s.title}</div><div class="s">${s.short}</div></button>`;
      });
    }
    h += '</div>';
    $('#calcTop').innerHTML = h;
  }

  function renderCalcBody() {
    const c = computeTicket();
    const st = execStatus();
    let h = `<div class="calc-status"><span class="exec-badge ${st.ready ? 'ready' : 'wait'}">${st.ready ? 'EXECUTION READY' : 'STANDBY'}</span><span class="st-text">${st.detail}</span></div>`;

    if (state.mode === 'A') {
      const sr = c.sell[0];
      const s = c.scen;
      const ofTotal = sr.krw / 550000000 * 100;
      h += `<div class="ticket sell">
        <div class="tk-head"><span class="side sell">SELL</span><b>SGOV 매도</b><span class="meta">${(sr.krw / 1e8).toFixed(2)}억 · 총자산 ${ofTotal.toFixed(1)}%</span></div>
        <div class="tk-big">
          <div class="tk-big-l"><span class="tk-tk">SGOV</span><span class="tk-sub">보유 ${nf(sr.held)}주 중 ${sr.pctOfHeld.toFixed(1)}%</span></div>
          <div class="tk-big-r"><b class="down">${nf(sr.shares)}주</b><span>매도 주수</span></div>
        </div>
        <div class="tr"><span class="l">현재가</span><span class="v">$${nf(sr.px, 2)}</span></div>
        <div class="tr"><span class="l">예상 매도액</span><span class="v">$${nf(sr.usd, 2)} <i>·</i> ₩${nf(sr.krw)}</span></div>
        <div class="tr"><span class="l">매도 후 잔여</span><span class="v">${nf(sr.remainShares)}주 <i>·</i> ₩${nf(sr.remainKrw)}</span></div>
      </div>`;
    } else {
      const s = c.scen;
      const pctShown = state.scenB === 2 ? 100 : c.pctUsed * 100;
      const pctLabel = state.scenB === 2 ? '전량 100% · 버퍼 0.25억 합산' : `각 ${nf(pctShown, pctShown % 1 ? 1 : 0)}%`;
      h += `<div class="ticket sell">
        <div class="tk-head"><span class="side sell">SELL</span><b>v8 5종목 매도</b><span class="meta">${pctLabel}</span></div>
        <div class="tax-warn"><i>⚠</i><span>양도세 주의 · 해외주식 연 250만 원 공제 후 초과 차익 22%</span></div>`;
      c.sell.forEach((sr) => {
        if (sr.shares <= 0) return;
        h += `<div class="sell-row">
          <div class="br-top"><span class="br-tk">${sr.ticker}</span><span class="br-w">${nf(pctShown, pctShown % 1 ? 1 : 0)}%</span><span class="br-sh sell">${nf(sr.shares)}주</span></div>
          <div class="br-sub"><span>잔여 ${nf(sr.remainShares)}주 · @$${nf(sr.px, 2)}</span><span>$${nf(sr.usd, 2)} · ₩${nf(sr.krw)}</span></div>
        </div>`;
      });
      h += `<div class="tr total"><span class="l">매도 합계</span><span class="v">$${nf(c.sellUsd, 2)} <i>·</i> ₩${nf(c.sellKrw)}</span></div></div>`;
    }

    const buyTitle = state.mode === 'A' ? '목표 ETF 매수' : (state.scenB === 1 ? 'SGOV 매수' : 'QQQI + SGOV 매수');
    const buyMeta = state.mode === 'A' ? '비중 배분' : (state.scenB === 1 ? '매도 대금 전액' : '버퍼 합산');
    h += `<div class="ticket buy"><div class="tk-head"><span class="side buy">BUY</span><b>${buyTitle}</b><span class="meta">${buyMeta}</span></div>`;
    c.buys.forEach((b) => {
      h += `<div class="buy-row">
        <div class="br-top"><span class="br-tk">${b.ticker}</span><span class="br-w">${b.wLabel}</span><span class="br-sh buy">${nf(b.shares)}주</span></div>
        <div class="br-sub"><span>현재가 $${nf(b.px, 2)}</span><span>$${nf(b.costUsd, 2)} · ₩${nf(b.costKrw)}</span></div>
      </div>`;
    });
    h += `<div class="cash-row"><span class="l">미체결 잔여 현금</span><span class="v">$${nf(c.leftUsd, 2)} · ₩${nf(c.leftKrw)}</span></div></div>`;
    if (c.note) h += `<div class="calc-note">${c.note}</div>`;
    $('#calcBody').innerHTML = h;
  }

  function renderCalcInputs() {
    let h = '';
    if (state.mode === 'A') {
      const c = computeTicket();
      const sr = c.sell[0];
      h = `<div class="calc-inputs">
        <div class="field"><label>매도 금액 (₩) 직접 입력</label><input data-input="amt" inputmode="numeric" value="${Math.round(sr.krw)}"></div>
        <div class="field"><label>SGOV 매도 주수 (주)</label><input data-input="shares" inputmode="numeric" value="${sr.shares}"></div>
      </div>
      <div class="calc-tools"><button class="link-btn" data-action="reset-amt">시나리오 기본값으로 초기화</button><span class="sp"></span><span class="dim" style="font-size:10.5px;font-weight:600">금액 · 주수 둘 중 하나만 바꿔도 즉시 재계산</span></div>`;
    } else if (state.scenB === 1) {
      const pct = state.sellPctB != null ? state.sellPctB * 100 : 30;
      h = `<div class="calc-inputs">
        <div class="field"><label>매도 비율 (% · 각 종목)</label><input data-input="pct" inputmode="decimal" value="${nf(pct, pct % 1 ? 1 : 0)}"></div>
      </div>
      <div class="calc-tools"><button class="link-btn" data-action="reset-amt">30%로 초기화</button></div>`;
    } else {
      h = `<div class="calc-inputs"><div class="field" style="grid-column:1/-1"><label>전환 규칙</label><input disabled value="v8 전량 + 버퍼 0.25억 → QQQI 45.5% · SGOV 54.5%"></div></div>`;
    }
    $('#calcInputs').innerHTML = h;
  }

  function renderCalcManual() {
    const M = state.market;
    const keys = ['FX', 'QQQI', 'SGOV', 'JEPQ', 'GPIQ', 'SPYI', 'SCHD', 'VOO'];
    const live = { FX: M.fx.price };
    Object.keys(M.etfs).forEach((tk) => { live[tk] = M.etfs[tk].price; });
    const nOv = Object.keys(state.overrides).length;
    let h = `<div class="calc-tools"><button class="link-btn ${state.manualOpen ? '' : 'mut'}" data-action="manual">${state.manualOpen ? '▾' : '▸'} 호가 직접 입력 (증권사 실제 시세 덮어쓰기)</button><span class="sp"></span>${nOv ? `<span class="dim" style="font-size:10.5px;font-weight:700">${nOv}개 덮어씀</span>` : ''}<button class="link-btn mut" data-action="reset-px" ${nOv ? '' : 'style="visibility:hidden"'}>초기화</button></div>`;
    h += `<div class="manual ${state.manualOpen ? 'open' : ''}">`;
    h += `<div class="manual-note">주문 직전 증권사 호가를 넣으면 그 가격으로 주수를 다시 계산합니다. 비워두면 실시간 스냅샷(${fmtKstTime(M.updated_at)} KST 갱신) 사용.</div>`;
    h += '<div class="manual-grid">';
    keys.forEach((k) => {
      const ov = state.overrides[k];
      const label = k === 'FX' ? 'USD/KRW' : `${k} ($)`;
      h += `<div class="field"><label>${label}</label><input data-input="px" data-key="${k}" inputmode="decimal" placeholder="${nf(live[k], 2)}" value="${ov != null ? ov : ''}"></div>`;
    });
    h += '</div></div>';
    $('#calcManual').innerHTML = h;
  }

  function renderPlaybook() {
    const qqqiShares = state.holdings.portfolios.q9.positions.find((x) => x.ticker === 'QQQI').shares;
    const items = state.mode === 'A' ? [
      '미국 정규장에만 주문 — KST <b>23:30~06:00</b> (서머타임 22:30~05:00) · 프리/애프터 금지',
      '시장가 대신 <b>지정가</b> — SGOV 스프레드 0.01% · QQQI 0.02%',
      'SGOV 매도 체결 → <b>예수금(USD)</b> 확인 → 목표 ETF 순차 지정가 매수 (통합증거금·미수 주의)',
      `<b>QQQI ${nf(qqqiShares)}주 매도 0주</b> · 물타기 금지 (원금 보존)`,
      '마지막 SGOV 약 <b>0.25억(약 186주)</b>은 비상 버퍼로 유지',
    ] : [
      '미국 정규장에만 주문 — KST <b>23:30~06:00</b> (서머타임 22:30~05:00) · 프리/애프터 금지',
      'v8 5종목 <b>지정가</b> 매도 — SCHD·VOO 0.01% · 커버드콜 0.02~0.05%',
      '매도 체결 → <b>예수금(USD)</b> 확인 → SGOV(또는 QQQI+SGOV) 순차 지정가 매수',
      '해외주식 <b>양도소득세</b> — 연 250만 원 공제 후 초과 차익 22% · 매도 전 연간 실현손익 확인',
      '기존 버퍼 <b>0.25억</b>은 SGOV에 합산해 비상 버퍼로 유지',
    ];
    $('#playbook').innerHTML = items.map((t, i) => `<div class="pb-item"><span class="n">${i + 1}</span><div>${t}</div></div>`).join('');
  }

  function renderPrinciples() {
    $('#principles').innerHTML = `
      <div class="princ"><div class="pk">QQQI 2.5억</div><div class="pv">매도 0원 <em>· 물타기 금지</em></div></div>
      <div class="princ"><div class="pk">SGOV 3.0억</div><div class="pv">이 돈만 헐어 v8 매수</div></div>`;
  }

  function renderStages() {
    const dd = state.market.indices.NDX.dd_pct;
    const etfs = state.market.etfs;
    const defs = [
      { lvl: -10, title: '−10%', sell: ['SGOV 1.0억', '18.2%'], buys: [['SCHD', '5,000만', '9.1%'], ['VOO', '5,000만', '9.1%']], tag: '' },
      { lvl: -20, title: '−20%', sell: ['SGOV 1.0억', '18.2%'], buys: [['GPIQ', '5,000만', '9.1%'], ['SPYI', '5,000만', '9.1%']], tag: '' },
      { lvl: -30, title: '−30%', sell: ['SGOV 0.75억', '13.6%'], buys: [['JEPQ', '2,500만', '4.5%'], ['SPYI', '2,500만', '4.5%'], ['SCHD', '2,500만', '4.5%']], tag: '버퍼 0.25억 유지' },
    ];
    $('#stages').innerHTML = defs.map((d) => {
      const hit = dd <= d.lvl;
      const gap = d.lvl - dd;
      const nowStr = d.buys.map((b) => {
        const e = etfs[b[0]];
        const ddv = e && (e.drawdown_52w_pct != null ? e.drawdown_52w_pct : e.dd_pct);
        return `<b>${b[0]}</b> <b class="${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv, 1)}</b>`;
      }).join(' · ');
      return `<div class="stage ${hit ? 'hit' : ''}">
        <div class="st-top"><span class="st-lvl">${d.title}</span><span class="st-hit ${hit ? 'on' : ''}">${hit ? '도달' : '대기'}</span><span class="st-wait">${hit ? 'NDX ' + pctStr(dd) : '−' + Math.abs(gap).toFixed(1) + '%p 남음'}</span></div>
        <div class="st-flow"><span class="sellp">${d.sell[0]}</span><span class="token">${d.sell[1]}</span><span class="arrow">→</span>${d.buys.map((b) => `<span class="buyp">${b[0]} ${b[1]}</span><span class="token">${b[2]}</span>`).join('')}${d.tag ? `<span class="token">${d.tag}</span>` : ''}</div>
        <div class="st-now"><span>대상 현재 52주 고점 대비 낙폭 ·</span> ${nowStr}</div>
      </div>`;
    }).join('');
    $('#trigRule').innerHTML = '트리거 기준 · <b>시장 52주 고점(ATH) 대비 ^NDX −10% / −20% / −30%</b> <span>내 평단 기준 아님</span>';
  }

  function renderRateRule() {
    const ft = state.market.rates.fed_target;
    const ready = ft.high <= RATE_FLOOR;
    const lines = [
      ['현재 Fed 목표', `${ft.low.toFixed(2)}–${ft.high.toFixed(2)}%`],
      ['전환 조건', 'Fed 목표 상단 ≤ 3.50%'],
      ['실행', 'SGOV 2.75억 매도 → v8 비중 전량 전환'],
      ['유지 버퍼', 'SGOV 0.25억 (약 186주)'],
      ['거리', ready ? '전환선 충족' : `3.50%까지 −${(ft.high - RATE_FLOOR).toFixed(2)}%p`],
    ];
    $('#rateRule').innerHTML = lines.map(([l, v]) => `<div class="rule-line"><span>${l}</span><b>${v}</b></div>`).join('');
  }

  function renderFinalWeights() {
    const items = [['JEPQ', 0.20], ['GPIQ', 0.20], ['SPYI', 0.30], ['SCHD', 0.20], ['VOO', 0.10]];
    let h = '<div class="wbar">' + items.map(([tk, w]) => `<div style="width:${w * 100}%;background:${COLORS[tk]}">${tk}</div>`).join('') + '</div>';
    h += '<div class="wleg">' + items.map(([tk, w]) => `<span><i style="background:${COLORS[tk]}"></i>${tk}<b>${Math.round(w * 100)}%</b></span>`).join('') + '</div>';
    $('#finalWeights').innerHTML = h;
  }

  function renderSignals() {
    renderCalcTop();
    renderCalcBody();
    renderCalcInputs();
    renderCalcManual();
    renderPlaybook();
    renderPrinciples();
    renderStages();
    renderRateRule();
    renderFinalWeights();
    $('#calcMeta').textContent = `기준 ${fmtKstTime(state.market.updated_at)} KST`;
    $('#ladderMeta').textContent = `NDX ${pctStr(state.market.indices.NDX.dd_pct)}`;
  }

  /* ------------------------------------------------------------------ */
  /* portfolio tab                                                       */
  /* ------------------------------------------------------------------ */
  function renderPortfolio() {
    const H = state.holdings;
    const A = pfStats('q9');
    const B = pfStats('v8');
    const st = H.stress;
    const fm = (x) => (Math.abs(x) / 1e4).toFixed(1) + '만';
    const sm = (x) => (x >= 0 ? '+' : '−') + fm(x);
    const stress = (s) => `${s.loss_krw >= 1e8 ? '−' + (s.loss_krw / 1e8).toFixed(2) + '억' : '−' + Math.round(s.loss_krw / 1e4).toLocaleString('en-US') + '만'}<small>${s.pct.toFixed(1)}%</small>`;

    let h = `<div class="cmp-head"><span>월 기준</span><span class="${state.portfolio === 'q9' ? 'on' : ''}">QQQI+SGOV</span><span class="${state.portfolio === 'v8' ? 'on' : ''}">v8</span></div>`;
    const rows = [
      ['세후 월배당', fm(A.netM), fm(B.netM), 'big', ''],
      ['지방세 월할', '−' + fm(A.localM), '−' + fm(B.localM), 'dimrow', ''],
      ['태국세 월할', '−' + fm(A.thaiM), '−' + fm(B.thaiM), 'dimrow', ''],
      ['고정비', '−' + fm(A.fixedM), '−' + fm(B.fixedM), 'dimrow', ''],
      ['월 잔여', sm(A.leftM), sm(B.leftM), 'big', 'left'],
    ];
    rows.forEach(([l, a, b, rcls, flag]) => {
      const ac = flag === 'left' ? (A.leftM >= 0 ? 'up' : 'down') : '';
      const bc = flag === 'left' ? (B.leftM >= 0 ? 'up' : 'down') : '';
      h += `<div class="cmp-row ${rcls}"><span class="cl">${l}</span><span class="cv ${ac}">${a}</span><span class="cv ${bc}">${b}</span></div>`;
    });
    h += `<div class="cmp-row"><span class="cl">−30% 스트레스</span><span class="cv down">${stress(st.q9)}</span><span class="cv down">${stress(st.v8)}</span></div>`;
    h += `<div class="cmp-row"><span class="cl">현금 실탄</span><span class="cv">${(st.q9.ammo_krw / 1e8).toFixed(2)}억</span><span class="cv">${(st.v8.ammo_krw / 1e8).toFixed(2)}억</span></div>`;
    $('#cmpCard').innerHTML = h;

    // holdings donut
    const S = pfStats(state.portfolio);
    const segs = S.rows.map((r) => ({ ticker: r.ticker, val: r.valKrw, color: COLORS[r.ticker] || '#888', shares: r.shares }));
    if (S.p.buffer_krw > 0) segs.push({ ticker: 'CASH', val: S.p.buffer_krw, color: COLORS.CASH, shares: 0 });
    const total = S.total;
    const C = 2 * Math.PI * 46;
    let acc = 0, circles = '';
    segs.forEach((s) => {
      const len = C * s.val / total;
      const dash = Math.max(len - 2, 0.5);
      circles += `<circle cx="62" cy="62" r="46" fill="none" stroke="${s.color}" stroke-width="14" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 62 62)"/>`;
      acc += len;
    });
    let hh = `<div class="seg" style="margin-bottom:10px;max-width:320px"><button class="${state.portfolio === 'q9' ? 'on' : ''}" data-action="pf" data-pf="q9">QQQI+SGOV</button><button class="${state.portfolio === 'v8' ? 'on' : ''}" data-action="pf" data-pf="v8">v8 기본형</button></div>`;
    hh += `<div class="hold-grid"><div class="donut-wrap"><svg viewBox="0 0 124 124" role="img" aria-label="보유 비중 도넛"><circle cx="62" cy="62" r="46" fill="none" stroke="#1C2127" stroke-width="14"/>${circles}</svg><div class="donut-center"><b>${eok(total)}</b><span>평가액</span></div></div><div class="hold-list">`;
    segs.forEach((s) => {
      const w = s.val / total * 100;
      if (s.ticker === 'CASH') {
        hh += `<div class="hold-row"><i style="background:${s.color}"></i><span class="ht">현금</span><span class="hs">버퍼 · ${w.toFixed(1)}%</span><span class="hv">${eok(s.val)}</span></div>`;
      } else {
        hh += `<div class="hold-row"><i style="background:${s.color}"></i><span class="ht">${s.ticker}</span><span class="hs">${nf(s.shares)}주 · ${w.toFixed(1)}%</span><span class="hv">${eok(s.val)}</span></div>`;
      }
    });
    hh += '</div></div>';
    $('#holdCard').innerHTML = hh;
    $('#holdMeta').textContent = S.p.label;

    // synced holdings snapshot
    const q = H.portfolios.q9, v = H.portfolios.v8;
    const ql = q.positions.map((p) => `<b>${p.ticker}</b> ${nf(p.shares)}주`).join(' · ');
    const vl = v.positions.map((p) => `<b>${p.ticker}</b> ${nf(p.shares)}`).join(' · ');
    let sh = `<div class="sync-block"><div class="sync-name">${q.code}<span>합계 ₩${nf(q.ref_total_krw)}</span></div><div class="sync-lines">${ql}<br>당시 비중 QQQI 45.46% · SGOV 54.54% · ₩/$ ${nf(H.fx_ref, 2)}</div></div>`;
    sh += `<div class="sync-block"><div class="sync-name">${v.code}<span>투자 ₩${nf(v.ref_total_krw - v.buffer_krw)}</span></div><div class="sync-lines">${vl}<br>+ 현금 버퍼 ₩${nf(v.buffer_krw)} = ₩${nf(v.ref_total_krw)}</div></div>`;
    sh += `<div class="sync-note">스냅샷 동기화 기준일: ${H.as_of} · 숫자만 data/holdings.json에서 수동 갱신 (브로커 API 자동 쓰기 없음)</div>`;
    $('#syncCard').innerHTML = sh;

    $('#checkCard').innerHTML = CHECKS.map(([t, s], i) => `<div class="chk"><span class="n">${i + 1}</span><div><div class="ct">${t}</div><div class="cs">${s}</div></div></div>`).join('');
  }

  /* ------------------------------------------------------------------ */
  /* wiring                                                              */
  /* ------------------------------------------------------------------ */
  function renderAll() {
    renderTopStatus();
    renderMarkets();
    renderChartHead();
    renderSignals();
    renderPortfolio();
    $('#foot').textContent = '데이터 Yahoo Finance · FRED · U.S. Treasury · NY Fed · TradingView 실시간 위젯 — 30분 자동 갱신 · 투자 판단 참고용';
  }

  function switchTab(tab) {
    state.tab = tab;
    $$('.panel').forEach((p) => p.classList.toggle('on', p.id === 'panel-' + tab));
    $$('#topNav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $$('#bottomNav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    if (tab === 'chart') {
      if (!state.chartMounted || state.chartSym !== state.symbol) mountTvChart(state.symbol);
    }
    window.scrollTo(0, 0);
  }

  function setSymbol(sym) {
    state.symbol = sym;
    renderChartHead();
    if (state.tab === 'chart') mountTvChart(sym);
  }

  function renderCalcAll() {
    renderCalcTop();
    renderCalcBody();
    renderCalcInputs();
    renderCalcManual();
  }

  function refreshCalcAfterInput(otherKind) {
    renderCalcBody();
    const c = computeTicket();
    if (otherKind === 'shares') {
      const el = document.querySelector('[data-input="shares"]');
      if (el) el.value = c.sell[0].shares;
    } else if (otherKind === 'amt') {
      const el = document.querySelector('[data-input="amt"]');
      if (el) el.value = Math.round(c.sell[0].krw);
    }
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) { switchTab(tabBtn.dataset.tab); return; }
      const el = e.target.closest('[data-action]');
      if (!el || !state.market) return;
      const act = el.dataset.action;
      if (act === 'pf') {
        state.portfolio = el.dataset.pf;
        renderMarkets();
        renderPortfolio();
      } else if (act === 'sym') {
        setSymbol(el.dataset.sym);
      } else if (act === 'openChart') {
        switchTab('chart');
        setSymbol(el.dataset.sym);
      } else if (act === 'mode') {
        state.mode = el.dataset.mode;
        state.aAmt = null; state.aShares = null; state.sellPctB = null;
        renderCalcAll();
        renderPlaybook();
      } else if (act === 'scen') {
        const id = Number(el.dataset.scen);
        if (state.mode === 'A') state.scenA = id; else state.scenB = id;
        state.aAmt = null; state.aShares = null; state.sellPctB = null;
        renderCalcAll();
      } else if (act === 'reset-amt') {
        state.aAmt = null; state.aShares = null; state.sellPctB = null;
        renderCalcAll();
      } else if (act === 'reset-px') {
        state.overrides = {};
        renderCalcAll();
      } else if (act === 'manual') {
        state.manualOpen = !state.manualOpen;
        renderCalcManual();
      }
    });

    document.addEventListener('input', (e) => {
      const t = e.target;
      if (!t.dataset || !t.dataset.input || !state.market) return;
      const kind = t.dataset.input;
      if (kind === 'amt') {
        const v = parseFloat(t.value.replace(/[^0-9.]/g, ''));
        if (isFinite(v) && v > 0) { state.aAmt = v; state.aShares = null; } else { state.aAmt = null; }
        refreshCalcAfterInput('shares');
      } else if (kind === 'shares') {
        const v = parseInt(t.value.replace(/[^0-9]/g, ''), 10);
        if (isFinite(v) && v >= 0) { state.aShares = v; state.aAmt = null; } else { state.aShares = null; }
        refreshCalcAfterInput('amt');
      } else if (kind === 'pct') {
        const v = parseFloat(t.value.replace(/[^0-9.]/g, ''));
        state.sellPctB = isFinite(v) ? clamp(v, 0, 100) / 100 : null;
        renderCalcBody();
      } else if (kind === 'px') {
        const key = t.dataset.key;
        const v = parseFloat(t.value.replace(/[^0-9.]/g, ''));
        if (isFinite(v) && v > 0) state.overrides[key] = v; else delete state.overrides[key];
        const rb = document.querySelector('[data-action="reset-px"]');
        if (rb) rb.style.visibility = Object.keys(state.overrides).length ? 'visible' : 'hidden';
        renderCalcBody();
        renderCalcTop();
      }
    });
  }

  async function load() {
    try {
      const bust = '?t=' + Date.now();
      const [m, h] = await Promise.all([
        fetch('./data/market.json' + bust, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('market.json ' + r.status); return r.json(); }),
        fetch('./data/holdings.json' + bust, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('holdings.json ' + r.status); return r.json(); }),
      ]);
      state.market = m;
      state.holdings = h;
      renderAll();
    } catch (err) {
      $('#kpiGrid').innerHTML = `<div class="err-box" style="grid-column:1/-1">시세 데이터를 불러오지 못했습니다 (${err.message}). 잠시 후 새로고침하세요.</div>`;
    }
  }

  function init() {
    mountTape();
    bindEvents();
    load();
    const rb = $('#refreshBtn');
    if (rb) {
      rb.addEventListener('click', async () => {
        rb.classList.add('spin');
        await load();
        setTimeout(() => rb.classList.remove('spin'), 700);
      });
    }
    // 60s polling of data/market.json (REST refresh from GitHub Actions); skipped while typing
    setInterval(() => {
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
      load();
    }, 60000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
