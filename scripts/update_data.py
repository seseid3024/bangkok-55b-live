#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Refresh data/market.json from free public sources.

Sources (no API keys):
  * Yahoo Finance chart API  — ETF / index / FX quotes, 52-week range, TTM dividends
  * FRED CSV (fredgraph)     — DFF, DFEDTARU/L, DGS3MO, DGS2, DGS10, DGS30
  * NY Fed markets API       — EFFR + target range (fallback)
  * U.S. Treasury daily CSV  — 3M / 2Y / 10Y / 30Y yields (fallback)

Run locally:  python3 scripts/update_data.py
"""
from __future__ import annotations

import csv
import io
import json
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

CURL = shutil.which("curl")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "market.json"
KST = timezone(timedelta(hours=9))
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)

ETFS = ["QQQI", "SGOV", "JEPQ", "GPIQ", "SPYI", "SCHD", "VOO"]
INDICES = [("NDX", "^NDX", "NASDAQ-100"), ("SPX", "^GSPC", "S&P 500")]
FX_SYMBOL = "KRW=X"
FX_THB_SYMBOL = "THB=X"
TV_SYMBOL = {
    # Widget-verified IDs: TradingView embed returns "symbol isn't available" for
    # NASDAQ:NDX / SP:SPX / TVC:* bonds, so indices use the OANDA CFD quotes.
    "NDX": "OANDA:NAS100USD",
    "SPX": "OANDA:SPX500USD",
    "QQQI": "NASDAQ:QQQI",
    "SGOV": "NYSE:SGOV",
    "JEPQ": "NASDAQ:JEPQ",
    "GPIQ": "NASDAQ:GPIQ",
    "SPYI": "CBOE:SPYI",
    "SCHD": "AMEX:SCHD",
    "VOO": "AMEX:VOO",
    "USDKRW": "FX_IDC:USDKRW",
    "USDTHB": "FX_IDC:USDTHB",
}


def log(msg: str) -> None:
    print(msg, flush=True)


def _curl_get(url: str, timeout: int) -> str:
    cmd = [
        CURL, "-sS", "--compressed", "-L", "-m", str(timeout),
        "-A", UA, "-H", "Accept: */*", url,
    ]
    p = subprocess.run(cmd, capture_output=True, timeout=timeout + 5)
    if p.returncode != 0:
        raise RuntimeError((p.stderr.decode("utf-8", "replace").strip() or f"curl exit {p.returncode}"))
    text = p.stdout.decode("utf-8", "replace")
    if not text.strip():
        raise RuntimeError("empty response")
    return text


def http_get(url: str, timeout: int = 20, retries: int = 3, headers: dict | None = None) -> str:
    h = {"User-Agent": UA, "Accept": "*/*", "Accept-Language": "en-US,en;q=0.9"}
    if headers:
        h.update(headers)
    err: Exception | None = None
    for i in range(retries):
        try:
            # curl first: Yahoo answers 429 to urllib's TLS fingerprint from some hosts
            if CURL:
                return _curl_get(url, timeout)
            req = urllib.request.Request(url, headers=h)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode("utf-8", "replace")
        except Exception as exc:  # noqa: BLE001
            err = exc
            time.sleep(4.0 * (i + 1) if i else 1.0)
    raise RuntimeError(f"GET failed {url}: {err}")


def r2(x: float) -> float:
    return round(float(x) + 0.0, 2)


def r4(x: float) -> float:
    return round(float(x) + 0.0, 4)


def downsample(values: list[float], n: int = 30) -> list[float]:
    if not values:
        return []
    if len(values) <= n:
        return [r2(v) for v in values]
    step = (len(values) - 1) / (n - 1)
    return [r2(values[round(i * step)]) for i in range(n)]


def decorate_52w(c: dict) -> dict:
    """Add 52-week high drawdown and position-in-range fields (market ATH basis)."""
    hi, lo, px = c.get("high52"), c.get("low52"), c.get("price")
    c["high_52w"] = hi
    c["low_52w"] = lo
    if hi and px:
        c["drawdown_52w_pct"] = r2((px / hi - 1.0) * 100.0)
    else:
        c["drawdown_52w_pct"] = None
    if hi and lo and hi > lo and px is not None:
        c["pos_52w_pct"] = r2(clamp_pct((px - lo) / (hi - lo) * 100.0))
    else:
        c["pos_52w_pct"] = None
    return c


def clamp_pct(v: float) -> float:
    return max(0.0, min(100.0, v))


def fetch_chart(symbol: str, rng: str = "1y") -> dict:
    q = urllib.parse.quote(symbol)
    path = f"/v8/finance/chart/{q}?range={rng}&interval=1d&events=div%2Csplit"
    last: Exception | None = None
    data = None
    for host in ("query1.finance.yahoo.com", "query2.finance.yahoo.com"):
        try:
            data = json.loads(http_get(f"https://{host}{path}", timeout=25, retries=2))
            break
        except Exception as exc:  # noqa: BLE001
            last = exc
    if data is None:
        raise RuntimeError(str(last))
    time.sleep(0.9)  # stay well under Yahoo's burst limit
    res = data["chart"]["result"][0]
    meta = res.get("meta") or {}
    ts = res.get("timestamp") or []
    quote = ((res.get("indicators") or {}).get("quote") or [{}])[0]
    closes = quote.get("close") or []
    pairs = [(t, float(c)) for t, c in zip(ts, closes) if c is not None]
    if not pairs:
        raise RuntimeError(f"no closes for {symbol}")

    price = meta.get("regularMarketPrice")
    if price is None:
        price = pairs[-1][1]
    price = float(price)

    rmt = meta.get("regularMarketTime")
    prev_close = None
    if len(pairs) >= 2 and rmt:
        last_day = datetime.fromtimestamp(pairs[-1][0], tz=timezone.utc).date()
        rmt_day = datetime.fromtimestamp(int(rmt), tz=timezone.utc).date()
        if last_day == rmt_day:
            prev_close = pairs[-2][1]
        else:
            prev_close = pairs[-1][1]
    if prev_close is None:
        prev_close = pairs[-2][1] if len(pairs) >= 2 else price
    chg_pct = (price / prev_close - 1.0) * 100.0 if prev_close else 0.0

    high52 = meta.get("fiftyTwoWeekHigh")
    low52 = meta.get("fiftyTwoWeekLow")
    if not high52:
        high52 = max(c for _, c in pairs)
    if not low52:
        low52 = min(c for _, c in pairs)

    divs = (res.get("events") or {}).get("dividends") or {}
    div_ttm = sum(float(v.get("amount", 0.0)) for v in divs.values()) if divs else 0.0
    yld = (div_ttm / price * 100.0) if div_ttm > 0 and price > 0 else None
    # 가장 최근 분배금 1회가 이어진다고 볼 때의 배당률. 분배금이 줄거나 늘면 최근 1년 합계보다 먼저 반영된다.
    div_last = div_last_date = div_per_year = yld_last = None
    if divs:
        rows = sorted((int(v.get("date", 0)), float(v.get("amount", 0.0))) for v in divs.values())
        n = len(rows)
        div_per_year = 12 if n >= 10 else 4 if n >= 3 else max(n, 1)
        div_last = rows[-1][1]
        div_last_date = datetime.fromtimestamp(rows[-1][0], tz=KST).strftime("%Y-%m-%d")
        if div_last > 0 and price > 0:
            yld_last = div_last * div_per_year / price * 100.0

    asof = datetime.fromtimestamp(int(rmt), tz=KST).isoformat() if rmt else None

    return {
        "symbol": meta.get("symbol", symbol),
        "name": meta.get("shortName") or meta.get("longName") or symbol,
        "long_name": meta.get("longName") or meta.get("shortName") or symbol,
        "currency": meta.get("currency", "USD"),
        "exchange": meta.get("fullExchangeName") or meta.get("exchangeName"),
        "price": r4(price) if price < 10 else r2(price),
        "prev_close": r4(prev_close) if prev_close < 10 else r2(prev_close),
        "chg_pct": r2(chg_pct),
        "high52": r2(high52),
        "low52": r2(low52),
        "div_ttm": r4(div_ttm),
        "yield_pct": r2(yld) if yld is not None else None,
        "div_last": r4(div_last) if div_last is not None else None,
        "div_last_date": div_last_date,
        "div_per_year": div_per_year,
        "yield_last_pct": r2(yld_last) if yld_last is not None else None,
        "spark": downsample([c for _, c in pairs[-60:]], 30),
        "asof": asof,
    }


# --------------------------------------------------------------------------- #
# Rates
# --------------------------------------------------------------------------- #
def fred_series(code: str, days: int = 45) -> tuple[float, str] | None:
    cosd = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
    url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={code}&cosd={cosd}"
    txt = http_get(url, timeout=10, retries=1)
    rows = list(csv.reader(io.StringIO(txt)))
    out: list[tuple[str, float]] = []
    for r in rows[1:]:
        if len(r) >= 2 and r[1] not in (".", "", None):
            try:
                out.append((r[0].strip(), float(r[1])))
            except ValueError:
                pass
    if not out:
        return None
    return out[-1][1], out[-1][0]


def nyfed_effr() -> dict | None:
    url = "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json"
    d = json.loads(http_get(url, timeout=15, retries=2))
    rows = d.get("refRates") or []
    if not rows:
        return None
    x = rows[0]
    return {
        "effr": float(x["percentRate"]),
        "low": float(x["targetRateFrom"]),
        "high": float(x["targetRateTo"]),
        "date": x["effectiveDate"],
    }


def treasury_yields() -> dict | None:
    this_year = datetime.now(timezone.utc).year
    rows = []
    for year in (this_year, this_year - 1):
        url = (
            "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
            f"daily-treasury-rates.csv/{year}/all?type=daily_treasury_yield_curve"
            f"&field_tdr_date_value={year}&page&_format=csv"
        )
        try:
            txt = http_get(url, timeout=25, retries=2)
        except Exception:  # noqa: BLE001
            continue
        reader = csv.DictReader(io.StringIO(txt))
        if not reader.fieldnames or "Date" not in reader.fieldnames:
            continue
        candidate = [r for r in reader if r.get("Date")]
        if candidate:
            rows = candidate
            break
    if not rows:
        return None
    rows.sort(key=lambda r: datetime.strptime(r["Date"], "%m/%d/%Y"))
    x = rows[-1]
    date_iso = datetime.strptime(x["Date"], "%m/%d/%Y").strftime("%Y-%m-%d")

    def g(key: str) -> float | None:
        try:
            return float(x[key])
        except (KeyError, ValueError, TypeError):
            return None

    return {
        "date": date_iso,
        "us3m": g("3 Mo"),
        "us2y": g("2 Yr"),
        "us10y": g("10 Yr"),
        "us30y": g("30 Yr"),
    }


def yahoo_yield(symbol: str) -> tuple[float, str] | None:
    c = fetch_chart(symbol, rng="5d")
    asof = c["asof"][:10] if c.get("asof") else ""
    return c["price"], asof


def fx_thb_fallback() -> tuple[float, str, str] | None:
    """USD/THB fallback when Yahoo THB=X fails: Frankfurter (ECB) then open.er-api."""
    try:
        d = json.loads(http_get("https://api.frankfurter.app/latest?from=USD&to=THB", timeout=15, retries=2))
        v = (d.get("rates") or {}).get("THB")
        if v:
            return float(v), d.get("date") or "", "Frankfurter"
    except Exception as exc:  # noqa: BLE001
        log(f"[warn] Frankfurter THB: {exc}")
    try:
        d = json.loads(http_get("https://open.er-api.com/v6/latest/USD", timeout=15, retries=2))
        v = (d.get("rates") or {}).get("THB")
        if v:
            ts = d.get("time_last_update_unix")
            day = datetime.fromtimestamp(int(ts), tz=timezone.utc).strftime("%Y-%m-%d") if ts else ""
            return float(v), day, "open.er-api"
    except Exception as exc:  # noqa: BLE001
        log(f"[warn] open.er-api THB: {exc}")
    return None


def collect_rates(prev: dict) -> tuple[dict, list[str]]:
    errors: list[str] = []
    src: list[str] = []
    out: dict = {}

    fred_ok = 0
    fred_down = False
    # --- Fed funds / target (FRED first; one probe, then fall back)
    try:
        tgt_u = fred_series("DFEDTARU")
        tgt_l = fred_series("DFEDTARL")
        dff = fred_series("DFF")
        if tgt_u and tgt_l and dff:
            out["fed_target"] = {"low": r2(tgt_l[0]), "high": r2(tgt_u[0]), "date": dff[1], "source": "FRED"}
            out["fed_effr"] = {"value": r2(dff[0]), "date": dff[1], "source": "FRED"}
            fred_ok += 1
        else:
            fred_down = True
    except Exception as exc:  # noqa: BLE001
        log(f"[warn] FRED fed: {exc}")
        fred_down = True
    if "fed_effr" not in out:
        try:
            ny = nyfed_effr()
            if ny:
                out["fed_effr"] = {"value": r2(ny["effr"]), "date": ny["date"], "source": "NY Fed"}
                out["fed_target"] = {"low": r2(ny["low"]), "high": r2(ny["high"]), "date": ny["date"], "source": "NY Fed"}
        except Exception as exc:  # noqa: BLE001
            log(f"[warn] NY Fed: {exc}")

    # --- Treasury yields (FRED first)
    for key, code in (("us3m", "DGS3MO"), ("us2y", "DGS2"), ("us10y", "DGS10"), ("us30y", "DGS30")):
        if not fred_down:
            try:
                f = fred_series(code)
                if f:
                    out[key] = {"value": r2(f[0]), "date": f[1], "source": "FRED"}
                    fred_ok += 1
                    continue
            except Exception as exc:  # noqa: BLE001
                log(f"[warn] FRED {code}: {exc}")
                fred_down = True
        out.setdefault("_missing", []).append(key)

    missing = out.pop("_missing", [])
    if missing:
        try:
            tr = treasury_yields()
            if tr:
                for key in missing:
                    if tr.get(key) is not None:
                        out[key] = {"value": r2(tr[key]), "date": tr["date"], "source": "U.S. Treasury"}
        except Exception as exc:  # noqa: BLE001
            log(f"[warn] Treasury: {exc}")

    # --- Yahoo secondary (^IRX / ^TNX / 2YY=F)
    for key, sym in (("irx", "^IRX"), ("tnx", "^TNX"), ("us2y_fut", "2YY=F")):
        try:
            v = yahoo_yield(sym)
            if v:
                out[key] = {"value": r2(v[0]), "date": v[1], "source": "Yahoo"}
        except Exception as exc:  # noqa: BLE001
            log(f"[warn] Yahoo {sym}: {exc}")

    if fred_ok:
        src.append("FRED")
    for k in ("fed_effr", "us3m", "us2y", "us10y", "us30y"):
        s = (out.get(k) or {}).get("source")
        if s and s not in src:
            src.append(s)
    out["sources"] = src

    # --- fall back to previous snapshot for any gap
    prev_rates = prev.get("rates") or {}
    for k in ("fed_target", "fed_effr", "us3m", "us2y", "us10y", "us30y"):
        if k not in out and k in prev_rates:
            out[k] = dict(prev_rates[k], stale=True)
            errors.append(f"rates.{k}: reused previous snapshot")
        elif k not in out:
            errors.append(f"rates.{k}: unavailable")
    return out, errors


# --------------------------------------------------------------------------- #
def main() -> int:
    prev: dict = {}
    if OUT.exists():
        try:
            prev = json.loads(OUT.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            prev = {}

    now = datetime.now(KST)
    errors: list[str] = []

    out: dict = {
        "updated_at": now.isoformat(timespec="seconds"),
        "updated_ts": int(now.timestamp()),
        "stale": False,
        "sources": {},
        "fx": None,
        "fx_thb": None,
        "indices": {},
        "etfs": {},
        "tv": TV_SYMBOL,
    }

    # FX
    try:
        fx = fetch_chart(FX_SYMBOL, rng="1mo")
        out["fx"] = {
            "symbol": "USD/KRW",
            "price": r2(fx["price"]),
            "prev_close": r2(fx["prev_close"]),
            "chg_pct": fx["chg_pct"],
            "high52": fx["high52"],
            "low52": fx["low52"],
            "spark": fx["spark"],
            "asof": fx["asof"],
        }
    except Exception as exc:  # noqa: BLE001
        log(f"[warn] FX: {exc}")
        errors.append(f"fx: {exc}")
        if prev.get("fx"):
            out["fx"] = dict(prev["fx"], stale=True)

    # FX USD/THB (kept separate from fx = USD/KRW)
    try:
        thb = fetch_chart(FX_THB_SYMBOL, rng="1mo")
        out["fx_thb"] = {
            "symbol": "USD/THB",
            "price": r2(thb["price"]),
            "prev_close": r2(thb["prev_close"]),
            "chg_pct": thb["chg_pct"],
            "high52": thb["high52"],
            "low52": thb["low52"],
            "spark": thb["spark"],
            "asof": thb["asof"],
            "source": "Yahoo Finance",
        }
    except Exception as exc:  # noqa: BLE001
        log(f"[warn] FX THB: {exc}")
        fb = fx_thb_fallback()
        prev_thb = prev.get("fx_thb") or {}
        if fb:
            val, day, src = fb
            pc = prev_thb.get("price")
            out["fx_thb"] = {
                "symbol": "USD/THB",
                "price": r2(val),
                "prev_close": r2(pc) if pc else None,
                "chg_pct": r2((val / pc - 1.0) * 100.0) if pc else 0.0,
                "high52": prev_thb.get("high52"),
                "low52": prev_thb.get("low52"),
                "spark": prev_thb.get("spark") or [],
                "asof": day,
                "source": src,
            }
        elif prev_thb:
            out["fx_thb"] = dict(prev_thb, stale=True)
            errors.append(f"fx_thb: {exc}")
        else:
            errors.append(f"fx_thb: {exc}")

    # Indices
    for key, sym, label in INDICES:
        try:
            c = fetch_chart(sym, rng="1y")
            c["name"] = label
            decorate_52w(c)
            c["dd_pct"] = c["drawdown_52w_pct"]
            c["tv"] = TV_SYMBOL[key]
            # drop fields not needed for indices
            c.pop("div_ttm", None)
            c.pop("yield_pct", None)
            c.pop("symbol", None)
            out["indices"][key] = c
        except Exception as exc:  # noqa: BLE001
            log(f"[warn] {sym}: {exc}")
            errors.append(f"index.{key}: {exc}")
            if prev.get("indices", {}).get(key):
                out["indices"][key] = dict(prev["indices"][key], stale=True)

    # ETFs
    for tk in ETFS:
        try:
            c = fetch_chart(tk, rng="1y")
            decorate_52w(c)
            c["dd_pct"] = c["drawdown_52w_pct"]
            c["tv"] = TV_SYMBOL[tk]
            c.pop("symbol", None)
            out["etfs"][tk] = c
        except Exception as exc:  # noqa: BLE001
            log(f"[warn] {tk}: {exc}")
            errors.append(f"etf.{tk}: {exc}")
            if prev.get("etfs", {}).get(tk):
                out["etfs"][tk] = dict(prev["etfs"][tk], stale=True)

    # Rates
    rates, rerr = collect_rates(prev)
    out["rates"] = rates
    errors.extend(rerr)

    # Market as-of (max of index asof)
    asofs = [v.get("asof") for v in out["indices"].values() if v.get("asof")]
    out["market_asof"] = max(asofs) if asofs else None

    out["sources"] = {
        "quotes": "Yahoo Finance chart API",
        "rates": " / ".join(rates.get("sources") or []) or "n/a",
        "tv_widgets": "TradingView realtime widgets (client side)",
        "refresh": "hourly snapshot (external scheduler)",
    }
    out["errors"] = errors
    out["stale"] = bool(errors)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(OUT)

    # console summary
    fx = out.get("fx") or {}
    fx_thb = out.get("fx_thb") or {}
    log(f"[ok] {out['updated_at']}  fx={fx.get('price')}  fx_thb={fx_thb.get('price')}  errors={len(errors)}")
    for k, v in out["indices"].items():
        log(f"  {k:4s} {v.get('price')} ({v.get('chg_pct'):+.2f}%)  dd52w={v.get('dd_pct')}%")
    for tk, v in out["etfs"].items():
        log(f"  {tk:5s} {v.get('price')} ({v.get('chg_pct'):+.2f}%)  yld={v.get('yield_pct')}%  52h={v.get('high52')}")
    rt = out["rates"]
    log(f"  fed={rt.get('fed_target')}  effr={rt.get('fed_effr')}")
    log(f"  3m={rt.get('us3m')}  2y={rt.get('us2y')}  10y={rt.get('us10y')}")
    for e in errors:
        log(f"  [err] {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
