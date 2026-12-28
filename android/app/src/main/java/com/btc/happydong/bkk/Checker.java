package com.btc.happydong.bkk;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * 시세를 읽어 알림 규칙에 넣는다.
 * 기본 값은 깃허브에 올라오는 시세 파일(1시간마다), 나스닥100 과 환율은 그 사이를 야후 시세로 채운다.
 */
final class Checker {
    private static final String MARKET_URL = BuildConfig.HOME_URL + "data/market.json";
    private static final String YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart/";
    private static final long STALE_AFTER_MS = 150L * 60L * 1000L;
    private static final Object LOCK = new Object();

    private Checker() { }

    /** @return 시세를 읽어 확인을 마쳤으면 true */
    static boolean run(Context context) {
        synchronized (LOCK) {
            Rules.Snapshot snap;
            try {
                snap = snapshot();
            } catch (Exception e) {
                return false; // 통신이 안 되는 동안은 판단하지 않는다
            }
            Store store = new Store(context);
            Rules.State state = store.state();
            List<Rules.Alert> alerts = Rules.evaluate(state, snap, store.options(), kst("yyyy-MM-dd", System.currentTimeMillis()));
            store.save(state, kst("M/d HH:mm", System.currentTimeMillis()));
            for (Rules.Alert a : alerts) Notifier.post(context, a);
            return true;
        }
    }

    static Rules.Snapshot snapshot() throws Exception {
        JSONObject m = new JSONObject(get(MARKET_URL + "?t=" + System.currentTimeMillis()));
        Rules.Snapshot s = new Rules.Snapshot();

        JSONObject ndx = m.getJSONObject("indices").getJSONObject("NDX");
        s.ndxDd = ndx.optDouble("drawdown_52w_pct", ndx.optDouble("dd_pct", Double.NaN));
        JSONObject rates = m.getJSONObject("rates");
        JSONObject fed = rates.optJSONObject("fed_target");
        if (fed != null) {
            s.fedLow = fed.optDouble("low", Double.NaN);
            s.fedHigh = fed.optDouble("high", Double.NaN);
        }
        JSONObject t10 = rates.optJSONObject("us10y");
        if (t10 != null) s.us10y = t10.optDouble("value", Double.NaN);
        JSONObject fx = m.optJSONObject("fx");
        if (fx != null) {
            s.fx = fx.optDouble("price", Double.NaN);
            s.fxPrev = fx.optDouble("prev_close", Double.NaN);
        }
        long updatedMs = m.optLong("updated_ts", 0L) * 1000L;
        JSONArray errors = m.optJSONArray("errors");
        s.stale = m.optBoolean("stale", false)
                || (errors != null && errors.length() > 0)
                || (updatedMs > 0 && System.currentTimeMillis() - updatedMs > STALE_AFTER_MS);
        if (updatedMs > 0) s.updated = kst("M/d HH:mm", updatedMs);

        // 시세 파일은 1시간마다 바뀐다. 그 사이 값은 야후 시세로 채우고, 실패하면 파일 값을 그대로 쓴다.
        try {
            JSONObject meta = yahooMeta("%5ENDX");
            double price = meta.optDouble("regularMarketPrice", Double.NaN);
            double high = Math.max(meta.optDouble("fiftyTwoWeekHigh", Double.NaN), ndx.optDouble("high_52w", Double.NaN));
            if (price > 0 && high > 0) s.ndxDd = (price / high - 1) * 100;
        } catch (Exception ignored) { }
        try {
            JSONObject meta = yahooMeta("KRW=X");
            double price = meta.optDouble("regularMarketPrice", Double.NaN);
            double prev = meta.optDouble("chartPreviousClose", meta.optDouble("previousClose", Double.NaN));
            if (price > 0 && prev > 0) {
                s.fx = price;
                s.fxPrev = prev;
            }
        } catch (Exception ignored) { }
        return s;
    }

    private static JSONObject yahooMeta(String symbol) throws Exception {
        JSONObject j = new JSONObject(get(YAHOO + symbol + "?range=1d&interval=1d"));
        return j.getJSONObject("chart").getJSONArray("result").getJSONObject(0).getJSONObject("meta");
    }

    private static String get(String address) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        try {
            c.setConnectTimeout(10000);
            c.setReadTimeout(15000);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) HappyDongPlus");
            c.setRequestProperty("Accept", "application/json");
            int code = c.getResponseCode();
            if (code != 200) throw new IllegalStateException("HTTP " + code);
            try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return new String(out.toByteArray(), StandardCharsets.UTF_8);
            }
        } finally {
            c.disconnect();
        }
    }

    static String kst(String pattern, long millis) {
        SimpleDateFormat f = new SimpleDateFormat(pattern, Locale.KOREA);
        f.setTimeZone(TimeZone.getTimeZone("Asia/Seoul"));
        return f.format(new Date(millis));
    }
}
