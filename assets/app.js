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

  /* ------------------------------------------------------------------ */
  /* 현지 시간대 (Local Timezone) — 시각 표시는 모두 접속 기기의 시간대를 따른다 */
  /* ------------------------------------------------------------------ */
  // 접속 기기의 시간대(Intl). 읽지 못하거나 잘못된 값이면 서울으로 둔다.
  function detectLocalTz() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) {
        new Intl.DateTimeFormat('en-GB', { timeZone: tz }).format(new Date());
        return tz;
      }
    } catch (e) { /* Intl 또는 시간대를 못 읽는 환경은 아래 기본값으로 */ }
    return 'Asia/Seoul';
  }
  const LOCAL_TZ = detectLocalTz();
  // 정규장 안내에 쓰는 시간대 이름 — 짧고 자연스럽게
  const TZ_LABEL = {
    'Asia/Seoul': '한국', 'Asia/Bangkok': '태국(현지)', 'Asia/Tokyo': '일본',
    'Asia/Ho_Chi_Minh': '베트남(현지)', 'Asia/Singapore': '싱가포르(현지)', 'Asia/Manila': '필리핀(현지)',
    'Asia/Kuala_Lumpur': '말레이시아(현지)', 'Asia/Taipei': '대만(현지)', 'Asia/Hong_Kong': '홍콩(현지)',
  };
  function tzLabel(tz) { return TZ_LABEL[tz] || '현지'; }

  // 타임스탬프 → UTC 밀리초. ISO 8601(오프셋 포함)과 'YYYY-MM-DD HH:mm KST' 표기를 모두 정확히 읽는다.
  // 오프셋 표기가 없는 시각 문자열은 자료의 기준 시간대(KST, UTC+9)로 해석한다.
  function parseTs(s) {
    if (s == null) return NaN;
    if (typeof s === 'number') return s;
    const str = String(s).trim();
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2}|KST)?$/);
    if (!m) return Date.parse(str);
    const y = +m[1], mo = +m[2], d = +m[3], hh = +m[4], mi = +m[5], ss = +(m[6] || 0);
    const zone = m[7];
    if (!zone || zone === 'KST') return Date.UTC(y, mo - 1, d, hh - 9, mi, ss);
    if (zone === 'Z') return Date.UTC(y, mo - 1, d, hh, mi, ss);
    const sign = zone.charAt(0) === '-' ? -1 : 1;
    const z = zone.slice(1).replace(':', '');
    const offMin = sign * (+z.slice(0, 2) * 60 + +z.slice(2, 4));
    return Date.UTC(y, mo - 1, d, hh, mi, ss) - offMin * 60000;
  }
  function asOfMs(s) {
    const t = parseTs(s);
    return isFinite(t) ? t : 0;
  }
  // 현지 시간대 표시용 포맷터 (24시간제 00~23시)
  const LOCAL_PART_FMT = (() => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: LOCAL_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      });
    } catch (e) { return null; }
  })();
  function localPartsOf(ms) {
    if (!LOCAL_PART_FMT || !isFinite(ms)) return null;
    try {
      const p = {};
      LOCAL_PART_FMT.formatToParts(new Date(ms)).forEach((x) => { if (x.type !== 'literal') p[x.type] = x.value; });
      return { y: p.year, mo: p.month, d: p.day, hh: p.hour, mm: p.minute };
    } catch (e) { return null; }
  }
  // 현지 시각 HH:mm (시세 시각 등)
  function fmtLocalHM(s) {
    const p = localPartsOf(parseTs(s));
    return p ? `${p.hh}:${p.mm}` : '--:--';
  }
  // 현지 시각 YYYY-MM-DD HH:mm (보유 현황 기준 시각 등)
  function fmtLocalYMDHM(s) {
    const p = localPartsOf(parseTs(s));
    return p ? `${p.y}-${p.mo}-${p.d} ${p.hh}:${p.mm}` : String(s == null ? '' : s);
  }
  // 현지 날짜 M/D — 날짜만 있는 달력일(공시일·분배금 지급일)은 시간대 변환 없이 그대로 표시
  function fmtLocalMD(s) {
    if (s == null || s === '') return '';
    const str = String(s);
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return `${Number(m[2])}/${Number(m[3])}`;
    const p = localPartsOf(parseTs(str));
    return p ? `${Number(p.mo)}/${Number(p.d)}` : str;
  }
  // 특정 시간대의 벽시계 시각 → UTC 밀리초 (그 시각의 실제 오프셋을 Intl로 읽어 맞춘다)
  function tzWallToMs(tz, y, mo, d, hh, mi) {
    const readOff = (ms) => {
      const p = {};
      new Intl.DateTimeFormat('en-GB', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
      }).formatToParts(new Date(ms)).forEach((x) => { if (x.type !== 'literal') p[x.type] = x.value; });
      return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms;
    };
    const guess = Date.UTC(y, mo - 1, d, hh, mi);
    const off1 = readOff(guess);
    let ms = guess - off1;
    const off2 = readOff(ms);
    if (off2 !== off1) ms = guess - off2;
    return ms;
  }
  // 미국 정규장(미 동부 09:30~16:00)을 현지 시간대 HH:mm~HH:mm으로 계산한다.
  // 겨울 표준시(1월 15일)와 여름 서머타임(7월 15일) 두 기준일의 실제 오프셋을 쓴다.
  let usHoursMemo = null;
  function fmtUsRegularHours() {
    if (usHoursMemo) return usHoursMemo;
    const Y = new Date().getFullYear();
    const range = (startMs) => {
      const a = localPartsOf(startMs), b = localPartsOf(startMs + 6.5 * 3600 * 1000);
      return (a && b) ? `${a.hh}:${a.mm}~${b.hh}:${b.mm}` : '--:--~--:--';
    };
    const std = range(tzWallToMs('America/New_York', Y, 1, 15, 9, 30));
    const dst = range(tzWallToMs('America/New_York', Y, 7, 15, 9, 30));
    const label = tzLabel(LOCAL_TZ) + ' 시각';
    usHoursMemo = { label, std, dst, same: std === dst };
    return usHoursMemo;
  }
  function usRegularRuleHtml() {
    const u = fmtUsRegularHours();
    return `미국 정규장 <b>지정가</b>만 — ${u.label} <b>${u.std}</b>${u.same ? '' : ` (서머타임 ${u.dst})`} · 프리·애프터 금지`;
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
    USDKRW: { field: 'fx', name: '원/달러', sub: 'USD/KRW 환율', unit: '원' },
    USDTHB: { field: 'fx_thb', name: '달러/바트', sub: 'USD/THB 환율', unit: '฿' },
  };
  const INDEX_SUB = {
    NDX: '지수 · 52주 고점 대비 낙폭',
    SPX: '지수 · 52주 고점 대비 낙폭',
  };
  const SYMBOL_ORDER = ['NDX', 'USDKRW', 'USDTHB', 'QQQI', 'SGOV', 'JEPQ', 'GPIQ', 'SPYI', 'SCHD', 'VOO'];
  const SYM_LABEL = { USDKRW: 'USD/KRW', USDTHB: 'USD/THB' };
  const SHORT_NAME = {
    QQQI: 'NEOS Nasdaq-100 Income', SGOV: 'iShares 0-3M Treasury',
    JEPQ: 'JPMorgan Nasdaq Premium', GPIQ: 'GS Nasdaq-100 Premium',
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
    ['한국 5월 신고', '5/1~5/31 · 홈택스 · 위택스'],
    ['태국 P.N.D. 90', '연 180일+ 거주 · 다음 해 1~3월 신고'],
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
      timezone: LOCAL_TZ, // 차트 X축·툴팁도 접속 기기 현지 시간대로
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
    const ageMin = (Date.now() - asOfMs(M.updated_at)) / 60000;
    const stale = !!M.stale || ageMin > 150;
    $('#topStatus').innerHTML =
      `<span class="live-pill" title="마지막 시세 시각"><i class="dot ${stale ? 'stale' : ''}"></i>${fmtLocalHM(M.updated_at)}</span>` +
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
    const t = triggerInfo();
    const badge = $('#trigBadge');
    if (badge) {
      const tb = triggerBadge();
      badge.className = 'trig-badge ' + tb.cls;
      badge.innerHTML = `<span class="td"></span>${tb.text}`;
    }
    const pfNow = $('#pfNowText');
    if (pfNow) pfNow.textContent = t.rateSw ? '반달걀 금리 비상 전환' : '반달걀 ' + EGG_NODES[t.stage].short;
    const pfBtn = $('#pfNow');
    if (pfBtn) pfBtn.classList.toggle('rate-on', t.rateSw);

    // rates — 연준 기준금리 단일 히어로 게이지 (Apple HIG capacity gauge + M3 stop indicator)
    const R = M.rates;
    const cur = {};
    const ft = R.fed_target;
    const LO = 2.5, HI = 5.5;
    const pos = clamp((ft.high - LO) / (HI - LO) * 100, 0, 100);
    const tpos = clamp((RATE_FLOOR - LO) / (HI - LO) * 100, 0, 100);
    const hit = !!t.rateSw;
    const gap = Math.max(0, ft.high - RATE_FLOOR).toFixed(2);
    const effr = R.fed_effr && R.fed_effr.value != null ? Number(R.fed_effr.value).toFixed(2) : '—';
    const labPos = clamp(pos, 12, 88);
    let fillBg = 'linear-gradient(90deg, rgba(0,192,135,.55) 0%, #00C087 100%)';
    if (!hit && pos > tpos) fillBg = `linear-gradient(90deg, rgba(0,192,135,.55) 0%, rgba(0,192,135,.85) ${(tpos / pos * 100).toFixed(1)}%, #F0A020 100%)`;
    cur['rate-fed'] = ft.high;
    if (R.fed_effr && R.fed_effr.value != null) cur['rate-effr'] = R.fed_effr.value;
    $('#ratesGrid').innerHTML = `<div class="fed ${hit ? 'hit' : 'wait'}">
      <div class="fed-head">
        <span class="fed-lab">연준 기준금리</span>
        <span class="fed-head-r">
          <span class="fed-badge ${hit ? 'hit' : 'wait'}"><i></i>${hit ? '목표 도달' : '대기'}</span>
          <span class="fed-date">${fmtLocalMD(ft.date)}</span>
        </span>
      </div>
      <div class="fed-row">
        <div class="fed-val" data-f="rate-fed">${ft.low.toFixed(2)}<span class="tilde">~</span>${ft.high.toFixed(2)}<span class="pct">%</span></div>
        <div class="fed-side">
          <span class="fed-sub">실효 <b data-f="rate-effr">${effr}</b>%</span>
          <span class="fed-gap ${hit ? 'hit' : ''}">${hit ? '3.50% 이하 도달 <b>충족</b>' : '3.50%까지 <b>' + gap + '%p</b>'}</span>
        </div>
      </div>
      <div class="fed-gauge" role="progressbar" aria-valuemin="${LO.toFixed(2)}" aria-valuemax="${HI.toFixed(2)}" aria-valuenow="${ft.high.toFixed(2)}" aria-valuetext="연준 기준금리 상단 ${ft.high.toFixed(2)}%, ${hit ? '3.50% 이하 도달' : '3.50%까지 ' + gap + '%p'}">
        <div class="fed-track">
          <div class="fed-zone" style="width:${tpos.toFixed(2)}%"></div>
          <div class="fed-fill" style="width:${pos.toFixed(2)}%;background:${fillBg}"></div>
          <div class="fed-tgt" style="left:${tpos.toFixed(2)}%"></div>
          <div class="fed-dot ${hit ? 'hit' : ''}" style="left:${pos.toFixed(2)}%"></div>
          <div class="fed-bubble" style="left:${labPos.toFixed(2)}%">${ft.high.toFixed(2)}%</div>
        </div>
        <div class="fed-scale">
          <span class="fed-s-lo">${LO.toFixed(2)}%</span>
          <span class="fed-s-tgt" style="left:${tpos.toFixed(2)}%">${RATE_FLOOR.toFixed(2)}%</span>
          <span class="fed-s-hi">${HI.toFixed(2)}%</span>
        </div>
      </div>
    </div>`;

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
      const hq = state.holdings.portfolios.q9.positions.find((x) => x.ticker === sym);
      const hv = state.holdings.portfolios.v8.positions.find((x) => x.ticker === sym);
      const holdShares = hq ? hq.shares : hv ? hv.shares : 0;
      qh = `<div class="quote-head">
        <div class="quote-l"><div class="quote-name">${e.long_name || e.name}</div><div class="quote-sub">${e.exchange === 'NasdaqGM' ? 'NASDAQ' : e.exchange} 상장 ETF</div></div>
        <div class="quote-r"><div class="quote-px" data-f="quote-px">$${nf(e.price, 2)}</div><div class="quote-chg ${cls(e.chg_pct)}" data-f="quote-chg">${signNum(chgAbs, 2)} (${sgnPct(e.chg_pct)})</div><div class="badge-row"><span class="ddtag ${ddv < 0 ? 'down' : 'up'}" data-f="quote-dd">고점 ${pctStr(ddv, 1)}</span>${holdShares ? `<span class="ddtag">보유 ${nf(holdShares)}주</span>` : ''}</div></div>
      </div>`;
      const rng = e.pos_52w_pct != null ? e.pos_52w_pct : rangePos(e.price, e.low52, e.high52);
      specs = `
        <div class="spec"><div class="sl">1일 등락</div><div class="sv ${cls(e.chg_pct)}">${sgnPct(e.chg_pct)}</div><div class="ss">전일 $${nf(e.prev_close, 2)}</div></div>
        <div class="spec"><div class="sl">52주 고점 대비</div><div class="sv ${ddv < 0 ? 'down' : 'up'}">${pctStr(ddv)}</div><div class="ss">고점 $${nf(e.high52, 2)}</div></div>
        <div class="spec"><div class="sl">배당률</div><div class="sv">${(e.yield_last_pct != null ? e.yield_last_pct : y).toFixed(2)}%</div><div class="ss">${e.div_last ? `최근 분배 $${e.div_last.toFixed(3)} (${fmtLocalMD(e.div_last_date)}) · 1년 평균 ${y.toFixed(2)}%` : `최근 1년 주당 $${(e.div_ttm || 0).toFixed(3)}`}</div></div>
        <div class="spec"><div class="sl">52주 범위</div><div class="sv">${rng.toFixed(0)}%</div><div class="rng"><div class="fill" style="width:${rng.toFixed(1)}%"></div><div class="pin" style="left:${rng.toFixed(1)}%"></div></div><div class="rng-lab"><span>${nf(e.low52, 2)}</span><span>${nf(e.high52, 2)}</span></div></div>`;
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
    h += `<div class="calc-now"><span class="cn"><span>나스닥100</span><b class="${ndx.dd_pct < 0 ? 'down' : 'up'}">${pctStr(ndx.dd_pct)}</b><span>고점 대비</span></span><span class="cn"><span>기준금리</span><b>${ft.low.toFixed(2)}~${ft.high.toFixed(2)}%</b></span><span class="cn"><span>환율</span><b>${nf(pr.FX, 2)}</b></span></div>`;
    if (state.mode === 'A') {
      const sc = SCEN_A[state.scenA];
      h += `<div class="calc-picked"><b>${sc.title}</b><span>${sc.short}</span></div>`;
    } else {
      h += '<div class="scen-grid">';
      [1, 2].forEach((id) => {
        const sc = SCEN_B[id];
        h += `<button class="scen ${state.scenB === id ? 'on' : ''}" data-action="scen" data-scen="${id}"><div class="t">${sc.title}</div><div class="s">${sc.short}</div></button>`;
      });
      h += '</div>';
    }
    $('#calcTop').innerHTML = h;
  }

  function renderCalcBody() {
    const c = computeTicket();
    const st = execStatus();
    let h = `<div class="calc-status"><span class="exec-badge ${st.ready ? 'ready' : 'wait'}">${st.ready ? '조건 충족' : '대기'}</span><span class="st-text">${st.detail}</span></div>`;

    if (state.mode === 'A') {
      const sr = c.sell[0];
      const s = c.scen;
      const ofTotal = sr.krw / pfStats('q9').total * 100;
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
        <div class="field"><label>매도 금액 (원)</label><input data-input="amt" inputmode="numeric" value="${nf(Math.round(sr.krw))}"></div>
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
    let h = `<div class="calc-tools"><button class="link-btn ${state.manualOpen ? '' : 'mut'}" data-action="manual">${state.manualOpen ? '▾' : '▸'} 호가 직접 입력 (증권사 시세로 바꾸기)</button><span class="sp"></span>${nOv ? `<span class="dim" style="font-size:10.5px;font-weight:700">${nOv}개 바꿈</span>` : ''}<button class="link-btn mut" data-action="reset-px" ${nOv ? '' : 'style="visibility:hidden"'}>초기화</button></div>`;
    h += `<div class="manual ${state.manualOpen ? 'open' : ''}">`;
    h += `<div class="manual-note">주문 직전 증권사 호가를 넣으면 그 가격으로 주수를 다시 계산합니다. 비워두면 최근 시세(${fmtLocalHM(M.updated_at)} 기준)로 계산합니다.</div>`;
    h += '<div class="manual-grid">';
    keys.forEach((k) => {
      const ov = state.overrides[k];
      const label = k === 'FX' ? '원/달러' : `${k} ($)`;
      h += `<div class="field"><label>${label}</label><input data-input="px" data-key="${k}" inputmode="decimal" placeholder="${nf(live[k], 2)}" value="${ov != null ? ov : ''}"></div>`;
    });
    h += '</div></div>';
    $('#calcManual').innerHTML = h;
  }

  function renderStages() {
    const M = state.market;
    const dd = M.indices.NDX.dd_pct;
    const etfs = M.etfs;
    const defs = [
      { lvl: -10, title: '−10%', sell: ['SGOV 1.0억', '18.2%'], buys: [['SCHD', '5,000만', '9.1%'], ['VOO', '5,000만', '9.1%']], tag: '' },
      { lvl: -20, title: '−20%', sell: ['SGOV 1.0억', '18.2%'], buys: [['GPIQ', '5,000만', '9.1%'], ['SPYI', '5,000만', '9.1%']], tag: '' },
      { lvl: -30, title: '−30%', sell: ['SGOV 0.75억', '13.6%'], buys: [['JEPQ', '2,500만', '4.5%'], ['SPYI', '2,500만', '4.5%'], ['SCHD', '2,500만', '4.5%']], tag: '버퍼 0.25억 유지' },
    ];
    let h = defs.map((d, i) => {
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
        <div class="st-flow"><span class="st-leg"><span class="sellp">${d.sell[0]}</span><span class="token">${d.sell[1]}</span></span><span class="arrow">→</span>${d.buys.map((b) => `<span class="st-leg"><span class="buyp">${b[0]} ${b[1]}</span><span class="token">${b[2]}</span></span>`).join('')}${d.tag ? `<span class="token st-tag">${d.tag}</span>` : ''}</div>
        <div class="st-now"><span>살 종목의 고점 대비 ·</span> ${nowStr}</div>
      </button>`;
    }).join('');

    // 금리 3.5% 이하 전환 — 기준금리 상단 ≤3.50%면 낙폭 무관 SGOV 2.75억 → 기본형 5종
    const ft = M.rates.fed_target;
    const ready = ft.high <= RATE_FLOOR;
    const picked4 = state.mode === 'A' && state.scenA === 4;
    const w8 = [['JEPQ', 0.20], ['GPIQ', 0.20], ['SPYI', 0.30], ['SCHD', 0.20], ['VOO', 0.10]];
    h += `<button type="button" class="stage rate-stage ${ready ? 'hit' : ''} ${picked4 ? 'picked' : ''}" data-action="stage-pick" data-scen="4" aria-pressed="${picked4 ? 'true' : 'false'}">
      <div class="st-top"><span class="st-lvl">금리 3.5% 이하</span><span class="st-hit ${ready ? 'on' : ''}">${ready ? '발동' : '대기'}</span><span class="st-go">주문 →</span><span class="st-wait">Fed ${ft.low.toFixed(2)}~${ft.high.toFixed(2)}%${ready ? '' : ' · ' + (ft.high - RATE_FLOOR).toFixed(2) + '%p 남음'}</span></div>
      <div class="st-flow"><span class="sellp">SGOV 2.75억</span><span class="arrow">→</span><span class="st-leg"><span class="buyp">기본형 5종</span><span class="token">버퍼 0.25억</span></span></div>
      <div class="wbar">${w8.map(([tk, x]) => `<div style="width:${(x * 100).toFixed(0)}%;background:${COLORS[tk]}">${tk}</div>`).join('')}</div>
      <div class="wleg">${w8.map(([tk, x]) => `<span><i style="background:${COLORS[tk]}"></i>${tk}<b>${Math.round(x * 100)}%</b></span>`).join('')}</div>
    </button>`;
    $('#stages').innerHTML = h;
    $('#ladderMeta').textContent = `52주 고점 기준 · 나스닥100 ${pctStr(dd)}`;
  }

  function renderRules() {
    const H = state.holdings;
    const qqqiShares = H.portfolios.q9.positions.find((x) => x.ticker === 'QQQI').shares;
    const common = [
      '<b>일드맥스(YieldMax: MSTY · NVDY · CONY · TSLY · YMAX) 절대 금지</b> · 패닉셀 금지',
      '잉여 배당 → <b>3·6·9·12월</b> 분기 1회 <b>SCHD 65 · VOO 35</b> (분기 중 나스닥100 −10%면 당겨 매수)',
      '12월 예외 — 부족분만 <b>SCHD·VOO 차익 → SPYI·GPIQ</b> 반반 (연 250만 양도세 공제 내 · 50만 미만 패스)',
      '원금 매도 0원',
    ];
    const items = state.mode === 'A' ? [
      usRegularRuleHtml(),
      'SGOV 매도 체결 → <b>예수금(USD)</b> 확인 → 목표 ETF 순차 지정가 매수',
      `<b>QQQI ${nf(qqqiShares)}주 매도 0주</b> · 물타기 금지 · SGOV <b>3.0억</b>으로만 기본형 매수 · 마지막 <b>0.25억</b>은 버퍼`,
    ] : [
      usRegularRuleHtml(),
      '기본형 5종 지정가 매도 → <b>예수금(USD)</b> 확인 → SGOV(또는 QQQI+SGOV) 순차 지정가 매수',
      '해외주식 <b>양도세</b> — 연 250만 원 공제 후 차익 22% · 매도 전 연간 실현손익 확인 · 기존 버퍼 <b>0.25억</b>은 SGOV에 합산',
    ];
    const all = items.concat(common);
    $('#rulesCard').innerHTML = all.map((t, i) => `<div class="pb-item"><span class="n">${i + 1}</span><div>${t}</div></div>`).join('');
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
    { tone: 'green', short: '1단계', d: '−10% · SGOV 1.0억 → SCHD · VOO 각\u00A05,000만' },
    { tone: 'green', short: '2단계', d: '−20% · SGOV 1.0억 → GPIQ · SPYI 각\u00A05,000만' },
    { tone: 'green', short: '3단계', d: '−30% · SGOV 0.75억 → JEPQ · SPYI · SCHD 각\u00A02,500만' },
    { tone: 'blue', short: '회복', d: '잉여 배당 분기 SCHD 65 · VOO 35 · −10%면 당겨 매수' },
    { tone: 'red', short: '고점', d: 'SGOV 복귀 금지 · 해마다 리밸런싱 금지' },
    { tone: 'amber', short: '12월 예외', long: true, d: '1년 1회(12월) 부족할 때만 · SCHD·VOO 차익 → SPYI·GPIQ 반반 (50만 미만 패스)' },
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
      <text id="eggNowDd" x="180" y="172" text-anchor="middle" font-size="14" font-weight="800" fill="#F2F4F8">나스닥100 —</text>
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

  // SVG 글자 한 줄 — 글꼴이 커져 상자 폭을 넘으면 글자 폭을 눌러 상자 안에 맞춘다
  function fitSvgText(el, maxLen) {
    if (!el) return;
    el.removeAttribute('textLength'); el.removeAttribute('lengthAdjust');
    try {
      const w = el.getComputedTextLength();
      if (w > maxLen) { el.setAttribute('textLength', String(maxLen)); el.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
    } catch (e) { /* SVG 측정이 안 되는 환경은 그대로 둔다 */ }
  }

  // 금리 비상 노드(SVG) — 글꼴이 커져도 두 텍스트가 겹치지 않게 폭을 맞춘다 (x=108 시작 · x=252 오른쪽 끝)
  function fitRateNodeText(rn, rg) {
    if (!rn || !rg) return;
    [rn, rg].forEach((el) => { el.removeAttribute('textLength'); el.removeAttribute('lengthAdjust'); });
    try {
      const AVAIL = 252 - 108, GAP = 6;
      const nw = rn.getComputedTextLength(), gw = rg.getComputedTextLength();
      if (!(nw > 0) || !(gw > 0) || nw + gw + GAP <= AVAIL) return;
      const gMax = Math.max(36, AVAIL - nw - GAP);
      if (gw > gMax) { rg.setAttribute('textLength', gMax.toFixed(1)); rg.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
      if (nw + Math.min(gw, gMax) + GAP > AVAIL) {
        const nMax = Math.max(30, AVAIL - Math.min(gw, gMax) - GAP);
        rn.setAttribute('textLength', nMax.toFixed(1)); rn.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    } catch (e) { /* SVG 측정이 안 되는 환경은 그대로 둔다 */ }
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
      ddEl.textContent = t.rateSw ? `Fed ${t.fedHigh.toFixed(2)}% ≤ 3.5%` : '나스닥100 ' + pctStr(t.dd);
      ddEl.setAttribute('font-size', t.rateSw ? '13' : '14');
      fitSvgText(ddEl, 118);
    }
    if (stEl) {
      stEl.textContent = t.rateSw ? '금리 비상 전환' : badge.text;
      stEl.setAttribute('fill', t.rateSw ? '#38BDF8' : badge.cls === 'amber' ? '#F0A020' : badge.cls === 'red' ? '#F6465D' : badge.cls === 'blue' ? '#7CA5FF' : '#787B86');
    }
    if (subEl) {
      subEl.textContent = t.rateSw ? '나스닥100 ' + pctStr(t.dd) : `Fed ${t.fedHigh.toFixed(2)}% · −${gapPp}%p`;
      subEl.setAttribute('fill', t.rateSw ? '#9AA3B2' : '#E8BE6A');
      fitSvgText(subEl, 118);
    }
    // 금리 비상 노드(배지) + 진행 게이지
    const fill = $('#eggRateFill');
    if (fill) fill.setAttribute('width', (144 * rateProgress(t.fedHigh)).toFixed(1));
    const rn = $('#eggRateName'), rg = $('#eggRateGap');
    if (rn) rn.textContent = `금리 ${t.fedHigh.toFixed(2)}%`;
    if (rg) rg.textContent = t.rateSw ? '≤3.5% 충족 · 발동' : `≤3.5%까지 ${gapPp}%p`;
    fitRateNodeText(rn, rg);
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
    if (em) em.textContent = t.rateSw ? `Fed ${t.fedHigh.toFixed(2)}% · 금리 비상 전환` : `나스닥100 ${pctStr(t.dd)} · ${EGG_NODES[t.stage].short}`;
  }
  /* 반달걀 노드 선택 — 금리 노드(7)는 주문 계산의 `금리 3.5% 이하` 시나리오(SCEN_A[4])와 연결 */
  function selectEggNode(node) {
    state.eggSel = node;
    // 달걀 노드 1·2·3 = 하락 3단계, 7 = 금리 3.5% 이하 전환 → 주문 계산 시나리오 연동
    const scen = node === 7 ? 4 : (node >= 1 && node <= 3 ? node : null);
    if (scen && (node === 7 || state.mode === 'A')) {
      state.mode = 'A'; state.scenA = scen;
      state.scenPick = scen; state.scenAuto = false;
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
    renderRules();
    renderStages();
    $('#calcMeta').textContent = `${fmtLocalHM(state.market.updated_at)} 시세`;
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
    const stress = (s) => `${s.loss_krw >= 1e8 ? '−' + (s.loss_krw / 1e8).toFixed(2) + '억' : '−' + Math.round(s.loss_krw / 1e4).toLocaleString('en-US') + '만'} (${s.pct.toFixed(1)}%)`;
    const head = (name, S, key, brief) => `<div class="hold-head"><b>${name}</b><span>₩${nf(Math.round(S.total))}</span></div>
      <div class="hold-sub">${brief ? '' : `<span class="hs-row">월 세후배당 ${fm(S.netM)} · 월 잔여 ${sm(S.leftM)}</span>`}<span class="hs-row">−30% 하락 <b class="down">${stress(st[key])}</b> · 현금 ${(st[key].ammo_krw / 1e8).toFixed(2)}억</span></div>`;

    $('#assetKpi').innerHTML =
      `<div class="ak"><span class="ak-l">총 평가액</span><b class="ak-v">${eok(A.total)}</b></div>` +
      `<div class="ak"><span class="ak-l">월 세후 배당</span><b class="ak-v">${fm(A.netM)}</b></div>` +
      `<div class="ak"><span class="ak-l">월 잔여</span><b class="ak-v ${A.leftM >= 0 ? 'up' : 'down'}">${sm(A.leftM)}</b></div>`;

    // 지금 보유 (q9) — 도넛 + 비중
    const S = A;
    const segs = S.rows.map((r) => ({ ticker: r.ticker, val: r.valKrw, color: COLORS[r.ticker] || '#888', shares: r.shares }));
    if (S.p.buffer_krw > 0) segs.push({ ticker: 'CASH', val: S.p.buffer_krw, color: COLORS.CASH, shares: 0 });
    const total = S.total;
    const C = 2 * Math.PI * 46;
    let acc = 0, circles = '';
    segs.forEach((s2) => {
      const len = C * s2.val / total;
      const dash = Math.max(len - 2, 0.5);
      circles += `<circle cx="62" cy="62" r="46" fill="none" stroke="${s2.color}" stroke-width="14" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 62 62)"/>`;
      acc += len;
    });
    let h1 = head('지금 보유 · QQQI + SGOV', A, 'q9', true);
    h1 += `<div class="hold-grid"><div class="donut-wrap"><svg viewBox="0 0 124 124" role="img" aria-label="보유 비중 도넛"><circle cx="62" cy="62" r="46" fill="none" stroke="#1C2127" stroke-width="14"/>${circles}</svg><div class="donut-center"><b>${eok(total)}</b><span>평가액</span></div></div><div class="hold-list">`;
    segs.forEach((s2) => {
      const w = s2.val / total * 100;
      h1 += `<div class="hold-row"><i style="background:${s2.color}"></i><span class="ht">${s2.ticker === 'CASH' ? '현금' : s2.ticker}</span><span class="hs">${s2.ticker === 'CASH' ? '버퍼' : nf(s2.shares) + '주'}\u00A0· ${w.toFixed(1)}%</span><span class="hv">${eok(s2.val)}</span></div>`;
    });
    h1 += '</div></div>';
    $('#holdCard').innerHTML = h1;

    // 전환 후 5종 (v8)
    let h2 = head('전환 후 5종', B, 'v8') + '<div class="v8-list">';
    B.rows.forEach((r) => {
      const w = r.valKrw / B.total * 100;
      h2 += `<div class="hold-row"><i style="background:${COLORS[r.ticker]}"></i><span class="ht">${r.ticker}</span><span class="hs">${nf(r.shares)}주\u00A0· ${w.toFixed(1)}%</span><span class="hv">${eok(r.valKrw)}</span></div>`;
    });
    if (B.p.buffer_krw > 0) {
      h2 += `<div class="hold-row"><i style="background:${COLORS.CASH}"></i><span class="ht">현금</span><span class="hs">버퍼\u00A0· ${(B.p.buffer_krw / B.total * 100).toFixed(1)}%</span><span class="hv">${eok(B.p.buffer_krw)}</span></div>`;
    }
    h2 += '</div>';
    $('#v8Card').innerHTML = h2;

    $('#holdMeta').textContent = `${fmtLocalYMDHM(H.as_of)} 기준`;
    $('#checkCard').innerHTML = CHECKS.map(([t, s2], i) => `<div class="chk"><span class="n">${i + 1}</span><div><div class="ct">${t}</div><div class="cs">${s2}</div></div></div>`).join('');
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
    const base = asOfMs(state.market.updated_at);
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
      $('#calcMeta').textContent = `${fmtLocalHM(state.market.updated_at)} 시세`;
      if (!typing) renderCalcTop();
    } else if (state.tab === 'portfolio') { renderPortfolio(); renderPlan(); }
  }

  /* ------------------------------------------------------------------ */
  /* 은퇴 탭 (data/plan.json)                                             */
  /* ------------------------------------------------------------------ */
  function barChart(vals, fixedLine, minMonth, maxMonth) {
    const W = 350, H = 168, base = 136, top = 22;
    const maxV = Math.max.apply(null, vals.concat([fixedLine])) * 1.08;
    const y = (v) => base - (v / maxV) * (base - top);
    let g = `<line x1="8" y1="${base}" x2="${W - 6}" y2="${base}" stroke="#2A2E39"/>`;
    const fy = y(fixedLine);
    g += `<line x1="8" y1="${fy.toFixed(1)}" x2="${W - 6}" y2="${fy.toFixed(1)}" stroke="#787B86" stroke-dasharray="3 4"/>`;
    vals.forEach((v, i) => {
      const x = 14 + i * 28, m = i + 1;
      const below = v < fixedLine;
      const isMin = m === minMonth, isMax = m === maxMonth;
      const col = below ? '#F6465D' : isMax ? '#F0A020' : 'rgba(46,155,255,.55)';
      const by = y(v);
      g += `<rect x="${x}" y="${by.toFixed(1)}" width="16" height="${(base - by).toFixed(1)}" rx="3" fill="${col}"/>`;
      g += `<text x="${x + 8}" y="${base + 16}" text-anchor="middle" font-size="11" font-weight="700" fill="${below ? '#F6465D' : isMax ? col : '#787B86'}">${m}</text>`;
      if (isMin || isMax) g += `<text x="${x + 8}" y="${(by - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="${col}">${Math.round(v)}</text>`;
    });
    return `<svg class="pl-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="월별 세후 배당">${g}</svg>`;
  }

  function renderPlan() {
    const P = state.plan;
    const box = $('#planBody');
    if (!P) { box.innerHTML = '<div class="err-box">은퇴 자료를 불러오지 못했습니다. 새로고침해 주세요.</div>'; return; }
    const H = state.holdings, S = pfStats('q9');
    const sec = (t, meta) => `<div class="sec"><b>${t}</b>${meta ? `<span class="meta">${meta}</span>` : ''}</div>`;
    const lines = (rows) => rows.map(([l, v]) => `<div class="rule-line"><span>${l}</span><b>${v}</b></div>`).join('');
    const won = (v) => '₩' + nf(Math.round(v));
    const manS = (v) => (v >= 0 ? '+' : '−') + man(Math.abs(v));
    const m1 = (v) => Number(v).toFixed(1) + '만';
    let a = '', b = '';

    // ① 월 현금흐름 — holdings.json 실측 + 지금 시세 (위에서 아래로 빼면 그대로 연 잔여)
    const grossShown = Math.round(S.grossY);
    const whtShown = Math.round(S.grossY - S.netY);
    const netShown = grossShown - whtShown;
    const localShown = Math.round(S.grossY * H.tax.local_of_gross);
    const thaiShown = Math.round(S.thaiM * 12);
    const fixedShown = Math.round(S.fixedM * 12);
    const cf = [
      ['세전 배당 (연)', won(grossShown)],
      ['미국 원천 15%', '−₩' + nf(whtShown)],
      ['실수령 (연)', won(netShown)],
      ['지방소득세 (연)', '−₩' + nf(localShown)],
      ['태국세 (연)', '−₩' + nf(thaiShown)],
      ['월 고정비 ×12', '−₩' + nf(fixedShown)],
    ];
    a += sec('월 현금흐름') + `<div class="card">${lines(cf)}</div>`;

    const md = P.monthly_dividend;
    const avg0 = md.values.reduce((x, y) => x + y, 0) / md.values.length;
    const unit = S.netM / 1e4;
    const vals = md.values.map((v) => v / avg0 * unit);
    const fixedLine = S.fixedM / 1e4;
    const shortMonths = [];
    vals.forEach((v, i) => { if (v < fixedLine) shortMonths.push(i + 1); });
    const shortN = shortMonths.length;
    a += sec('월별 세후 배당');
    a += `<div class="card">${barChart(vals, fixedLine, md.min_month, md.max_month)}
      <div class="pl-legend"><span><i style="background:#F6465D"></i>부족 ${shortN}개월 ${shortMonths.join('·')}월</span><span><i style="background:#F0A020"></i>최고 ${md.max_month}월 <b>${m1(vals[md.max_month - 1])}</b></span><span>평균 <b>${m1(unit)}</b></span></div>
      <div class="pl-note">점선 = 월 고정비 ${m1(fixedLine)} · 최저 ${md.min_month}월 ${m1(vals[md.min_month - 1])}</div></div>`;

    a += sec('생활비 내역', P.living.total);
    a += `<div class="card">${P.living.items.map(([nm, won, pct]) => `<div class="pl-bar"><span class="pl-bn">${nm}</span><span class="pl-bt"><span style="width:${(pct / 20 * 100).toFixed(1)}%"></span></span><span class="pl-bv">${won}만<i>${pct}%</i></span></div>`).join('')}</div>`;

    // ② 보험 (2줄)
    a += sec('보험');
    a += `<div class="card"><div class="pl-ins"><b>국내 보험</b> · ${P.insurance.domestic}</div><div class="divider"></div><div class="pl-ins"><b>해외 보험 · 마이뱅크</b> · ${P.insurance.travel}</div></div>`;

    // ③ 세금 · 건보 (요약 기준)
    const T = P.tax;
    b += sec('세금 · 건보');
    b += `<div class="card">${lines(T.rows)}</div>`;

    // ④ 달러 직결 생활비 (한 줄)
    b += sec('달러 직결 생활비');
    b += `<div class="card"><div class="pl-ins">${P.dollar.flow}</div></div>`;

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
    $('#foot').innerHTML = (APP || IS_STANDALONE) ? '' : '<a class="foot-link" href="./dist/%EC%98%A8%EC%83%88%EB%AF%B8%EB%A1%9C.apk" download="온새미로.apk">안드로이드 앱 받기</a><button type="button" class="foot-link" data-action="ios-open">아이폰 앱 받기</button>';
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
      if (el) el.value = nf(Math.round(c.sell[0].krw));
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
        renderRules();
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
        state.eggSel = id === 4 ? 7 : id;
        renderCalcAll();
        renderRules();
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
        const caret0 = t.selectionStart == null ? t.value.length : t.selectionStart;
        const before = (t.value.slice(0, caret0).match(/[0-9]/g) || []).length;
        const digits = t.value.replace(/[^0-9]/g, '');
        const v = digits ? parseFloat(digits) : NaN;
        if (isFinite(v) && v > 0) { state.aAmt = v; state.aShares = null; } else { state.aAmt = null; }
        const shown = digits ? nf(v) : '';
        if (t.value !== shown) {
          t.value = shown;
          let pos = 0, seen = 0;
          if (before > 0) {
            for (let i = 0; i < shown.length; i++) {
              if (shown[i] >= '0' && shown[i] <= '9') seen++;
              pos = i + 1;
              if (seen >= before) break;
            }
          }
          try { t.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
        }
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
      const wl = $('#watchlist');
      if (wl) wl.innerHTML = `<div class="err-box">시세를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.</div>`;
    }
  }

  // 강제 새로고침 뒤 주소에 남은 ?_= 타임스탬프를 지운다
  function cleanRefreshParam() {
    try {
      const u = new URL(location.href);
      if (!u.searchParams.has('_')) return;
      u.searchParams.delete('_');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* 주소 정리 실패는 무시 */ }
  }

  /* 우측 상단 새로고침(⟳) — 캐시와 서비스워커를 지우고 캐시를 우회해 새로 연다 */
  let refreshing = false;
  async function hardRefresh() {
    if (refreshing) return;
    refreshing = true;
    const rb = $('#refreshBtn');
    const note = $('#refreshNote');
    if (rb) { rb.classList.add('spin'); rb.setAttribute('aria-busy', 'true'); }
    if (note) { note.textContent = '캐시 삭제 중…'; note.hidden = false; }
    try {
      await Promise.race([
        (async () => {
          try {
            if (window.caches && caches.keys) {
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            }
          } catch (e) { /* 캐시 API를 못 쓰는 환경은 넘어간다 */ }
          try {
            if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
            }
          } catch (e) { /* 서비스워커 없이도 동작한다 */ }
        })(),
        new Promise((res) => setTimeout(res, 1500)),
      ]);
    } catch (e) { /* 정리에 실패해도 아래에서 새로 연다 */ }
    if (note) note.textContent = '새로 여는 중…';
    try {
      const u = new URL(location.href);
      u.searchParams.set('_', String(Date.now()));
      location.replace(u.toString());
    } catch (e) {
      try { location.reload(); } catch (e2) { /* noop */ }
    }
  }

  function init() {
    cleanRefreshParam();
    bindEvents();
    load();
    const rb = $('#refreshBtn');
    if (rb) rb.addEventListener('click', hardRefresh);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (state.market) updateEgg(); }).catch(() => {});
    window.addEventListener('resize', () => { fitRateNodeText($('#eggRateName'), $('#eggRateGap')); fitSvgText($('#eggNowDd'), 118); fitSvgText($('#eggNowSub'), 118); });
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
