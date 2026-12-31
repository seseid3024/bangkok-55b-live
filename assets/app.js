/* 온새미로 — 화면 (빌드 없음) */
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
    USDKRW: 'FX_IDC:USDKRW', USDTHB: 'FX_IDC:USDTHB',
  };
  const FX_META = {
    USDKRW: { field: 'fx', name: '원/달러', sub: 'USD/KRW 환율 · TradingView FX_IDC', unit: '원' },
    USDTHB: { field: 'fx_thb', name: '달러/바트', sub: 'USD/THB 환율 · TradingView FX_IDC', unit: '฿' },
  };
  const INDEX_SUB = {
    NDX: '차트는 CFD(OANDA) 실시간 · 낙폭은 52주 고점 기준',
    SPX: '차트는 CFD(OANDA) 실시간 · 낙폭은 52주 고점 기준',
  };
  const SYMBOL_ORDER = ['NDX', 'USDKRW', 'USDTHB', 'QQQI', 'SGOV', 'JEPQ', 'GPIQ', 'SPYI', 'SCHD', 'VOO'];
  const SYM_LABEL = { USDKRW: 'USD/KRW', USDTHB: 'USD/THB' };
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
  const IDX_NAME = { NDX: '나스닥100', SPX: 'S&P 500' };

  const SCEN_A = {
    1: {
      title: '1단계 · −10%', short: 'SGOV 1.0억 → SCHD·VOO', sellKrw: 100000000,
      buys: [['SCHD', 50000000, '50%'], ['VOO', 50000000, '50%']], trig: { type: 'dd', level: -10 },
    },
    2: {
      title: '2단계 · −20%', short: 'SGOV 1.0억 → GPIQ·SPYI', sellKrw: 100000000,
      buys: [['GPIQ', 50000000, '50%'], ['SPYI', 50000000, '50%']], trig: { type: 'dd', level: -20 },
    },
    3: {
      title: '3단계 · −30%', short: 'SGOV 0.75억 → 3종목', sellKrw: 75000000,
      buys: [['JEPQ', 25000000, '33.3%'], ['SPYI', 25000000, '33.3%'], ['SCHD', 25000000, '33.4%']], trig: { type: 'dd', level: -30 },
    },
    4: {
      title: '금리 3.5% 이하', short: 'SGOV 2.75억 → 기본형', sellKrw: 275000000,
      buys: [['JEPQ', 55000000, '20%'], ['GPIQ', 55000000, '20%'], ['SPYI', 82500000, '30%'], ['SCHD', 55000000, '20%'], ['VOO', 27500000, '10%']],
      trig: { type: 'rate', level: 3.5 },
    },
  };
  const SCEN_B = {
    1: { title: '일부 방어 30%', short: '기본형 각 30% → SGOV', sellPct: 0.30, mode: 'sgov', trig: { type: 'defend' } },
    2: { title: '전부 관망 100%', short: '기본형 전량 → 관망안', sellPct: 1.0, mode: 'q9', trig: { type: 'rate_high', level: 5.0 } },
  };
  const CHECKS = [
    ['정규장 지정가 주문', '한국 시각 23:30~06:00 (서머타임 22:30~05:00) · 시장가 금지'],
    ['건보 급여정지', '출국 전 앱 신청(서류 없음) · 월 0원 (연 +408만)'],
    ['토스 2통장 분리', '생활비 전용 통장 / 나눠모으기 통장'],
    ['태국 P.N.D. 90', '연 180일+ 거주 · 다음 해 1~3월 신고 (연 139만)'],
    ['국내보험 14.5만/월', '삼성생명 6.15만 + 흥국화재 8.38만 · 2035.07 완납 후 0원'],
    ['잉여 배당 분기 1회 SCHD 65 · VOO 35', '3·6·9·12월 매수 · 분기 중 ^NDX −10% 시 당겨 매수'],
  ];

  /* ------------------------------------------------------------------ */
  /* state                                                               */
  /* ------------------------------------------------------------------ */
  const state = {
    tab: 'markets',
    symbol: 'NDX',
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
    plan: null,
    planTab: 'life',
    eggSel: null,
    scenPick: null,
    scenAuto: false,
    ticks: {},
    ws: { sock: null, on: false, last: 0, retry: 0, timer: null, dirty: false },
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
  // 주당 연 배당(달러). 최근 분배금 1회 × 연 횟수를 먼저 쓰고, 그 값이 없으면 최근 1년 합계를 쓴다.
  function divYear(tk, px) {
    const e = state.market.etfs[tk];
    const ttm = (e && e.div_ttm > 0) ? e.div_ttm : px * effYield(tk) / 100;
    const last = (e && e.div_last > 0 && e.div_per_year > 0) ? e.div_last * e.div_per_year : null;
    return { last, ttm };
  }
  function pfStats(key) {
    const H = state.holdings;
    const p = H.portfolios[key];
    const pr = livePrices(false);
    let inv = 0, grossUsd = 0, ttmUsd = 0, recent = true;
    const rows = p.positions.map((pos) => {
      const px = pr[pos.ticker];
      const valKrw = pos.shares * px * pr.FX;
      const y = effYield(pos.ticker);
      const d = divYear(pos.ticker, px);
      if (d.last == null) recent = false;
      grossUsd += pos.shares * (d.last != null ? d.last : d.ttm);
      ttmUsd += pos.shares * d.ttm;
      inv += valKrw;
      return { ticker: pos.ticker, shares: pos.shares, px, valKrw, yield: y };
    });
    const total = inv + (p.buffer_krw || 0);
    const grossY = grossUsd * pr.FX;
    const ttmNetM = ttmUsd * pr.FX * (1 - H.tax.us_wht) / 12;
    const tax = H.tax;
    const netY = grossY * (1 - tax.us_wht);
    const localY = grossY * tax.local_of_gross;
    const thaiY = tax.thai_annual_krw;
    const fixedY = H.fixed_yearly_krw;
    const netM = netY / 12, localM = localY / 12, thaiM = thaiY / 12, fixedM = fixedY / 12;
    return { p, rows, total, inv, grossY, netY, netM, localM, thaiM, fixedM, leftM: netM - localM - thaiM - fixedM, recent, ttmNetM };
  }
  /* ------------------------------------------------------------------ */
  /* 생활 규칙 (data/plan.json 의 life) — 지금 시세로 이번 달 상태를 판정     */
  /* ------------------------------------------------------------------ */
  function lifeStatus() {
    const L = state.plan && state.plan.life;
    if (!L || !state.market || !state.holdings) return null;
    const S = pfStats('q9'), H = state.holdings, tx = H.tax, pr = livePrices(false);
    const buf = L.buffer_man * 1e4, cut = L.cut_man * 1e4;
    const now = new Date();
    const yrs = Math.max(0, now.getFullYear() - L.guard_base_year);
    const line = L.guard_eok * 1e8 * Math.pow(1 + L.guard_infl_pct / 100, yrs);
    const short = S.leftM < 0;          // 규칙 1: 배당이 고정비보다 적은 달은 모자란 만큼만 여유 버퍼를 덜 쓴다
    const use = short ? Math.max(0, Math.floor((buf + S.leftM) / 1e4)) * 1e4 : buf;   // 쓸 수 있는 여유 버퍼(만 단위로 내림)
    const low = S.total < line;         // 규칙 2: 자산이 기준선 아래
    const save = (buf - use) + (low ? cut : 0);
    const after = S.leftM + save;       // 줄인 뒤 월 잔여
    const grow = S.rows.filter((r) => r.ticker === 'SCHD' || r.ticker === 'VOO').reduce((a, r) => a + r.valKrw, 0);
    const ys = ['SPYI', 'GPIQ'].map((t) => { const d = divYear(t, pr[t]); return pr[t] > 0 ? (d.last != null ? d.last : d.ttm) / pr[t] : 0; });
    const netY = (ys[0] + ys[1]) / 2 * (1 - tx.us_wht - tx.local_of_gross);
    const need = (after < 0 && netY > 0) ? -after * 12 / netY : 0;   // 규칙 3: 1년 부족분을 메우는 데 필요한 금액
    return { L, S, buf, cut, line, short, low, use, save, after, grow, need,
      living: H.fixed_parts_krw.living, isCheck: now.getMonth() + 1 === L.check_month };
  }
  function lifeHtml(x) {
    const L = x.L, m0 = (v) => man(v, 0), sg = (v) => (v >= 0 ? '+' : '−') + man(Math.abs(v));
    const cuts = [];
    if (x.short) cuts.push(`배당 부족 ${m0(x.buf - x.use)}`);
    if (x.low) cuts.push(`추가 절약 ${L.cut_man}만`);
    const rows = [];
    rows.push({ t: `여유 버퍼 ${L.buffer_man}만`,
      d: !x.short ? `월 잔여 ${sg(x.S.leftM)}` : x.use > 0 ? `월 잔여 ${sg(x.S.leftM)} · 모자란 만큼만 줄임` : `월 잔여 ${sg(x.S.leftM)} · ${L.buffer_man}만 넘게 모자람`,
      tag: !x.short ? '다 써도 됨' : x.use > 0 ? `${m0(x.use)}까지 쓰기` : '이번 달 쓰지 않음', tone: !x.short ? 'ok' : x.use > 0 ? 'warn' : 'stop' });
    rows.push({ t: `자산이 ${eok(x.line)} 아래면 ${L.cut_man}만 더 줄임`,
      d: x.low ? `지금 ${eok(x.S.total)} · ${eok(x.line - x.S.total)} 모자람` : `지금 ${eok(x.S.total)} · ${eok(x.S.total - x.line)} 여유`,
      tag: x.low ? `${L.cut_man}만 더 줄이기` : '정상', tone: x.low ? 'stop' : 'ok' });
    let d3, tag3, tone3 = 'idle';
    if (x.grow <= 0) { d3 = 'SCHD · VOO 보유 없음 · 1단계 매수 뒤부터'; tag3 = '해당 없음'; }
    else if (x.after >= 0) { d3 = `줄인 뒤 월 잔여 ${sg(x.after)}`; tag3 = '옮기지 않음'; tone3 = 'ok'; }
    else if (x.need < L.min_move_man * 1e4) { d3 = `1년 부족 ${m0(-x.after * 12)} · 옮길 금액 ${L.min_move_man}만 미만`; tag3 = '옮기지 않음'; tone3 = 'ok'; }
    else { d3 = `1년 부족 ${m0(-x.after * 12)} · SCHD · VOO 평가차익 안에서 ${m0(x.need)}까지 SPYI · GPIQ로`; tag3 = x.isCheck ? '이번 달 옮기기' : `${L.check_month}월에 옮기기`; tone3 = 'warn'; }
    rows.push({ t: `${L.check_month}월 점검 · 오른 만큼 옮기기`, d: d3, tag: tag3, tone: tone3 });
    rows.push({ t: '현금이 바닥나면 파는 순서', d: '버퍼 현금 → SCHD · VOO → SPYI · GPIQ · JEPQ → QQQI', tag: '', tone: '' });
    return `<div class="life-top"><div><div class="l">이번 달 생활비 한도</div><div class="v">${m0(x.living - x.save)}</div></div>
        <div class="s">${cuts.length ? `생활비 ${m0(x.living)} − ${cuts.join(' − ')}` : `생활비 ${m0(x.living)} 그대로`}<br>현재 보유 · 지금 시세 기준</div></div>`
      + rows.map((r) => `<div class="life-row"><div><div class="t">${r.t}</div><div class="d">${r.d}</div></div>${r.tag ? `<span class="life-tag ${r.tone}">${r.tag}</span>` : ''}</div>`).join('');
  }
  function renderLife() {
    const el = $('#lifeCard');
    if (!el) return;
    const x = lifeStatus();
    const sec = el.previousElementSibling;
    el.hidden = !x; if (sec) sec.hidden = !x;
    if (x) el.innerHTML = lifeHtml(x);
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
    if (t.rateSw) return { cls: 'rate', text: '금리 비상 전환' };
    if (t.stage === 3) return { cls: 'red', text: '3단계 매수 구간' };
    if (t.stage === 2) return { cls: 'red', text: '2단계 매수 구간' };
    if (t.stage === 1) return { cls: 'amber', text: '1단계 매수 구간' };
    return { cls: '', text: '신호 없음' };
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
            ? `나스닥100 <b>${pctStr(t.dd)}</b> · ${lvl} 도달`
            : `나스닥100 ${lvl}까지 <b>${Math.abs(gap).toFixed(1)}%p</b> 남음`,
        };
      }
      const ready = t.fedHigh <= RATE_FLOOR + 1e-9;
      return {
        ready,
        detail: ready
          ? `기준금리 <b>${t.fedHigh.toFixed(2)}%</b> · 3.50% 이하 충족`
          : `기준금리 ${t.fedLow.toFixed(2)}~${t.fedHigh.toFixed(2)}% · 3.50%까지 <b>${(t.fedHigh - RATE_FLOOR).toFixed(2)}%p</b> 남음`,
      };
    }
    const s = SCEN_B[state.scenB];
    if (s.trig.type === 'defend') {
      const rateOk = t.fedHigh >= 4.5;
      const heatOk = t.dd >= -3;
      const parts = [
        rateOk ? '금리 4.50% 충족' : `금리 4.50%까지 <b>${(4.5 - t.fedHigh).toFixed(2)}%p</b> 남음`,
        heatOk ? '고점 3% 이내' : `고점까지 <b>${pctStr(t.dd, 1)}</b>`,
      ];
      return { ready: rateOk || heatOk, detail: parts.join(' · ') };
    }
    const ready = t.fedHigh >= 5.0;
    return {
      ready,
      detail: ready ? `기준금리 <b>${t.fedHigh.toFixed(2)}%</b> · 5.00% 이상 충족` : `금리 5.00%까지 <b>${(5.0 - t.fedHigh).toFixed(2)}%p</b> 남음`,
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
      locale: 'kr',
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
    const stale = !!M.stale || ageMin > 150;
    const live = state.ws.on;
    $('#topStatus').innerHTML =
      `<span class="live-pill ${live ? 'ws' : ''}" title="시세 실시간 연결"><i class="${live ? 'blink' : 'dot stale'}"></i>${live ? '실시간' : '연결 중'}</span>` +
      `<span class="live-pill" title="시세 파일을 마지막으로 받은 시각"><i class="dot ${stale ? 'stale' : ''}"></i>${fmtKstTime(M.updated_at)}</span>` +
      (stale ? '<span class="stale-chip">지연</span>' : '');
  }

  // 맨 위 스트립: 나스닥 · USD/KRW · USD/THB
  function renderHeroFx() {
    const M = state.market;
    if (!M || !M.fx) return;
    const setTxt = (id, t) => { const el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; };
    const setChg = (id, v) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = sgnPct(v);
      el.className = 'chg ' + cls(v);
    };
    const cur = {};
    const ndx = M.indices && M.indices.NDX;
    if (ndx) { setTxt('hfxNdxV', nf(ndx.price, 2)); setChg('hfxNdxC', ndx.chg_pct); cur['hfx-ndx'] = ndx.price; }
    setTxt('hfxKrwV', nf(M.fx.price, 2)); setChg('hfxKrwC', M.fx.chg_pct); cur['hfx-krw'] = M.fx.price;
    const thb = M.fx_thb;
    if (thb && thb.price > 0) {
      setTxt('hfxThbV', nf(thb.price, 2) + '฿');
      setChg('hfxThbC', thb.chg_pct != null ? thb.chg_pct : 0);
      const cross = M.fx.price > 0 ? M.fx.price / thb.price : null;
      setTxt('hfxKrwThb', cross ? '1฿=' + nf(cross, 2) + '원' : '');
      cur['hfx-thb'] = thb.price;
    } else {
      setTxt('hfxThbV', '—');
      const c = document.getElementById('hfxThbC'); if (c) { c.textContent = '—'; c.className = 'chg'; }
      setTxt('hfxKrwThb', '');
    }
    applyFlash(cur);
  }

  function renderMarkets() {
    const M = state.market;
    const S = pfStats('q9');
    const fx = M.fx.price;
    const tb = triggerBadge();
    const badge = $('#trigBadge');
    badge.className = 'trig-badge ' + tb.cls;
    badge.innerHTML = `<span class="td"></span>${tb.text}`;

    const leftCls = S.leftM >= 0 ? 'up' : 'down';
    $('#kpiGrid').innerHTML = `
      <div class="kpi"><div class="l">평가액</div><div class="v">${eok(S.total)}</div><div class="s">QQQI · SGOV · 환율 ${nf(fx, 2)}</div></div>
      <div class="kpi"><div class="l">세후 월배당 (추정)</div><div class="v">${man(S.netM)}</div><div class="s">${S.recent ? `최근 분배금 기준 · 1년 평균 ${man(S.ttmNetM)}` : `최근 1년 평균 기준 · 연 ${eok(S.netY)}`}</div></div>
      <div class="kpi"><div class="l">월 고정비</div><div class="v">${man(S.fixedM)}</div><div class="s">생활 200 · 양육 100 · 보험 14.5 · 안심 3.5</div></div>
      <div class="kpi"><div class="l">월 잔여</div><div class="v ${leftCls}">${(S.leftM >= 0 ? '+' : '−') + man(Math.abs(S.leftM))}</div><div class="s">지방세 · 태국세 뺀 뒤</div></div>`;

    renderLife();

    // rates
    const R = M.rates;
    const cur = {};
    const cells = [
      { f: 'rate-fed', k: '연준 기준금리', big: `${R.fed_target.low.toFixed(2)}~${R.fed_target.high.toFixed(2)}%`, range: true, val: R.fed_target.high, sub: `실효 ${R.fed_effr.value.toFixed(2)}% · ${md(R.fed_target.date)}` },
      { f: 'rate-3m', k: '미 국채 3개월', big: `${R.us3m.value.toFixed(2)}%`, val: R.us3m.value, sub: md(R.us3m.date) },
      { f: 'rate-2y', k: '미 국채 2년', big: `${R.us2y.value.toFixed(2)}%`, val: R.us2y.value, sub: md(R.us2y.date) },
      { f: 'rate-10y', k: '미 국채 10년', big: `${R.us10y.value.toFixed(2)}%`, val: R.us10y.value, sub: md(R.us10y.date) },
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
        <div class="rd ${above ? 'above' : 'below'}">${above ? `3.50%까지 ${(c.val - RATE_FLOOR).toFixed(2)}%p` : `3.50% 아래 ${(RATE_FLOOR - c.val).toFixed(2)}%p`}</div>
      </div>`;
    });
    $('#ratesGrid').innerHTML = rh;
    $('#ratesMeta').textContent = `${md(R.us10y.date)} 기준`;

    // drawdown
    const ndx = M.indices.NDX;
    const dd = ndx.dd_pct;
    cur['dd-ndx'] = dd;
    const w = clamp(Math.abs(dd) / 40 * 100, 0, 100);
    const t = triggerInfo();
    const pfNow = $('#pfNowText');
    if (pfNow) pfNow.textContent = t.rateSw ? '반달걀 금리 비상 전환' : '반달걀 ' + EGG_NODES[t.stage].short;
    const pfBtn = $('#pfNow');
    if (pfBtn) pfBtn.classList.toggle('rate-on', t.rateSw);
    const nextLvl = t.stage < 3 ? -(t.stage + 1) * 10 : null;
    const footRight = nextLvl
      ? `다음 ${nextLvl}%까지 <b>${Math.abs(nextLvl - dd).toFixed(1)}%p</b>`
      : '<b>3단계 도달</b>';
    const ticks = [-10, -20, -30];
    $('#ddCard').innerHTML = `
      <div class="dd-head">
        <div>
          <div class="dd-val ${dd < 0 ? 'down' : 'up'}" data-f="dd-ndx">${pctStr(dd)}</div>
          <div class="dd-cap">52주 고점 대비</div>
        </div>
        <div class="dd-sub">현재 <b>${nf(ndx.price, 2)}</b><br>52주 고점 <b>${nf(ndx.high52, 2)}</b><br>52주 저점 <b>${nf(ndx.low52, 2)}</b></div>
      </div>
      <div class="gauge">
        <div class="gauge-track"><div class="gauge-fill" style="width:${w.toFixed(1)}%"></div></div>
        ${ticks.map((x) => `<div class="gauge-tick ${dd <= x ? 'hit' : ''}" style="left:${(Math.abs(x) / 40 * 100).toFixed(1)}%"><i>${x}</i></div>`).join('')}
        <div class="gauge-ptr" style="left:${w.toFixed(1)}%"></div>
      </div>
      <div class="dd-foot"><span>고점 0%</span><span>${footRight}</span></div>
      <div class="dd-rule">매수 기준 · 내 평단이 아니라 <b>나스닥100 52주 고점 대비 −10% · −20% · −30%</b></div>`;
    $('#ddMeta').textContent = `${md(ndx.asof)} 종가 기준`;

    // watchlist
    const heldMap = {};
    state.holdings.portfolios.q9.positions.forEach((p) => { heldMap[p.ticker] = p.shares; });
    const ddTag = (v) => `<span class="ddtag ${v < 0 ? 'down' : 'up'}" data-f="dd-KEY">고점 ${pctStr(v, 1)}</span>`;
    const wl = [];
    wl.push('<div class="wl-group">지수 · 환율</div>');
    ['NDX', 'SPX'].forEach((k) => {
      const d = M.indices[k];
      const ddv = d.drawdown_52w_pct != null ? d.drawdown_52w_pct : d.dd_pct;
      cur['px-' + k] = d.price; cur['chg-' + k] = d.chg_pct; cur['dd-' + k] = ddv;
      wl.push(`<div class="wl-row" data-action="openChart" data-sym="${k}">
        <div class="wl-l"><div class="wl-tk">${IDX_NAME[k] || k}</div><div class="wl-nm">${k === 'NDX' ? 'NASDAQ-100' : 'S&P 500'} 지수</div></div>
        <div class="wl-spark">${sparkSVG(d.spark, d.chg_pct >= 0)}</div>
        <div class="wl-r"><div class="wl-px" data-f="px-${k}">${nf(d.price, 2)}</div><div class="badge-row"><span class="chg ${cls(d.chg_pct)}" data-f="chg-${k}">${sgnPct(d.chg_pct)}</span>${ddTag(ddv).replace('KEY', k)}</div></div>
      </div>`);
    });
    {
      const fxDd = M.fx.high52 ? (M.fx.price / M.fx.high52 - 1) * 100 : 0;
      cur['px-FX'] = M.fx.price; cur['chg-FX'] = M.fx.chg_pct; cur['dd-FX'] = fxDd;
      wl.push(`<div class="wl-row" data-action="openChart" data-sym="USDKRW">
        <div class="wl-l"><div class="wl-tk">원/달러</div><div class="wl-nm">USD/KRW 환율</div></div>
        <div class="wl-spark">${sparkSVG(M.fx.spark, M.fx.chg_pct >= 0)}</div>
        <div class="wl-r"><div class="wl-px" data-f="px-FX">${nf(M.fx.price, 2)}</div><div class="badge-row"><span class="chg ${cls(M.fx.chg_pct)}" data-f="chg-FX">${sgnPct(M.fx.chg_pct)}</span>${ddTag(fxDd).replace('KEY', 'FX')}</div></div>
      </div>`);
    }
    if (M.fx_thb && M.fx_thb.price > 0) {
      const t = M.fx_thb;
      const tDd = t.high52 ? (t.price / t.high52 - 1) * 100 : 0;
      const cross = M.fx.price / t.price;
      cur['px-THB'] = t.price; cur['chg-THB'] = t.chg_pct; cur['dd-THB'] = tDd;
      wl.push(`<div class="wl-row" data-action="openChart" data-sym="USDTHB">
        <div class="wl-l"><div class="wl-tk">달러/바트</div><div class="wl-nm">USD/THB · 1฿ ${nf(cross, 2)}원</div></div>
        <div class="wl-spark">${sparkSVG(t.spark, t.chg_pct >= 0)}</div>
        <div class="wl-r"><div class="wl-px" data-f="px-THB">${nf(t.price, 2)}฿</div><div class="badge-row"><span class="chg ${cls(t.chg_pct)}" data-f="chg-THB">${sgnPct(t.chg_pct)}</span>${ddTag(tDd).replace('KEY', 'THB')}</div></div>
      </div>`);
    }
    wl.push('<div class="wl-group" style="margin-top:8px">ETF</div>');
    ['QQQI', 'SGOV', 'JEPQ', 'GPIQ', 'SPYI', 'SCHD', 'VOO'].forEach((tk) => {
      const e = M.etfs[tk];
      const ddv = e.drawdown_52w_pct != null ? e.drawdown_52w_pct : e.dd_pct;
      cur['px-' + tk] = e.price; cur['chg-' + tk] = e.chg_pct; cur['dd-' + tk] = ddv;
      wl.push(`<div class="wl-row" data-action="openChart" data-sym="${tk}">
        <div class="wl-l"><div class="wl-tk">${tk}${heldMap[tk] ? `<i>${nf(heldMap[tk])}주</i>` : ''}</div><div class="wl-nm">${SHORT_NAME[tk] || e.name}</div></div>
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
    let rk = '<div class="rk-row rk-head"><span class="rk-t">종목</span><span class="rk-m">0 → −40%</span><span class="rk-v">낙폭</span></div>';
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
    $('#symBar').innerHTML = SYMBOL_ORDER.map((s) => `<button class="sym-chip ${s === sym ? 'on' : ''}" data-action="sym" data-sym="${s}">${SYM_LABEL[s] || s}</button>`).join('');

    const cur = {};
    let qh = '', specs = '';
    if (FX_META[sym]) {
      const meta = FX_META[sym];
      const d = M[meta.field];
      if (d && d.price > 0) {
        const hi = d.high52 || 0, lo = d.low52 || 0;
        const hasRange = lo > 0 && hi > lo;
        const ddv = hi ? (d.price / hi - 1) * 100 : 0;
        const rng = hasRange ? rangePos(d.price, lo, hi) : 50;
        cur['quote-px'] = d.price; cur['quote-chg'] = d.chg_pct; cur['quote-dd'] = ddv;
        qh = `<div class="quote-head">
        <div class="quote-l"><div class="quote-name">${meta.name}</div><div class="quote-sub">${meta.sub}</div></div>
        <div class="quote-r"><div class="quote-px" data-f="quote-px">${nf(d.price, 2)}${meta.unit}</div><div class="quote-chg ${cls(d.chg_pct)}" data-f="quote-chg">${sgnPct(d.chg_pct)}</div><div class="badge-row"><span class="ddtag ${ddv < 0 ? 'down' : 'up'}" data-f="quote-dd">고점 ${pctStr(ddv, 1)}</span></div></div>
      </div>`;
        specs = `
        <div class="spec"><div class="sl">1일 등락</div><div class="sv ${cls(d.chg_pct)}">${sgnPct(d.chg_pct)}</div><div class="ss">전일 ${d.prev_close != null ? nf(d.prev_close, 2) : '—'}</div></div>
        <div class="spec"><div class="sl">52주 고점 대비</div><div class="sv ${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv)}</div><div class="ss">고점 ${hi ? nf(hi, 2) : '—'}</div></div>
        <div class="spec"><div class="sl">52주 범위</div><div class="sv">${hasRange ? rng.toFixed(0) + '%' : '—'}</div><div class="rng"><div class="fill" style="width:${rng.toFixed(1)}%"></div><div class="pin" style="left:${rng.toFixed(1)}%"></div></div><div class="rng-lab"><span>${lo ? nf(lo, 2) : '—'}</span><span>${hi ? nf(hi, 2) : '—'}</span></div></div>
        <div class="spec"><div class="sl">52주 저점</div><div class="sv">${lo ? nf(lo, 2) : '—'}</div><div class="ss">${hasRange ? `저점 대비 +${((d.price / lo - 1) * 100).toFixed(1)}%` : '—'}</div></div>`;
      } else {
        qh = `<div class="quote-head">
        <div class="quote-l"><div class="quote-name">${meta.name}</div><div class="quote-sub">${meta.sub}</div></div>
        <div class="quote-r"><div class="quote-px">—</div><div class="quote-chg">시세 없음</div></div>
      </div>`;
      }
    } else if (sym === 'NDX' || sym === 'SPX') {
      const d = M.indices[sym];
      const chgAbs = d.price - d.prev_close;
      const ddv = d.drawdown_52w_pct != null ? d.drawdown_52w_pct : d.dd_pct;
      cur['quote-px'] = d.price; cur['quote-chg'] = d.chg_pct; cur['quote-dd'] = ddv;
      qh = `<div class="quote-head">
        <div class="quote-l"><div class="quote-name">${IDX_NAME[sym] || d.name}</div><div class="quote-sub">${INDEX_SUB[sym] || d.tv}</div></div>
        <div class="quote-r"><div class="quote-px" data-f="quote-px">${nf(d.price, 2)}</div><div class="quote-chg ${cls(d.chg_pct)}" data-f="quote-chg">${signNum(chgAbs, 2)} (${sgnPct(d.chg_pct)})</div><div class="badge-row"><span class="ddtag ${ddv < 0 ? 'down' : 'up'}" data-f="quote-dd">고점 ${pctStr(ddv, 1)}</span></div></div>
      </div>`;
      const rng = d.pos_52w_pct != null ? d.pos_52w_pct : rangePos(d.price, d.low52, d.high52);
      specs = `
        <div class="spec"><div class="sl">1일 등락</div><div class="sv ${cls(d.chg_pct)}">${sgnPct(d.chg_pct)}</div><div class="ss">전일 ${nf(d.prev_close, 2)}</div></div>
        <div class="spec"><div class="sl">52주 고점 대비</div><div class="sv ${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv)}</div><div class="ss">고점 ${nf(d.high52, 2)}</div></div>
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
        <div class="quote-r"><div class="quote-px" data-f="quote-px">$${nf(e.price, 2)}</div><div class="quote-chg ${cls(e.chg_pct)}" data-f="quote-chg">${signNum(chgAbs, 2)} (${sgnPct(e.chg_pct)})</div><div class="badge-row"><span class="ddtag ${ddv < 0 ? 'down' : 'up'}" data-f="quote-dd">고점 ${pctStr(ddv, 1)}</span></div></div>
      </div>`;
      const rng = e.pos_52w_pct != null ? e.pos_52w_pct : rangePos(e.price, e.low52, e.high52);
      const fx = M.fx.price;
      const hq = state.holdings.portfolios.q9.positions.find((x) => x.ticker === sym);
      const hv = state.holdings.portfolios.v8.positions.find((x) => x.ticker === sym);
      const hold = hq ? { shares: hq.shares, label: '보유' } : hv ? { shares: hv.shares, label: '전환 후 5종' } : null;
      const holdSpec = hold
        ? `<div class="spec"><div class="sl">${hold.label}</div><div class="sv">${nf(hold.shares)}주</div><div class="ss">${eok(hold.shares * e.price * fx)}</div></div>`
        : '<div class="spec"><div class="sl">보유</div><div class="sv">—</div><div class="ss">보유 없음</div></div>';
      specs = `
        <div class="spec"><div class="sl">1일 등락</div><div class="sv ${cls(e.chg_pct)}">${sgnPct(e.chg_pct)}</div><div class="ss">전일 $${nf(e.prev_close, 2)}</div></div>
        <div class="spec"><div class="sl">52주 고점 대비</div><div class="sv ${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv)}</div><div class="ss">고점 $${nf(e.high52, 2)}</div></div>
        <div class="spec"><div class="sl">배당률</div><div class="sv">${(e.yield_last_pct != null ? e.yield_last_pct : y).toFixed(2)}%</div><div class="ss">${e.div_last ? `최근 분배 $${e.div_last.toFixed(3)} (${md(e.div_last_date)}) · 1년 평균 ${y.toFixed(2)}%` : `최근 1년 주당 $${(e.div_ttm || 0).toFixed(3)}`}</div></div>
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
      <button class="${state.mode === 'A' ? 'on' : ''}" data-action="mode" data-mode="A">관망안 → 기본형</button>
      <button class="${state.mode === 'B' ? 'on' : ''}" data-action="mode" data-mode="B">기본형 → 관망안</button>
    </div>`;
    h += `<div class="calc-now"><span>나스닥100</span> <b class="${ndx.dd_pct < 0 ? 'down' : 'up'}">${pctStr(ndx.dd_pct)}</b> <span>고점 대비</span><em>·</em><span>기준금리</span> <b>${ft.low.toFixed(2)}~${ft.high.toFixed(2)}%</b><em>·</em><span>환율</span> <b>${nf(pr.FX, 2)}</b></div>`;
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
    let h = `<div class="calc-status"><span class="exec-badge ${st.ready ? 'ready' : 'wait'}">${st.ready ? '조건 충족' : '대기'}</span><span class="st-text">${st.detail}</span></div>`;

    if (state.mode === 'A') {
      const sr = c.sell[0];
      const s = c.scen;
      const ofTotal = sr.krw / 550000000 * 100;
      h += `<div class="ticket sell">
        <div class="tk-head"><span class="side sell">매도</span><b>SGOV 매도</b><span class="meta">${(sr.krw / 1e8).toFixed(2)}억 · 총자산 ${ofTotal.toFixed(1)}%</span></div>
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
        <div class="tk-head"><span class="side sell">매도</span><b>기본형 5종 매도</b><span class="meta">${pctLabel}</span></div>
        <div class="tax-warn"><i>⚠</i><span>양도세 · 해외주식 차익은 연 250만 원 공제 뒤 22%</span></div>`;
      c.sell.forEach((sr) => {
        if (sr.shares <= 0) return;
        h += `<div class="sell-row">
          <div class="br-top"><span class="br-tk">${sr.ticker}</span><span class="br-w">${nf(pctShown, pctShown % 1 ? 1 : 0)}%</span><span class="br-sh sell">${nf(sr.shares)}주</span></div>
          <div class="br-sub"><span>잔여 ${nf(sr.remainShares)}주 · @$${nf(sr.px, 2)}</span><span>$${nf(sr.usd, 2)} · ₩${nf(sr.krw)}</span></div>
        </div>`;
      });
      h += `<div class="tr total"><span class="l">매도 합계</span><span class="v">$${nf(c.sellUsd, 2)} <i>·</i> ₩${nf(c.sellKrw)}</span></div></div>`;
    }

    const buyTitle = state.mode === 'A' ? '기본형 매수' : (state.scenB === 1 ? 'SGOV 매수' : 'QQQI + SGOV 매수');
    const buyMeta = state.mode === 'A' ? '비중 배분' : (state.scenB === 1 ? '매도 대금 전액' : '버퍼 합산');
    h += `<div class="ticket buy"><div class="tk-head"><span class="side buy">매수</span><b>${buyTitle}</b><span class="meta">${buyMeta}</span></div>`;
    c.buys.forEach((b) => {
      h += `<div class="buy-row">
        <div class="br-top"><span class="br-tk">${b.ticker}</span><span class="br-w">${b.wLabel}</span><span class="br-sh buy">${nf(b.shares)}주</span></div>
        <div class="br-sub"><span>현재가 $${nf(b.px, 2)}</span><span>$${nf(b.costUsd, 2)} · ₩${nf(b.costKrw)}</span></div>
      </div>`;
    });
    h += `<div class="cash-row"><span class="l">남는 현금</span><span class="v">$${nf(c.leftUsd, 2)} · ₩${nf(c.leftKrw)}</span></div></div>`;
    if (c.note) h += `<div class="calc-note">${c.note}</div>`;
    $('#calcBody').innerHTML = h;
  }

  function renderCalcInputs() {
    let h = '';
    if (state.mode === 'A') {
      const c = computeTicket();
      const sr = c.sell[0];
      h = `<div class="calc-inputs">
        <div class="field"><label>매도 금액 (원)</label><input data-input="amt" inputmode="numeric" value="${Math.round(sr.krw)}"></div>
        <div class="field"><label>SGOV 매도 주수</label><input data-input="shares" inputmode="numeric" value="${sr.shares}"></div>
      </div>
      <div class="calc-tools"><button class="link-btn" data-action="reset-amt">기본값으로</button><span class="sp"></span><span class="dim" style="font-size:10.5px;font-weight:600">금액 · 주수 둘 중 하나만 바꿔도 즉시 재계산</span></div>`;
    } else if (state.scenB === 1) {
      const pct = state.sellPctB != null ? state.sellPctB * 100 : 30;
      h = `<div class="calc-inputs">
        <div class="field"><label>종목별 매도 비율 (%)</label><input data-input="pct" inputmode="decimal" value="${nf(pct, pct % 1 ? 1 : 0)}"></div>
      </div>
      <div class="calc-tools"><button class="link-btn" data-action="reset-amt">30%로</button></div>`;
    } else {
      h = `<div class="calc-inputs"><div class="field" style="grid-column:1/-1"><label>전환 규칙</label><input disabled value="기본형 전량 + 버퍼 0.25억 → QQQI 45.5% · SGOV 54.5%"></div></div>`;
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
      const label = k === 'FX' ? '원/달러' : `${k} ($)`;
      h += `<div class="field"><label>${label}</label><input data-input="px" data-key="${k}" inputmode="decimal" placeholder="${nf(live[k], 2)}" value="${ov != null ? ov : ''}"></div>`;
    });
    h += '</div></div>';
    $('#calcManual').innerHTML = h;
  }

  function renderPlaybook() {
    const qqqiShares = state.holdings.portfolios.q9.positions.find((x) => x.ticker === 'QQQI').shares;
    const items = state.mode === 'A' ? [
      '미국 정규장에만 주문 — 한국 시각 <b>23:30~06:00</b> (서머타임 22:30~05:00) · 프리·애프터 금지',
      '시장가 대신 <b>지정가</b> — SGOV 스프레드 0.01% · QQQI 0.02%',
      'SGOV 매도 체결 → <b>예수금(USD)</b> 확인 → 목표 ETF 순차 지정가 매수 (통합증거금·미수 주의)',
      `<b>QQQI ${nf(qqqiShares)}주 매도 0주</b> · 물타기 금지 (원금 보존)`,
      '마지막 SGOV 약 <b>0.25억(약 186주)</b>은 비상 버퍼로 유지',
    ] : [
      '미국 정규장에만 주문 — 한국 시각 <b>23:30~06:00</b> (서머타임 22:30~05:00) · 프리·애프터 금지',
      '기본형 5종 <b>지정가</b> 매도 — SCHD·VOO 0.01% · 커버드콜 0.02~0.05%',
      '매도 체결 → <b>예수금(USD)</b> 확인 → SGOV(또는 QQQI+SGOV) 순차 지정가 매수',
      '해외주식 <b>양도소득세</b> — 연 250만 원 공제 후 초과 차익 22% · 매도 전 연간 실현손익 확인',
      '기존 버퍼 <b>0.25억</b>은 SGOV에 합산해 비상 버퍼로 유지',
    ];
    $('#playbook').innerHTML = items.map((t, i) => `<div class="pb-item"><span class="n">${i + 1}</span><div>${t}</div></div>`).join('');
  }

  function renderPrinciples() {
    $('#principles').innerHTML = `
      <div class="princ"><div class="pk">QQQI 2.5억</div><div class="pv">매도 0원 <em>· 물타기 금지</em></div></div>
      <div class="princ"><div class="pk">SGOV 3.0억</div><div class="pv">이 돈으로만 기본형 매수</div></div>`;
  }

  function renderStages() {
    const dd = state.market.indices.NDX.dd_pct;
    const etfs = state.market.etfs;
    const defs = [
      { lvl: -10, title: '−10%', sell: ['SGOV 1.0억', '18.2%'], buys: [['SCHD', '5,000만', '9.1%'], ['VOO', '5,000만', '9.1%']], tag: '' },
      { lvl: -20, title: '−20%', sell: ['SGOV 1.0억', '18.2%'], buys: [['GPIQ', '5,000만', '9.1%'], ['SPYI', '5,000만', '9.1%']], tag: '' },
      { lvl: -30, title: '−30%', sell: ['SGOV 0.75억', '13.6%'], buys: [['JEPQ', '2,500만', '4.5%'], ['SPYI', '2,500만', '4.5%'], ['SCHD', '2,500만', '4.5%']], tag: '버퍼 0.25억 유지' },
    ];
    $('#stages').innerHTML = defs.map((d, i) => {
      const hit = dd <= d.lvl;
      const picked = state.mode === 'A' && state.scenA === i + 1;
      const gap = d.lvl - dd;
      const nowStr = d.buys.map((b) => {
        const e = etfs[b[0]];
        const ddv = e && (e.drawdown_52w_pct != null ? e.drawdown_52w_pct : e.dd_pct);
        return `<b>${b[0]}</b> <b class="${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv, 1)}</b>`;
      }).join(' · ');
      return `<button type="button" class="stage ${hit ? 'hit' : ''} ${picked ? 'picked' : ''}" data-action="stage-pick" data-scen="${i + 1}" aria-pressed="${picked ? 'true' : 'false'}">
        <div class="st-top"><span class="st-lvl">${d.title}</span><span class="st-hit ${hit ? 'on' : ''}">${hit ? '도달' : '대기'}</span><span class="st-wait">${hit ? '지금 ' + pctStr(dd) : '−' + Math.abs(gap).toFixed(1) + '%p 남음'}</span><span class="st-go">주문 →</span></div>
        <div class="st-flow"><span class="sellp">${d.sell[0]}</span><span class="token">${d.sell[1]}</span><span class="arrow">→</span>${d.buys.map((b) => `<span class="buyp">${b[0]} ${b[1]}</span><span class="token">${b[2]}</span>`).join('')}${d.tag ? `<span class="token">${d.tag}</span>` : ''}</div>
        <div class="st-now"><span>살 종목의 고점 대비 ·</span> ${nowStr}</div>
      </button>`;
    }).join('');
    $('#trigRule').innerHTML = '기준 · <b>나스닥100 52주 고점 대비 −10% · −20% · −30%</b> <span>내 평단 기준 아님</span>';
  }

  function renderRateRule() {
    const ft = state.market.rates.fed_target;
    const ready = ft.high <= RATE_FLOOR;
    const lines = [
      ['지금 기준금리', `${ft.low.toFixed(2)}~${ft.high.toFixed(2)}%`],
      ['전환 조건', '기준금리 상단 3.50% 이하'],
      ['실행', 'SGOV 2.75억 매도 → 기본형 비중으로'],
      ['유지 버퍼', 'SGOV 0.25억 (약 186주)'],
      ['남은 거리', ready ? '조건 충족' : `${(ft.high - RATE_FLOOR).toFixed(2)}%p`],
    ];
    $('#rateRule').innerHTML = lines.map(([l, v]) => `<div class="rule-line"><span>${l}</span><b>${v}</b></div>`).join('');
  }

  function renderFinalWeights() {
    const items = [['JEPQ', 0.20], ['GPIQ', 0.20], ['SPYI', 0.30], ['SCHD', 0.20], ['VOO', 0.10]];
    let h = '<div class="wbar">' + items.map(([tk, w]) => `<div style="width:${w * 100}%;background:${COLORS[tk]}">${tk}</div>`).join('') + '</div>';
    h += '<div class="wleg">' + items.map(([tk, w]) => `<span><i style="background:${COLORS[tk]}"></i>${tk}<b>${Math.round(w * 100)}%</b></span>`).join('') + '</div>';
    $('#finalWeights').innerHTML = h;
  }

  /* ------------------------------------------------------------------ */
  /* 코스톨라니 반달걀 (매매 탭) — 살아 움직이는 SVG 사이클                    */
  /* ------------------------------------------------------------------ */
  const EGG = (() => {
    const cx = 180, cy = 220, ry = 172;
    const pt = (t) => { const rx = 88 * (1 - 0.28 * Math.cos(t)); return [cx + rx * Math.sin(t), cy - ry * Math.cos(t)]; };
    const arc = (a, b) => {
      const n = Math.max(4, Math.ceil(Math.abs(b - a) / 0.16));
      let d = '';
      for (let i = 0; i <= n; i++) { const p = pt(a + (b - a) * i / n); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
      return d;
    };
    const T1 = 5.0, T2 = 4.35, TR = 1.35;
    // 초록 매수 아크(출발 → 1단계 → 2단계 → 3단계): s=0이 출발, s=π가 3단계
    const TAU = 2 * Math.PI, S1 = TAU - T1, S2 = TAU - T2;
    const green = (a, b) => arc(TAU - a, TAU - b);
    return {
      node: [pt(0), pt(T1), pt(T2), pt(Math.PI), pt(2.0), pt(1.0)],
      x: pt(0.62),
      paths: {
        shell: arc(0, 2 * Math.PI), s0: arc(2 * Math.PI, T1), s1: arc(T1, T2), s2: arc(T2, Math.PI),
        blue: arc(Math.PI, TR), red: arc(TR, 0),
        green: green(0, Math.PI), g0: green(0, S1), g1: green(S1, S2), g2: green(S2, Math.PI),
      },
    };
  })();
  const EGG_NODES = [
    { tone: 'amber', short: '출발', d: '금리 고점 · QQQI 2.5억 + SGOV 3.0억' },
    { tone: 'green', short: '1단계', d: '−10% · SGOV 1.0억 → SCHD · VOO 각 5,000만' },
    { tone: 'green', short: '2단계', d: '−20% · SGOV 1.0억 → GPIQ · SPYI 각 5,000만' },
    { tone: 'green', short: '3단계', d: '−30% · SGOV 0.75억 → JEPQ · SPYI · SCHD 각 2,500만' },
    { tone: 'blue', short: '회복', d: '잉여 배당 분기 SCHD 65 · VOO 35 · −10%면 당겨 매수' },
    { tone: 'red', short: '고점', d: 'SGOV 복귀 금지 · 리밸런싱 시 4.64억 → 2.15억' },
    { tone: 'amber', short: '12월 예외', long: true, d: '1년 1회(12월) 부족할 때만 · 차익 안에서 1년치 이동 (50만 미만 패스)' },
    { tone: 'rate', short: '금리 비상', long: true, d: '기준금리 상단 ≤3.50% 도달 시 낙폭 무관 SGOV 2.75억 → 기본형 5종 일괄 전환 (0.25억 버퍼 유지)' },
  ];
  const RATE_GAUGE_LO = 5.5; // 게이지 좌(0%) 기준
  const EGG_RATE_LANE = 'M 180 258 L 180 392';

  function eggSvgHtml() {
    const N = EGG.node, X = EGG.x, P = EGG.paths, f = (v) => v.toFixed(1);
    const [n0, n1, n2, n3, n4, n5] = N;
    const seg = (i, d) => `<g class="egg-seg-g" id="eggSeg${i}"><path class="egg-base" d="${d}"/><path class="egg-core" d="${d}" marker-end="url(#egArrG)"/><path class="egg-flow" d="${d}"/></g>`;
    return `<svg id="eggSvg" class="egg-svg" viewBox="0 0 360 492" role="img" aria-label="코스톨라니 반달걀 사이클">
      <defs>
        <radialGradient id="eggFill" cx="50%" cy="46%" r="64%"><stop offset="0%" stop-color="#172036"/><stop offset="66%" stop-color="#10151F"/><stop offset="100%" stop-color="#0C1018"/></radialGradient>
        <marker id="egArrG" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#00C087"/></marker>
        <marker id="egArrY" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#F0A020"/></marker>
        <marker id="egArrR" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#38BDF8"/></marker>
        <radialGradient id="eggBeaconHalo" cx="50%" cy="50%" r="50%"><stop offset="0%" class="egg-hs0"/><stop offset="42%" class="egg-hs1"/><stop offset="100%" class="egg-hs2"/></radialGradient>
        <radialGradient id="eggCoreGrad" cx="40%" cy="34%" r="74%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="42%" class="egg-hs3"/><stop offset="100%" class="egg-hs4"/></radialGradient>
        <filter id="eggSoftGlow" x="-15%" y="-15%" width="130%" height="130%"><feGaussianBlur stdDeviation="2.4"/></filter>
      </defs>
      <path class="egg-shell" d="${P.shell}" fill="url(#eggFill)"/>
      ${seg(0, P.s0)}${seg(1, P.s1)}${seg(2, P.s2)}
      <path class="egg-blue-base" d="${P.blue}"/>
      <path class="egg-blue-core" d="${P.blue}"/>
      <path class="egg-blue-flow" d="${P.blue}"/>
      <path class="egg-red" d="${P.red}"/>
      <g id="eggTraceG" class="egg-trace-g" aria-hidden="true">
        <path id="eggTraceGlow" class="egg-trace-glow" d="${P.green}"/>
        <path id="eggTrace" class="egg-trace" d="${P.green}"/>
        <path id="eggComet" class="egg-comet" d="${P.green}"/>
      </g>
      <g id="eggMeasure" fill="none" stroke="none" aria-hidden="true">
        <path id="eggM0" d="${P.g0}"/><path id="eggM1" d="${P.g1}"/><path id="eggM2" d="${P.g2}"/>
      </g>
      <g class="egg-x">
        <circle cx="${f(X[0])}" cy="${f(X[1])}" r="11" fill="#170B0E" stroke="#F6465D" stroke-width="2"/>
        <path d="M${f(X[0] - 4.2)} ${f(X[1] - 4.2)}L${f(X[0] + 4.2)} ${f(X[1] + 4.2)}M${f(X[0] + 4.2)} ${f(X[1] - 4.2)}L${f(X[0] - 4.2)} ${f(X[1] + 4.2)}" stroke="#F6465D" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      </g>
      <text x="180" y="103" text-anchor="middle" font-size="11" font-weight="800" fill="#F2F4F8">원금 매도 0원</text>
      <text x="180" y="116.5" text-anchor="middle" font-size="8.6" font-weight="600" fill="#787B86">평생 배당 · 보유 구조</text>
      <rect id="eggNowBox" class="egg-nowbox" x="116" y="134" width="128" height="86" rx="14" fill="rgba(9,12,18,.8)"/>
      <rect id="eggNowSweep" class="egg-nowsweep" x="116" y="134" width="128" height="86" rx="14" pathLength="100" fill="none"/>
      <text x="180" y="150.5" text-anchor="middle" font-size="9" font-weight="700" fill="#E8BE6A" letter-spacing="1.2">현재 위치</text>
      <text id="eggNowDd" x="180" y="172" text-anchor="middle" font-size="14" font-weight="800" fill="#F2F4F8">^NDX —</text>
      <text id="eggNowStage" x="180" y="189" text-anchor="middle" font-size="10" font-weight="800" fill="#F0A020">—</text>
      <text id="eggNowSub" x="180" y="207" text-anchor="middle" font-size="8.6" font-weight="700" fill="#9AA3B2">—</text>
      <g id="eggRateLane" class="egg-rate-lane" aria-hidden="true">
        <path id="eggRateGuide" class="egg-rate-guide" d="${EGG_RATE_LANE}"/>
        <path id="eggRateGlow" class="egg-rate-glow" d="${EGG_RATE_LANE}"/>
        <path id="eggRatePath" class="egg-rate-line" d="${EGG_RATE_LANE}" marker-end="url(#egArrR)"/>
        <path id="eggRateComet" class="egg-rate-comet" d="${EGG_RATE_LANE}"/>
        <text class="egg-rate-label" x="188" y="312" font-size="8" font-weight="700">금리 비상 직통</text>
      </g>
      <g class="egg-node t-rate" data-action="egg-node" data-node="7" tabindex="0" role="button" aria-label="금리 비상 전환 · 기준금리 상단 3.50% 이하 시 SGOV 2.75억 → 기본형 5종 일괄 전환">
        <rect class="egg-hit" x="88" y="218" width="184" height="46" rx="14"/>
        <rect class="egg-pill" x="96" y="224" width="168" height="34" rx="11"/>
        <text class="egg-pt rt-name" id="eggRateName" x="108" y="241" text-anchor="start">금리 —</text>
        <text class="egg-pt rt-gap" id="eggRateGap" x="252" y="241" text-anchor="end">—</text>
        <rect class="egg-gauge-bg" x="108" y="247.5" width="144" height="3.4" rx="1.7"/>
        <rect class="egg-gauge-fill" id="eggRateFill" x="108" y="247.5" width="0" height="3.4" rx="1.7"/>
      </g>
      <g class="egg-node t-amber" data-action="egg-node" data-node="0" tabindex="0" role="button" aria-label="출발">
        <rect class="egg-hit" x="80" y="4" width="200" height="28" rx="14"/>
        <circle class="egg-hit" cx="${f(n0[0])}" cy="${f(n0[1])}" r="22"/>
        <rect class="egg-pill" x="82" y="6" width="196" height="24" rx="12"/>
        <text class="egg-pt" x="180" y="21.8" text-anchor="middle">출발 · QQQI 2.5 + SGOV 3.0</text>
        <circle class="egg-dot" cx="${f(n0[0])}" cy="${f(n0[1])}" r="5.5"/>
      </g>
      <g class="egg-node t-green" data-action="egg-node" data-node="1" tabindex="0" role="button" aria-label="1단계 −10%">
        <rect class="egg-hit" x="0" y="157" width="80" height="28" rx="14"/>
        <circle class="egg-hit" cx="${f(n1[0])}" cy="${f(n1[1])}" r="22"/>
        <line class="egg-tie" x1="78" y1="${f(n1[1])}" x2="${f(n1[0] - 6)}" y2="${f(n1[1])}"/>
        <rect class="egg-pill" x="2" y="160" width="76" height="22" rx="11"/>
        <text class="egg-pt" x="40" y="175.2" text-anchor="middle">1단계 −10%</text>
        <circle class="egg-dot" cx="${f(n1[0])}" cy="${f(n1[1])}" r="6"/>
      </g>
      <g class="egg-node t-green" data-action="egg-node" data-node="2" tabindex="0" role="button" aria-label="2단계 −20%">
        <rect class="egg-hit" x="0" y="267" width="80" height="28" rx="14"/>
        <circle class="egg-hit" cx="${f(n2[0])}" cy="${f(n2[1])}" r="22"/>
        <rect class="egg-pill" x="2" y="270" width="76" height="22" rx="11"/>
        <text class="egg-pt" x="40" y="285.2" text-anchor="middle">2단계 −20%</text>
        <circle class="egg-dot" cx="${f(n2[0])}" cy="${f(n2[1])}" r="6"/>
      </g>
      <g class="egg-node t-green" data-action="egg-node" data-node="3" tabindex="0" role="button" aria-label="3단계 −30% 완성 · 기본형 5종">
        <circle class="egg-hit" cx="${f(n3[0])}" cy="${f(n3[1])}" r="20"/>
        <rect class="egg-hit" x="74" y="398" width="212" height="32" rx="16"/>
        <rect class="egg-pill" x="80" y="402" width="200" height="24" rx="12"/>
        <text class="egg-pt" x="180" y="418" text-anchor="middle">3단계 −30% · 완성(기본형 5종)</text>
        <circle class="egg-dot" cx="${f(n3[0])}" cy="${f(n3[1])}" r="6.5"/>
      </g>
      <g class="egg-node t-blue" data-action="egg-node" data-node="4" tabindex="0" role="button" aria-label="회복 · 상승장">
        <rect class="egg-hit" x="274" y="276" width="84" height="32" rx="16"/>
        <circle class="egg-hit" cx="${f(n4[0])}" cy="${f(n4[1])}" r="20"/>
        <rect class="egg-pill" x="278" y="280" width="78" height="23" rx="11.5"/>
        <text class="egg-pt" x="317" y="295.5" text-anchor="middle">회복 · 상승장</text>
        <circle class="egg-dot" cx="${f(n4[0])}" cy="${f(n4[1])}" r="6"/>
      </g>
      <g class="egg-node t-red" data-action="egg-node" data-node="5" tabindex="0" role="button" aria-label="고점 · 복귀 금지">
        <rect class="egg-hit" x="247" y="111" width="100" height="32" rx="16"/>
        <circle class="egg-hit" cx="${f(n5[0])}" cy="${f(n5[1])}" r="20"/>
        <rect class="egg-pill" x="251" y="115" width="96" height="23" rx="11.5"/>
        <text class="egg-pt" x="299" y="130.5" text-anchor="middle">고점 · 복귀 금지</text>
        <circle class="egg-dot" cx="${f(n5[0])}" cy="${f(n5[1])}" r="6"/>
      </g>
      <g class="egg-node t-amber egg-exc egg-exc-strip" data-action="egg-node" data-node="6" tabindex="0" role="button" aria-label="12월 예외 · 배당 부족 시 · SCHD·VOO 차익 → SPYI·GPIQ">
        <rect class="egg-hit" x="10" y="440" width="340" height="48" rx="14"/>
        <rect class="egg-pill" x="18" y="444" width="324" height="40" rx="12"/>
        <text class="egg-pt exc-t1" x="180" y="460" text-anchor="middle">12월 예외 · 배당 부족 시</text>
        <text class="egg-pt exc-end" x="82" y="472.5" text-anchor="middle">SPYI·GPIQ</text>
        <text class="egg-pt exc-end" x="278" y="472.5" text-anchor="middle">SCHD·VOO</text>
        <path class="egg-gold-glow" d="M 240 468 Q 180 482 120 468"/>
        <path class="egg-gold" d="M 240 468 Q 180 482 120 468" marker-end="url(#egArrY)"/>
        <circle class="egg-dot" cx="180" cy="475" r="5"/>
      </g>
      <g id="eggBeacon" class="egg-beacon" style="transform:translate(${f(n0[0])}px, ${f(n0[1])}px)">
        <circle class="egg-glow" r="30" fill="url(#eggBeaconHalo)"/>
        <g id="eggOrbit" class="egg-orbit">
          <circle class="egg-orbit-ring" r="15.5"/>
          <line class="egg-orbit-tick" x1="0" y1="-19.2" x2="0" y2="-16.6"/>
          <line class="egg-orbit-tick" x1="0" y1="19.2" x2="0" y2="16.6"/>
          <line class="egg-orbit-tick" x1="-19.2" y1="0" x2="-16.6" y2="0"/>
          <line class="egg-orbit-tick" x1="19.2" y1="0" x2="16.6" y2="0"/>
        </g>
        <g id="eggRipple" class="egg-ripple-g">
          <circle class="egg-ripple" r="6"/>
          <circle class="egg-ripple r2" r="6"/>
        </g>
        <circle class="egg-bring" r="8.4"/>
        <circle class="egg-bcore" r="6.2" fill="url(#eggCoreGrad)"/>
        <circle class="egg-bdot" r="3.2"/>
        <circle class="egg-glint" cx="-1.8" cy="-2.1" r="1.35"/>
      </g>
    </svg>`;
  }

  /* 비콘 위치: ^NDX 낙폭을 초록 아크 위 정확한 길이로 환산
     0% → 출발, −10% → 1단계, −20% → 2단계, −30% 이하 → 3단계.
     예) −11.50% = 1단계에서 2단계 쪽으로 15% (−10 → −20 구간의 0.15) */
  const eggAnim = { ready: false, lens: null, total: 0, raf: 0, cur: 0, from: 0, target: 0, start: 0, dur: 0, entered: false, route: 'dd', rateTotal: 0 };
  /* 경로 트레이스 색 — 초록 트랙과 같은 계열 */
  const EGG_TONES = [['#F0C05A', '#FFE7B0'], ['#56D364', '#B7F7C1'], ['#56D364', '#B7F7C1'], ['#FF7B72', '#FFC4BF']];
  /* 비콘 색 [본체, 밝은 끝, 깊은 글로우] — 초록 트랙 위에서 튀는 골드-화이트(0·1·2단계), 3단계 핫 코랄-화이트.
     비콘은 prefers-reduced-motion 설정과 무관하게 항상 움직인다. */
  const EGG_BEACON = [['#FFD166', '#FFF1C2', '#FF9F1C'], ['#FFD166', '#FFF1C2', '#FF9F1C'], ['#FFD166', '#FFF1C2', '#FF9F1C'], ['#FF6B6B', '#FFE0DC', '#FF3B4E']];
  /* 금리 비상 전환(기준금리 상단 ≤3.50%) 색 — 시안 계열 */
  const EGG_RATE = { c: ['#38BDF8', '#BAE6FD'], b: ['#38BDF8', '#E0F2FE', '#0284C7'] };

  /* 기준금리 상단이 3.50%(RATE_FLOOR)에 닿는 진행도 — 게이지 0%는 5.50%, 100%는 3.50% */
  function rateProgress(fedHigh) {
    return clamp((RATE_GAUGE_LO - Number(fedHigh)) / (RATE_GAUGE_LO - RATE_FLOOR), 0, 1);
  }
  function eggInitGeo() {
    if (eggAnim.ready) return true;
    const tr = $('#eggTrace'), m0 = $('#eggM0'), m1 = $('#eggM1'), m2 = $('#eggM2'), rp = $('#eggRatePath');
    if (!tr || !m0 || !m1 || !m2 || !rp) return false;
    const total = tr.getTotalLength();
    const l0 = m0.getTotalLength(), l1 = m1.getTotalLength(), l2 = m2.getTotalLength();
    const k = total / ((l0 + l1 + l2) || 1);
    eggAnim.lens = [l0 * k, l1 * k, l2 * k];
    eggAnim.total = total;
    eggAnim.rateTotal = rp.getTotalLength();
    const glow = $('#eggTraceGlow');
    [glow, tr].forEach((p) => { if (p) p.style.strokeDasharray = total.toFixed(2) + ' ' + total.toFixed(2); });
    eggAnim.ready = true;
    return true;
  }
  function eggLenForDd(dd) {
    const L = eggAnim.lens;
    if (!L) return 0;
    const d = Number(dd);
    if (!isFinite(d) || d >= 0) return 0;
    if (d > -10) return L[0] * Math.min(1, -d / 10);
    if (d > -20) return L[0] + L[1] * ((-d - 10) / 10);
    if (d > -30) return L[0] + L[1] + L[2] * ((-d - 20) / 10);
    return L[0] + L[1] + L[2];
  }
  /* 평상시: 초록 트랙의 ^NDX 낙폭 위치 / 금리 비상(≤3.50%): 낙폭 무관 금리 직통선의 끝(3단계 · 완성) */
  function eggRouteTarget(t) {
    if (t.rateSw) return { route: 'rate', len: eggAnim.rateTotal };
    return { route: 'dd', len: eggLenForDd(t.dd) };
  }
  function eggPaint(len, route) {
    const A = eggAnim;
    if (!A.ready) return;
    const rt = route || A.route;
    const be = $('#eggBeacon');
    if (rt === 'rate') {
      const rp = $('#eggRatePath');
      if (!rp) return;
      const total = A.rateTotal;
      const cur = Math.max(0, Math.min(total, len));
      const rcomet = $('#eggRateComet');
      if (rcomet) {
        const tail = Math.min(cur, 26);
        rcomet.style.strokeDasharray = (tail > 0.3 ? tail.toFixed(2) : '0') + ' ' + total.toFixed(2);
        rcomet.style.strokeDashoffset = (tail - cur).toFixed(2);
        rcomet.style.opacity = cur > 0.5 ? '1' : '0';
      }
      const dcomet = $('#eggComet');
      if (dcomet) dcomet.style.opacity = '0';
      const pt = rp.getPointAtLength(cur);
      if (be) be.style.transform = `translate(${pt.x.toFixed(2)}px, ${pt.y.toFixed(2)}px)`;
      A.cur = cur;
      return;
    }
    const tr = $('#eggTrace');
    if (!tr) return;
    const total = A.total;
    const cur = Math.max(0, Math.min(total, len));
    const off = (total - cur).toFixed(2);
    tr.style.strokeDashoffset = off;
    const glow = $('#eggTraceGlow');
    if (glow) glow.style.strokeDashoffset = off;
    const comet = $('#eggComet');
    if (comet) {
      const tail = Math.min(cur, 30);
      comet.style.strokeDasharray = (tail > 0.3 ? tail.toFixed(2) : '0') + ' ' + total.toFixed(2);
      comet.style.strokeDashoffset = (tail - cur).toFixed(2);
      comet.style.opacity = cur > 0.5 ? '1' : '0';
    }
    const rcomet = $('#eggRateComet');
    if (rcomet) rcomet.style.opacity = '0';
    const pt = tr.getPointAtLength(cur);
    if (be) be.style.transform = `translate(${pt.x.toFixed(2)}px, ${pt.y.toFixed(2)}px)`;
    A.cur = cur;
  }
  function eggCancel() {
    if (eggAnim.raf) { cancelAnimationFrame(eggAnim.raf); eggAnim.raf = 0; }
  }
  function eggStop() { eggCancel(); eggAnim.dur = 0; }
  function eggRun() {
    eggCancel();
    const step = (now) => {
      const A = eggAnim;
      const p = A.dur > 0 ? Math.min(1, (now - A.start) / A.dur) : 1;
      const e = 1 - Math.pow(1 - p, 3); // cubic ease-out
      if (p < 1) {
        eggPaint(A.from + (A.target - A.from) * e, A.route);
        A.raf = requestAnimationFrame(step);
      } else {
        A.raf = 0; A.dur = 0;
        eggPaint(A.target, A.route);
      }
    };
    eggAnim.raf = requestAnimationFrame(step);
  }
  function eggPlayEntry(t) {
    if (!eggInitGeo()) return;
    const tg = eggRouteTarget(t);
    const A = eggAnim;
    eggCancel();
    A.route = tg.route;
    A.entered = true;
    A.from = 0;
    A.target = tg.len;
    A.start = performance.now();
    A.dur = 1400;
    eggPaint(0, A.route);
    eggRun();
  }
  function eggSync(t) {
    if (!eggInitGeo()) return;
    const tg = eggRouteTarget(t);
    const A = eggAnim;
    if (!A.entered) { A.route = tg.route; eggStop(); eggPaint(tg.len, A.route); return; }
    if (A.route !== tg.route) {
      eggCancel();
      A.route = tg.route;
      A.from = 0;
      A.target = tg.len;
      A.start = performance.now();
      A.dur = 1200;
      eggPaint(0, A.route);
      eggRun();
      return;
    }
    if (Math.abs(tg.len - A.target) < 0.05) return;
    if (A.raf) { A.target = tg.len; return; }
    A.from = A.cur;
    A.target = tg.len;
    A.start = performance.now();
    A.dur = 650;
    eggRun();
  }
  function eggSetTone(t) {
    const svg = $('#eggSvg');
    if (!svg) return;
    svg.classList.toggle('rate-on', !!t.rateSw);
    const c = t.rateSw ? EGG_RATE.c : (EGG_TONES[t.stage] || EGG_TONES[0]);
    svg.style.setProperty('--egg-c', c[0]);
    svg.style.setProperty('--egg-c-bright', c[1]);
    const b = t.rateSw ? EGG_RATE.b : (EGG_BEACON[t.stage] || EGG_BEACON[0]);
    svg.style.setProperty('--egg-b', b[0]);
    svg.style.setProperty('--egg-b-bright', b[1]);
    svg.style.setProperty('--egg-b-deep', b[2]);
  }

  function updateEgg() {
    if (!state.market || !$('#eggSvg')) return;
    const t = triggerInfo();
    const badge = triggerBadge();
    const gapPp = Math.max(0, t.fedHigh - RATE_FLOOR).toFixed(2);
    eggSetTone(t);
    eggSync(t);
    const svgEl = $('#eggSvg');
    if (svgEl) svgEl.classList.toggle('rate-peek', !t.rateSw && state.eggSel === 7);
    // 현재 위치 박스 — 평상시 ^NDX 낙폭 / 금리 비상 시 Fed 기준금리
    const ddEl = $('#eggNowDd'), stEl = $('#eggNowStage'), subEl = $('#eggNowSub');
    if (ddEl) {
      ddEl.textContent = t.rateSw ? `Fed ${t.fedHigh.toFixed(2)}% ≤ 3.5%` : '^NDX ' + pctStr(t.dd);
      ddEl.setAttribute('font-size', t.rateSw ? '13' : '14');
    }
    if (stEl) {
      stEl.textContent = t.rateSw ? '금리 비상 전환' : badge.text;
      stEl.setAttribute('fill', t.rateSw ? '#38BDF8' : badge.cls === 'amber' ? '#F0A020' : badge.cls === 'red' ? '#F6465D' : badge.cls === 'blue' ? '#7CA5FF' : '#787B86');
    }
    if (subEl) {
      subEl.textContent = t.rateSw ? '^NDX ' + pctStr(t.dd) : `Fed ${t.fedHigh.toFixed(2)}% · −${gapPp}%p`;
      subEl.setAttribute('fill', t.rateSw ? '#9AA3B2' : '#E8BE6A');
    }
    // 금리 비상 노드(배지) + 진행 게이지
    const fill = $('#eggRateFill');
    if (fill) fill.setAttribute('width', (144 * rateProgress(t.fedHigh)).toFixed(1));
    const rn = $('#eggRateName'), rg = $('#eggRateGap');
    if (rn) rn.textContent = `금리 ${t.fedHigh.toFixed(2)}%`;
    if (rg) rg.textContent = t.rateSw ? '≤3.5% 충족 · 발동' : `≤3.5%까지 ${gapPp}%p`;
    const rnEl = $('#eggSvg .egg-node[data-node="7"]');
    if (rnEl) rnEl.setAttribute('aria-label', t.rateSw ? '금리 비상 전환 발동 · 기준금리 상단 3.50% 이하 · SGOV 2.75억 → 기본형 5종 일괄 전환' : `금리 ${t.fedHigh.toFixed(2)}% · 3.5%까지 ${gapPp}%p · 기준금리 상단 3.50% 이하 시 SGOV 2.75억 → 기본형 5종 일괄 전환`);
    $$('#eggSvg .egg-node').forEach((g) => {
      const id = Number(g.dataset.node);
      g.classList.toggle('cur', id === t.stage && !t.rateSw);
      g.classList.toggle('sel', state.eggSel != null && id === state.eggSel);
    });
    [0, 1, 2].forEach((i) => { const g = $('#eggSeg' + i); if (g) g.classList.toggle('dim', t.stage < i + 1); });
    // 하단 요약 바 — 금리 비상 발동 시 기본 선택은 금리 노드
    const pick = state.eggSel != null ? state.eggSel : (t.rateSw ? 7 : t.stage);
    const sel = EGG_NODES[pick] || EGG_NODES[0];
    const isNow = pick === 7 ? t.rateSw : (pick === t.stage && !t.rateSw);
    let desc = sel.d, long = !!sel.long;
    if (pick === 7) {
      desc = t.rateSw ? 'SGOV 2.75억 → 기본형 5종 (0.25억 버퍼 유지)' : '기준금리 상단 ≤3.50% 도달 시 낙폭 무관 SGOV 2.75억 → 기본형 5종 일괄 전환 (0.25억 버퍼 유지)';
      long = true;
    }
    const dEl = $('#eggDetail');
    if (dEl) {
      const html = `<i class="egg-ddot t-${sel.tone}"></i><span class="egg-dk">${sel.short}${isNow ? ' · 지금' : ''}</span><span class="egg-dr">${desc}</span>`;
      if (dEl._html !== html) {
        dEl.innerHTML = html; dEl._html = html;
        dEl.classList.toggle('long', long);
      }
    }
    const em = $('#eggMeta');
    if (em) em.textContent = t.rateSw ? `Fed ${t.fedHigh.toFixed(2)}% · 금리 비상 전환` : `^NDX ${pctStr(t.dd)} · ${EGG_NODES[t.stage].short}`;
  }
  /* 반달걀 노드 선택 — 금리 노드(7)는 주문 계산의 `금리 3.5% 이하` 시나리오(SCEN_A[4])와 연결 */
  function selectEggNode(node) {
    state.eggSel = node;
    if (node === 7) {
      state.mode = 'A'; state.scenA = 4;
      state.scenPick = 4; state.scenAuto = false;
      state.aAmt = null; state.aShares = null;
      renderCalcAll();
      renderStages();
      const cc = $('#calcCard');
      if (cc) { cc.classList.remove('pulse'); void cc.offsetWidth; cc.classList.add('pulse'); }
    }
    updateEgg();
  }
  function renderEgg() {
    if (!state.market) return;
    const wrap = $('#eggSvgWrap');
    if (wrap && !$('#eggSvg')) {
      wrap.innerHTML = eggSvgHtml();
      eggStop();
      eggAnim.ready = false; eggAnim.cur = 0; eggAnim.target = 0; eggAnim.entered = false; eggAnim.route = 'dd';
    }
    updateEgg();
    if (state.tab === 'signals' && !eggAnim.entered) eggPlayEntry(triggerInfo());  }

  function renderSignals() {
    renderEgg();
    renderCalcTop();
    renderCalcBody();
    renderCalcInputs();
    renderCalcManual();
    renderPlaybook();
    renderPrinciples();
    renderStages();
    renderRateRule();
    renderFinalWeights();
    $('#calcMeta').textContent = state.ws.on ? '실시간 시세' : `${fmtKstTime(state.market.updated_at)} 시세`;
    $('#ladderMeta').textContent = `나스닥100 ${pctStr(state.market.indices.NDX.dd_pct)}`;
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

    let h = `<div class="cmp-head"><span>월 기준</span><span class="on">지금 보유</span><span>전환 후 5종</span></div>`;
    const rows = [
      [A.recent && B.recent ? '세후 월배당 (최근 분배금)' : '세후 월배당 (1년 평균)', fm(A.netM), fm(B.netM), 'big', ''],
      ['지방세', '−' + fm(A.localM), '−' + fm(B.localM), 'dimrow', ''],
      ['태국세', '−' + fm(A.thaiM), '−' + fm(B.thaiM), 'dimrow', ''],
      ['고정비', '−' + fm(A.fixedM), '−' + fm(B.fixedM), 'dimrow', ''],
      ['월 잔여', sm(A.leftM), sm(B.leftM), 'big', 'left'],
    ];
    rows.forEach(([l, a, b, rcls, flag]) => {
      const ac = flag === 'left' ? (A.leftM >= 0 ? 'up' : 'down') : '';
      const bc = flag === 'left' ? (B.leftM >= 0 ? 'up' : 'down') : '';
      h += `<div class="cmp-row ${rcls}"><span class="cl">${l}</span><span class="cv ${ac}">${a}</span><span class="cv ${bc}">${b}</span></div>`;
    });
    h += `<div class="cmp-row"><span class="cl">−30% 하락 시</span><span class="cv down">${stress(st.q9)}</span><span class="cv down">${stress(st.v8)}</span></div>`;
    h += `<div class="cmp-row"><span class="cl">남는 현금</span><span class="cv">${(st.q9.ammo_krw / 1e8).toFixed(2)}억</span><span class="cv">${(st.v8.ammo_krw / 1e8).toFixed(2)}억</span></div>`;
    $('#cmpCard').innerHTML = h;

    // holdings donut
    const S = pfStats('q9');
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
    let hh = `<div class="hold-grid"><div class="donut-wrap"><svg viewBox="0 0 124 124" role="img" aria-label="보유 비중 도넛"><circle cx="62" cy="62" r="46" fill="none" stroke="#1C2127" stroke-width="14"/>${circles}</svg><div class="donut-center"><b>${eok(total)}</b><span>평가액</span></div></div><div class="hold-list">`;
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
    $('#holdMeta').textContent = 'QQQI · SGOV';

    // synced holdings snapshot
    const q = H.portfolios.q9, v = H.portfolios.v8;
    const ql = q.positions.map((p) => `<b>${p.ticker}</b> ${nf(p.shares)}주`).join(' · ');
    const vl = v.positions.map((p) => `<b>${p.ticker}</b> ${nf(p.shares)}`).join(' · ');
    let sh = `<div class="sync-block"><div class="sync-name">지금 보유<span>합계 ₩${nf(q.ref_total_krw)}</span></div><div class="sync-lines">${ql}<br>당시 비중 QQQI 45.46% · SGOV 54.54% · ₩/$ ${nf(H.fx_ref, 2)}</div></div>`;
    sh += `<div class="sync-block"><div class="sync-name">전환 후 5종<span>투자 ₩${nf(v.ref_total_krw - v.buffer_krw)}</span></div><div class="sync-lines">${vl}<br>+ 현금 버퍼 ₩${nf(v.buffer_krw)} = ₩${nf(v.ref_total_krw)}</div></div>`;
    sh += `<div class="sync-note">${H.as_of.replace(' KST', '')} 기준 · 매매한 뒤에는 주수를 직접 고쳐야 반영됩니다</div>`;
    $('#syncCard').innerHTML = sh;

    $('#checkCard').innerHTML = CHECKS.map(([t, s], i) => `<div class="chk"><span class="n">${i + 1}</span><div><div class="ct">${t}</div><div class="cs">${s}</div></div></div>`).join('');
  }

  /* ------------------------------------------------------------------ */
  /* 실시간 시세 (Yahoo Finance 웹소켓 · 키 없음)                          */
  /* ------------------------------------------------------------------ */
  const WS_URL = 'wss://streamer.finance.yahoo.com/?version=2';
  const WS_MAP = {
    'KRW=X': ['fx'], 'THB=X': ['fx_thb'], '^NDX': ['idx', 'NDX'], '^GSPC': ['idx', 'SPX'],
    QQQI: ['etf', 'QQQI'], SGOV: ['etf', 'SGOV'], JEPQ: ['etf', 'JEPQ'], GPIQ: ['etf', 'GPIQ'],
    SPYI: ['etf', 'SPYI'], SCHD: ['etf', 'SCHD'], VOO: ['etf', 'VOO'],
  };
  const r2 = (v) => Math.round(v * 100) / 100;

  // 시세 메시지(protobuf) 해석: 1 종목, 2 가격, 3 시각, 7 장 구분, 8 등락률
  function pbDecode(b) {
    const out = {};
    const n = b.length;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let i = 0;
    const varint = () => {
      let r = 0, m = 1, c;
      do { c = b[i++]; r += (c & 0x7f) * m; m *= 128; } while (c >= 0x80 && i < n);
      return r;
    };
    while (i < n) {
      const key = varint();
      const f = Math.floor(key / 8), w = key % 8;
      if (w === 0) out[f] = varint();
      else if (w === 5) { out[f] = dv.getFloat32(i, true); i += 4; }
      else if (w === 1) { out[f] = dv.getFloat64(i, true); i += 8; }
      else if (w === 2) {
        const len = varint();
        if (f === 1) out[1] = String.fromCharCode.apply(null, b.subarray(i, i + len));
        i += len;
      } else break;
    }
    return out;
  }

  function applyTick(sym, t) {
    const M = state.market, m = WS_MAP[sym];
    if (!M || !m || !(t.price > 0)) return false;
    if (m[0] === 'fx' || m[0] === 'fx_thb') {
      const tgt = m[0] === 'fx' ? M.fx : M.fx_thb;
      if (!tgt) return false;
      tgt.price = r2(t.price);
      if (isFinite(t.chg)) tgt.chg_pct = r2(t.chg);
      return true;
    }
    if (!t.regular) return false; // 정규장 체결만 반영 (프리·애프터 제외)
    const d = m[0] === 'idx' ? M.indices[m[1]] : M.etfs[m[1]];
    if (!d) return false;
    d.price = r2(t.price);
    if (isFinite(t.chg)) d.chg_pct = r2(t.chg);
    let hi = d.high_52w || d.high52, lo = d.low_52w || d.low52;
    if (t.price > hi) { hi = r2(t.price); d.high_52w = hi; d.high52 = hi; }
    if (t.price < lo) { lo = r2(t.price); d.low_52w = lo; d.low52 = lo; }
    const dd = r2((t.price / hi - 1) * 100);
    d.dd_pct = dd; d.drawdown_52w_pct = dd;
    if (hi > lo) d.pos_52w_pct = r2((t.price - lo) / (hi - lo) * 100);
    return true;
  }
  // 시세 파일을 새로 받은 뒤, 그보다 나중에 들어온 체결가를 다시 얹는다
  function reapplyTicks() {
    const base = Date.parse(state.market.updated_at) || 0;
    Object.keys(state.ticks).forEach((sym) => {
      const t = state.ticks[sym];
      if (t.at >= base - 60000) applyTick(sym, t);
    });
  }

  function wsOpen() {
    const W = state.ws;
    if (document.hidden || !('WebSocket' in window)) return;
    if (W.sock && W.sock.readyState <= 1) return;
    let s;
    try { s = new WebSocket(WS_URL); } catch (e) { wsRetry(); return; }
    W.sock = s;
    s.onopen = () => {
      W.on = true; W.retry = 0;
      s.send(JSON.stringify({ subscribe: Object.keys(WS_MAP) }));
      if (state.market) renderTopStatus();
    };
    s.onmessage = (ev) => {
      try {
        let raw = ev.data;
        if (typeof raw !== 'string') return;
        if (raw.charAt(0) === '{') {
          const j = JSON.parse(raw);
          if (j.type && j.type !== 'pricing') return;
          raw = j.message;
        }
        const bin = atob(raw);
        const bytes = new Uint8Array(bin.length);
        for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
        const p = pbDecode(bytes);
        const sym = p[1];
        if (!sym || !WS_MAP[sym]) return;
        const t = { price: p[2], chg: p[8], regular: p[7] === 1, at: Date.now() };
        state.ticks[sym] = t;
        W.last = t.at;
        if (applyTick(sym, t)) W.dirty = true;
      } catch (e) { /* 깨진 메시지는 버린다 */ }
    };
    s.onclose = () => {
      if (W.sock !== s) return;
      W.sock = null; W.on = false;
      if (state.market) renderTopStatus();
      wsRetry();
    };
    s.onerror = () => { try { s.close(); } catch (e) { /* noop */ } };
  }
  function wsRetry() {
    const W = state.ws;
    clearTimeout(W.timer);
    if (document.hidden) return;
    W.timer = setTimeout(wsOpen, Math.min(30000, 2000 * Math.pow(2, W.retry++)));
  }
  function wsClose() {
    const W = state.ws;
    clearTimeout(W.timer);
    const s = W.sock;
    W.sock = null; W.on = false;
    if (s) { try { s.close(); } catch (e) { /* noop */ } }
  }
  // 지금 보이는 탭만 다시 그린다 (입력 중인 칸은 건드리지 않음)
  function liveRender() {
    if (!state.market) return;
    renderTopStatus();
    renderHeroFx();
    if (state.tab === 'markets') renderMarkets();
    else if (state.tab === 'chart') renderChartHead();
    else if (state.tab === 'signals') {
      const ae = document.activeElement;
      const typing = ae && ae.tagName === 'INPUT';
      renderCalcBody();
      renderStages();
      updateEgg();
      $('#calcMeta').textContent = state.ws.on ? '실시간 시세' : `${fmtKstTime(state.market.updated_at)} 시세`;
      $('#ladderMeta').textContent = `나스닥100 ${pctStr(state.market.indices.NDX.dd_pct)}`;
      if (!typing) { renderCalcTop(); renderRateRule(); }
    } else if (state.tab === 'portfolio') renderPortfolio();
  }

  /* ------------------------------------------------------------------ */
  /* 은퇴 탭 (data/plan.json)                                             */
  /* ------------------------------------------------------------------ */
  function barChart(md) {
    const W = 350, H = 168, base = 136, top = 22, maxV = 370;
    const y = (v) => base - (v / maxV) * (base - top);
    let g = `<line x1="8" y1="${base}" x2="${W - 6}" y2="${base}" stroke="#2A2E39"/>`;
    const fy = y(md.fixed_line);
    g += `<line x1="8" y1="${fy.toFixed(1)}" x2="${W - 6}" y2="${fy.toFixed(1)}" stroke="#787B86" stroke-dasharray="3 4"/>`;
    md.values.forEach((v, i) => {
      const x = 14 + i * 28, m = i + 1;
      const isMin = m === md.min.month, isMax = m === md.max.month;
      const col = isMin ? '#F6465D' : isMax ? '#F0A020' : 'rgba(46,155,255,.55)';
      const by = y(v);
      g += `<rect x="${x}" y="${by.toFixed(1)}" width="16" height="${(base - by).toFixed(1)}" rx="3" fill="${col}"/>`;
      g += `<text x="${x + 8}" y="${base + 16}" text-anchor="middle" font-size="11" font-weight="700" fill="${isMin || isMax ? col : '#787B86'}">${m}</text>`;
      if (isMin || isMax) g += `<text x="${x + 8}" y="${(by - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="${col}">${Math.round(v)}</text>`;
    });
    return `<svg class="pl-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="월별 세후 배당">${g}</svg>`;
  }
  function trackChart(tr) {
    const W = 350, H = 190, L = 36, R = 344, T = 14, B = 150, lo = 5, hi = 8;
    const y = (v) => B - (v - lo) / (hi - lo) * (B - T);
    const n = tr.q9.series.length;
    const x = (i) => L + (R - L) * i / (n - 1);
    let g = '';
    for (let v = lo; v <= hi; v++) {
      g += `<line x1="${L}" y1="${y(v)}" x2="${R}" y2="${y(v)}" stroke="rgba(255,255,255,.06)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" font-weight="600" fill="#5D606B">${v}억</text>`;
    }
    g += `<line x1="${L}" y1="${y(5.5)}" x2="${R}" y2="${y(5.5)}" stroke="#787B86" stroke-dasharray="2 5" opacity=".6"/>`;
    const line = (arr, col) => `<polyline fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" points="${arr.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}"/>`;
    g += line(tr.v8.series, '#2E9BFF') + line(tr.q9.series, '#F0A020');
    [['2024.01', 0, 'start'], ['2025', 12, 'middle'], ['2026', 24, 'middle'], ['2026.11', n - 1, 'end']].forEach(([t, i, a]) => {
      g += `<text x="${x(i).toFixed(1)}" y="${B + 18}" text-anchor="${a}" font-size="11" font-weight="600" fill="#5D606B">${t}</text>`;
    });
    return `<svg class="pl-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="총자산 변화">${g}</svg>`;
  }

  function renderPlan() {
    const P = state.plan;
    const box = $('#planBody');
    if (!P) { box.innerHTML = '<div class="err-box">은퇴 자료를 불러오지 못했습니다. 새로고침해 주세요.</div>'; return; }
    const sec = (t, meta) => `<div class="sec"><b>${t}</b>${meta ? `<span class="meta">${meta}</span>` : ''}</div>`;
    const lines = (rows) => rows.map(([l, v]) => `<div class="rule-line"><span>${l}</span><b>${v}</b></div>`).join('');
    const steps = (arr) => arr.map((t, i) => `<div class="chk"><span class="n">${i + 1}</span><div class="pl-step">${t}</div></div>`).join('');
    const tiles = (arr) => `<div class="kpi-grid">${arr.map((k) => `<div class="kpi"><div class="l">${k.l}</div><div class="v ${k.tone || ''}">${k.v}</div><div class="s multi">${k.s}</div></div>`).join('')}</div>`;
    let a = '', b = '';

    if (state.planTab === 'life' && !P.life) state.planTab = 'cash';
    $$('#planSeg button').forEach((b) => b.classList.toggle('on', b.dataset.plan === state.planTab));
    if (state.planTab === 'life') {
      const L = P.life, x = lifeStatus(), T = L.table;
      if (x) a += sec('이번 달', '지금 시세로 판정') + `<div class="card">${lifeHtml(x)}</div>`;
      a += sec('규칙 4가지', L.date);
      a += `<div class="card">${L.rules.map((r, i) => `<div class="chk"><span class="n">${i + 1}</span><div><div class="ct">${r.t}</div><div class="cs">${r.d}</div><div class="life-e">${r.e}</div></div></div>`).join('')}</div>`;
      a += sec('하지 말 것') + `<div class="card">${lines(L.donts)}</div>`;
      b += sec('과거 재생 결과', T.basis);
      b += `<div class="card"><div class="pl-tbl w4 head">${T.head.map((h) => `<span>${h}</span>`).join('')}</div>${T.rows.map(([n, d, k, x2, c]) => `<div class="pl-tbl w4"><span>${n}${d ? `<small>${d}</small>` : ''}</span><b>${k}</b><b class="down">${x2}</b><b>${c}</b></div>`).join('')}<div class="pl-note">${T.note}</div></div>`;
      b += sec('물가를 고정해서 보면', '규칙 1 · 2') + `<div class="card">${lines(L.infl3)}</div>`;
      if (L.pension) b += sec('국민연금을 넣으면', L.pension.meta) + `<div class="card">${lines(L.pension.rows)}<div class="pl-note">${L.pension.note}</div></div>`;
      b += sec('왜 이렇게 되나') + `<div class="card">${lines(L.why)}<div class="pl-note">${L.why_note}</div></div>`;
      b += sec('남는 위험', '규칙 1 · 2 · 3 기준') + `<div class="card">${lines(L.risks)}<div class="pl-note">${L.limits}</div></div>`;
    } else if (state.planTab === 'cash') {
      const md = P.monthly_dividend;
      a += sec('한눈에', `${P.as_of} 계획`) + tiles(P.summary);
      a += sec('월별 세후 배당', md.basis);
      a += `<div class="card">${barChart(md)}
        <div class="pl-legend"><span><i style="background:#F6465D"></i>최저 ${md.min.month}월 <b>${md.min.text}</b></span><span><i style="background:#F0A020"></i>최고 ${md.max.month}월 <b>${md.max.text}</b></span><span>평균 <b>${md.avg}</b></span></div>
        <div class="pl-note">점선은 월 고정비 ${md.fixed_line}만 · 고정비에 못 미치는 달 <b>${md.short_months}개월</b></div></div>`;
      a += sec('1년차 실수령', '지금 보유') + `<div class="card">${lines(P.net_first_year)}</div>`;
      b += sec('SGOV 금리가 배당에 반영되면') + `<div class="card">${lines(P.sgov_forward)}</div>`;
      b += sec('12월 말 지표', P.indicators.period) + tiles(P.indicators.items);
      b += sec('돈이 흐르는 길') + `<div class="card">${P.flow.steps.map((s, i) => `<div class="chk"><span class="n">${i + 1}</span><div><div class="ct">${s.t}</div><div class="cs">${s.d}</div></div></div>`).join('')}<div class="pl-note">${P.flow.note}</div></div>`;
    } else if (state.planTab === 'cost') {
      a += sec('고정비 3단계', '월 기준');
      a += P.fixed_phases.map((f) => `<div class="card pl-phase"><div class="pl-ph-top"><span class="pl-ph-n">${f.name}</span><span class="pl-ph-p">${f.period}</span><b>${f.v}</b></div><div class="pl-ph-d">${f.d}</div></div>`).join('');
      if (P.pension) a += sec(P.pension.title, P.pension.meta) + `<div class="card">${lines(P.pension.lines)}<div class="pl-note">${P.pension.note}</div></div>`;
      a += sec('보험') + `<div class="card"><div class="pl-ins">${P.insurance.domestic}</div><div class="divider"></div><div class="pl-ins"><b>${P.insurance.travel[0]}</b> · ${P.insurance.travel[2]}<br><span>${P.insurance.travel[1]}</span></div></div>`;
      b += sec('생활비 내역', P.living.total);
      b += `<div class="card">${P.living.items.map(([nm, won, pct]) => `<div class="pl-bar"><span class="pl-bn">${nm}</span><span class="pl-bt"><span style="width:${(pct / 20 * 100).toFixed(1)}%"></span></span><span class="pl-bv">${won}만<i>${pct}%</i></span></div>`).join('')}</div>`;
    } else if (state.planTab === 'test') {
      const tr = P.track, bt = P.backtest;
      a += sec('실제 수익 비교', tr.period);
      a += `<div class="card"><div class="pl-duo">
          <div><span><i style="background:#F0A020"></i>${tr.q9.label}</span><b>${tr.q9.end}</b><em>${tr.q9.d}</em></div>
          <div><span><i style="background:#2E9BFF"></i>${tr.v8.label}</span><b>${tr.v8.end}</b><em>${tr.v8.d}</em></div>
        </div>${trackChart(tr)}<div class="pl-note">${tr.start} · ${tr.note}</div></div>`;
      a += sec('시장이 30% 빠지면', '평가손실 추정');
      a += `<div class="card">${P.stress.rows.map(([n, v, d]) => `<div class="rule-line"><span>${n}<small>${d}</small></span><b class="down">${v}</b></div>`).join('')}<div class="pl-note">${P.stress.assume}</div></div>`;
      if (P.check) b += sec(P.check.title, P.check.date) + `<div class="card">${lines(P.check.rows)}<div class="pl-note">${P.check.note}</div></div>`;
      b += sec('기본형 백테스트', '5.50억 출발 · 매도 0') + tiles(bt.items);
      b += sec('고갈 확률', bt.rolling.basis);
      b += `<div class="card"><div class="pl-tbl head"><span>보유 기간</span><span>고갈</span><span>반토막</span></div>${bt.rolling.rows.map(([p, x, h]) => `<div class="pl-tbl"><span>${p}</span><b>${x}</b><b>${h}</b></div>`).join('')}<div class="pl-note">${bt.rolling.note}</div></div>`;
      b += sec('QQQ 큰 하락', '고점 → 저점');
      b += `<div class="card"><div class="pl-tbl head"><span>구간</span><span>QQQ</span><span>CC70</span></div>${bt.qqq.map(([n, p, q, c]) => `<div class="pl-tbl"><span>${n}<small>${p}</small></span><b class="down">${q}</b><b class="down">${c}</b></div>`).join('')}</div>`;
    } else {
      const T = P.tax;
      const blk = (o) => sec(o.t, o.when) + `<div class="card">${steps(o.steps)}</div>`;
      a += blk(T.nhis) + blk(T.kr);
      b += blk(T.th);
      b += `<div class="card pl-sum">${T.net}</div>`;
      b += sec('지킬 것') + `<div class="card">${steps(P.rules)}</div>`;
    }
    box.innerHTML = `<div class="p-grid"><div class="p-col">${a}</div><div class="p-col">${b}</div></div>`;
  }

  /* ------------------------------------------------------------------ */
  /* 알림 설정 (앱 안에서만 보임)                                         */
  /* ------------------------------------------------------------------ */
  const APP = window.HappyDong || null;
  function alertState() {
    try { return JSON.parse(APP.getAlertState()); } catch (e) { return null; }
  }
  function renderAlertSheet() {
    const s = alertState();
    if (!s) return;
    const row = (key, t, d, on) => `<div class="al-row"><div><div class="al-t">${t}</div><div class="al-d">${d}</div></div>${key
      ? `<button type="button" class="sw ${on ? 'on' : ''}" data-action="alert-toggle" data-key="${key}" data-on="${on ? 1 : 0}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${t}"><i></i></button>`
      : '<span class="al-fixed">항상 켜짐</span>'}</div>`;
    let h = '';
    if (!s.allowed) h += '<div class="al-warn"><span>휴대폰에서 이 앱의 알림이 꺼져 있습니다.</span><button type="button" class="link-btn" data-action="alert-perm">알림 켜기</button></div>';
    h += row('', '분할 매수 단계', '나스닥100이 고점 대비 −10% · −20% · −30%에 닿을 때');
    h += row('', '기준금리 변동', '연준이 금리를 바꿀 때 · 3.50% 이하와 5.00% 이상은 중요 알림');
    h += row('us10y', '미 국채 10년 금리', '직전 알림보다 0.15%p 넘게 움직일 때', s.us10y);
    h += row('fx', '원/달러 환율', '하루에 1.5% 넘게 움직일 때', s.fx);
    h += row('stale', '시세 갱신 지연', '시세가 두 번 연속 제때 안 들어올 때', s.stale);
    h += `<div class="al-foot"><span>15분마다 확인 · 마지막 ${s.lastCheck || '아직 없음'}</span><button type="button" class="link-btn" data-action="alert-test">시험 알림 보내기</button></div>`;
    if (!s.battery) h += '<div class="al-warn soft"><span>절전 기능이 확인을 늦출 수 있습니다.</span><button type="button" class="link-btn" data-action="alert-battery">배터리 제한 풀기</button></div>';
    $('#alertBody').innerHTML = h;
  }
  function openAlertSheet() { renderAlertSheet(); $('#alertSheet').hidden = false; }
  function closeAlertSheet() { $('#alertSheet').hidden = true; }
  function onAlertAction(act, el) {
    if (act === 'alert-close') { closeAlertSheet(); return; }
    if (!APP) return;
    try {
      if (act === 'alert-toggle') APP.setAlert(el.dataset.key, el.dataset.on !== '1');
      else if (act === 'alert-test') APP.testAlert();
      else if (act === 'alert-perm') APP.openNotifSettings();
      else if (act === 'alert-battery') APP.requestBattery();
    } catch (e) { /* 앱 버전이 낮으면 무시 */ }
    setTimeout(renderAlertSheet, act === 'alert-toggle' ? 0 : 800);
  }
  /* ------------------------------------------------------------------ */
  /* 아이폰: 홈 화면에 추가(설치)                                          */
  /* ------------------------------------------------------------------ */
  const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const IS_STANDALONE = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  function openIosSheet() {
    const here = location.origin + location.pathname;
    const steps = [
      IS_IOS ? '지금 화면을 <b>사파리</b>로 엽니다 (다른 앱 안에서 열렸다면 사파리로 열기)' : `아이폰 <b>사파리</b>에서 이 주소를 엽니다<br><span class="ios-url">${here}</span>`,
      '화면 아래 <b>공유</b> 버튼(네모에서 화살표가 올라가는 모양)을 누릅니다',
      '목록에서 <b>홈 화면에 추가</b>를 누르고, 오른쪽 위 <b>추가</b>를 누릅니다',
      '홈 화면에 생긴 <b>온새미로</b> 아이콘으로 엽니다',
    ];
    $('#iosBody').innerHTML = steps.map((t, i) => `<div class="chk"><span class="n">${i + 1}</span><div class="pl-step">${t}</div></div>`).join('') +
      '<div class="pl-note">설치하면 앱처럼 전체 화면으로 열리고 시세도 실시간으로 바뀝니다.<br>닫아 둔 동안 오는 알림은 안드로이드 앱에서만 됩니다. 아이폰은 열었을 때 맨 위에 매수 구간이 표시됩니다.</div>';
    $('#iosSheet').hidden = false;
  }

  function initAlerts() {
    if (!APP) return;
    const btn = $('#alertBtn');
    btn.hidden = false;
    btn.addEventListener('click', openAlertSheet);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#alertSheet').hidden) renderAlertSheet(); });
  }


  /* ------------------------------------------------------------------ */
  /* wiring                                                              */
  /* ------------------------------------------------------------------ */
  function renderAll() {
    renderTopStatus();
    renderHeroFx();
    renderMarkets();
    renderChartHead();
    renderSignals();
    renderPortfolio();
    renderPlan();
    $('#foot').innerHTML = '시세 Yahoo Finance · 금리 NY Fed · 미 재무부 · 차트 TradingView' + ((APP || IS_STANDALONE) ? '' : '<br><a class="foot-link" href="./dist/%EC%98%A8%EC%83%88%EB%AF%B8%EB%A1%9C.apk" download="온새미로.apk">안드로이드 앱 받기</a><button type="button" class="foot-link" data-action="ios-open">아이폰 앱 받기</button>');
  }

  function switchTab(tab) {
    state.tab = tab;
    $$('.panel').forEach((p) => p.classList.toggle('on', p.id === 'panel-' + tab));
    $$('#topNav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $$('#bottomNav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    if (tab === 'chart') {
      if (!state.chartMounted || state.chartSym !== state.symbol) mountTvChart(state.symbol);
    }
    if (state.market) liveRender();
    if (tab === 'signals' && state.market) eggPlayEntry(triggerInfo());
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
      if (e.target.classList && e.target.classList.contains('sheet-back')) { e.target.hidden = true; return; }
      const tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) { switchTab(tabBtn.dataset.tab); return; }
      const el = e.target.closest('[data-action]');
      if (!el || !state.market) return;
      const act = el.dataset.action;
      if (act === 'sym') {
        setSymbol(el.dataset.sym);
      } else if (act === 'openChart') {
        setSymbol(el.dataset.sym);
        switchTab('chart');
      } else if (act === 'mode') {
        state.mode = el.dataset.mode;
        state.aAmt = null; state.aShares = null; state.sellPctB = null;
        renderCalcAll();
        renderPlaybook();
        renderStages();
      } else if (act === 'scen') {
        const id = Number(el.dataset.scen);
        state.scenPick = id; state.scenAuto = false;
        if (state.mode === 'A') { state.scenA = id; state.eggSel = id === 4 ? 7 : id; } else state.scenB = id;
        state.aAmt = null; state.aShares = null; state.sellPctB = null;
        renderCalcAll();
        renderStages();
        updateEgg();
      } else if (act === 'stage-pick') {
        const id = Number(el.dataset.scen);
        state.scenPick = id; state.scenAuto = false;
        state.mode = 'A'; state.scenA = id;
        state.aAmt = null; state.aShares = null; state.sellPctB = null;
        state.eggSel = id;
        renderCalcAll();
        renderPlaybook();
        renderStages();
        updateEgg();
        const card = $('#calcCard');
        if (card) {
          card.classList.remove('pulse'); void card.offsetWidth; card.classList.add('pulse');
          if (window.innerWidth < 900) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (act === 'egg-node') {
        selectEggNode(Number(el.dataset.node));
      } else if (act === 'goto-egg') {
        switchTab('signals');
        const eggCard = $('#eggCard');
        if (eggCard) eggCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (act === 'reset-amt') {
        state.aAmt = null; state.aShares = null; state.sellPctB = null;
        renderCalcAll();
      } else if (act === 'reset-px') {
        state.overrides = {};
        renderCalcAll();
      } else if (act === 'manual') {
        state.manualOpen = !state.manualOpen;
        renderCalcManual();
      } else if (act === 'open-life') {
        state.planTab = 'life';
        switchTab('plan');
        renderPlan();
      } else if (act === 'plan') {
        state.planTab = el.dataset.plan;
        renderPlan();
        window.scrollTo(0, 0);
      } else if (act.indexOf('alert-') === 0) {
        onAlertAction(act, el);
      } else if (act === 'ios-open') {
        openIosSheet();
      } else if (act === 'ios-close') {
        $('#iosSheet').hidden = true;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const n = e.target && e.target.closest ? e.target.closest('.egg-node') : null;
      if (!n || !state.market) return;
      e.preventDefault();
      selectEggNode(Number(n.dataset.node));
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
      // 기준금리 상단이 3.50% 이하로 내려오면(비상 전환 발동) 주문 계산도 금리 시나리오를 기본으로 열어 둔다
      const rateHit = m.rates.fed_target.high <= RATE_FLOOR;
      if (rateHit && state.scenPick == null && !state.scenAuto) {
        state.scenAuto = true; state.mode = 'A'; state.scenA = 4;
      } else if (!rateHit && state.scenAuto) {
        state.scenAuto = false;
        if (state.scenPick == null) state.scenA = 1;
      }
      reapplyTicks();
      if (!state.plan) {
        try { state.plan = await fetch('./data/plan.json' + bust, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)); } catch (e2) { state.plan = null; }
      }
      renderAll();
    } catch (err) {
      $('#kpiGrid').innerHTML = `<div class="err-box" style="grid-column:1/-1">시세를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요. (${err.message})</div>`;
    }
  }

  function init() {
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
    // 시세 파일(REST)은 60초마다 다시 받고, 그 사이는 웹소켓 체결가로 채운다
    setInterval(() => {
      const ae = document.activeElement;
      if (document.hidden || (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA'))) return;
      load();
    }, 60000);
    setInterval(() => { if (state.ws.dirty) { state.ws.dirty = false; liveRender(); } }, 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) wsClose(); else { wsOpen(); load(); }
    });
    wsOpen();
    initAlerts();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* 저장본 없이도 동작한다 */ });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
