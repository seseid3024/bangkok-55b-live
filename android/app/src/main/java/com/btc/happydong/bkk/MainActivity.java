package com.btc.happydong.bkk;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.ViewGroup;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** 화면은 깃허브에 올린 웹 화면을 그대로 보여 준다. 알림 확인은 CheckJob 이 따로 돈다. */
public final class MainActivity extends Activity {
    private static final String OFFLINE = "file:///android_asset/offline.html";
    private static final int REQ_NOTIFY = 1;

    private WebView web;
    private String homeHost;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        homeHost = Uri.parse(BuildConfig.HOME_URL).getHost();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0B0E11"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0B0E11"));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        SystemBars.pad(root);

        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(true);
        ws.setSupportMultipleWindows(false);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        ws.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(this), "HappyDong");
        web.setWebViewClient(new Client());

        Notifier.ensureChannels(this);
        CheckJob.schedule(this);
        if (saved == null) {
            loadHome();
            askNotificationsOnce();
        } else {
            web.restoreState(saved);
        }
        new Thread(() -> Checker.run(getApplicationContext()), "bkk-check-open").start();
    }

    void loadHome() {
        web.loadUrl(BuildConfig.HOME_URL);
    }

    private void askNotificationsOnce() {
        Store store = new Store(this);
        if (Build.VERSION.SDK_INT >= 33 && !store.askedNotify()
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            store.markAskedNotify();
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIFY);
        }
    }

    /** 알림이 꺼져 있을 때: 처음이면 허용 창을, 이미 거부했으면 설정 화면을 연다. */
    void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIFY);
            return;
        }
        open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    boolean batteryUnrestricted() {
        PowerManager pm = getSystemService(PowerManager.class);
        return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
    }

    @SuppressLint("BatteryLife")
    void askBattery() {
        if (!open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())))) {
            open(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        }
    }

    private boolean open(Intent intent) {
        try {
            startActivity(intent);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack() && !OFFLINE.equals(web.getUrl())) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    private final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!request.isForMainFrame()) return false;
            if (homeHost != null && homeHost.equals(uri.getHost())) return false;
            if ("file".equals(uri.getScheme())) return false;
            open(new Intent(Intent.ACTION_VIEW, uri)); // 차트 제공처 같은 바깥 링크는 브라우저로
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            Uri uri = request.getUrl();
            if (OFFLINE.equals(uri.toString()) || OFFLINE.equals(view.getUrl())) return;
            // 첫 화면뿐 아니라 화면을 그리는 파일(.js·.css)을 못 받아도 깨진 화면 대신 안내 화면을 보인다
            String path = uri.getPath() == null ? "" : uri.getPath();
            boolean ours = homeHost != null && homeHost.equals(uri.getHost());
            if (request.isForMainFrame() || (ours && (path.endsWith(".js") || path.endsWith(".css")))) view.loadUrl(OFFLINE);
        }
    }
}
