package com.btc.happydong.bkk;

import android.content.Context;
import android.content.SharedPreferences;

/** 직전 알림 상태와 알림 선택을 기기에 저장한다. */
final class Store {
    private final SharedPreferences sp;

    Store(Context context) {
        sp = context.getApplicationContext().getSharedPreferences("bkk", Context.MODE_PRIVATE);
    }

    Rules.State state() {
        Rules.State s = new Rules.State();
        s.init = sp.getBoolean("init", false);
        s.stage = sp.getInt("stage", 0);
        s.fedLow = num("fedLow");
        s.fedHigh = num("fedHigh");
        s.us10yRef = num("us10yRef");
        s.fxDay = sp.getString("fxDay", "");
        s.fxDir = sp.getInt("fxDir", 0);
        s.staleCount = sp.getInt("staleCount", 0);
        s.staleNotified = sp.getBoolean("staleNotified", false);
        return s;
    }

    void save(Rules.State s, String checkedAt) {
        sp.edit()
                .putBoolean("init", s.init)
                .putInt("stage", s.stage)
                .putString("fedLow", String.valueOf(s.fedLow))
                .putString("fedHigh", String.valueOf(s.fedHigh))
                .putString("us10yRef", String.valueOf(s.us10yRef))
                .putString("fxDay", s.fxDay)
                .putInt("fxDir", s.fxDir)
                .putInt("staleCount", s.staleCount)
                .putBoolean("staleNotified", s.staleNotified)
                .putString("lastCheck", checkedAt)
                .apply();
    }

    Rules.Options options() {
        Rules.Options o = new Rules.Options();
        o.us10y = sp.getBoolean("opt_us10y", true);
        o.fx = sp.getBoolean("opt_fx", true);
        o.stale = sp.getBoolean("opt_stale", true);
        return o;
    }

    void setOption(String key, boolean on) {
        if ("us10y".equals(key) || "fx".equals(key) || "stale".equals(key)) {
            sp.edit().putBoolean("opt_" + key, on).apply();
        }
    }

    String lastCheck() {
        return sp.getString("lastCheck", "");
    }

    boolean askedNotify() {
        return sp.getBoolean("askedNotify", false);
    }

    void markAskedNotify() {
        sp.edit().putBoolean("askedNotify", true).apply();
    }

    private double num(String key) {
        try {
            return Double.parseDouble(sp.getString(key, "NaN"));
        } catch (NumberFormatException e) {
            return Double.NaN;
        }
    }
}
