package com.btc.happydong.bkk;

import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** 웹 화면의 '알림' 창이 부르는 창구. 알림 선택을 읽고 바꾸는 일만 한다. */
final class Bridge {
    private final MainActivity activity;

    Bridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public String getAlertState() {
        Store store = new Store(activity);
        Rules.Options o = store.options();
        try {
            return new JSONObject()
                    .put("allowed", Notifier.allowed(activity))
                    .put("battery", activity.batteryUnrestricted())
                    .put("us10y", o.us10y)
                    .put("fx", o.fx)
                    .put("stale", o.stale)
                    .put("lastCheck", store.lastCheck())
                    .put("version", BuildConfig.VERSION_NAME)
                    .toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    @JavascriptInterface
    public void setAlert(String key, boolean on) {
        new Store(activity).setOption(key, on);
    }

    @JavascriptInterface
    public void testAlert() {
        Notifier.post(activity, new Rules.Alert(Rules.CH_SIGNAL, 900, "시험 알림", "알림이 이렇게 표시됩니다"));
    }

    @JavascriptInterface
    public void openNotifSettings() {
        activity.runOnUiThread(activity::askNotifications);
    }

    @JavascriptInterface
    public void requestBattery() {
        activity.runOnUiThread(activity::askBattery);
    }

    @JavascriptInterface
    public void reload() {
        activity.runOnUiThread(activity::loadHome);
    }
}
