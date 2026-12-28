package com.btc.happydong.bkk;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

/** 알림 채널과 알림 띄우기. 채널 id 는 사용자의 소리·끔 설정이 매달리므로 바꾸지 않는다. */
final class Notifier {
    private static final int ACCENT = 0xFFE9781F;   // 알림 아이콘 바탕색: 앱 아이콘의 불꽃 색

    private Notifier() { }

    static void ensureChannels(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;
        // 이 앱의 예전 판(행복동+ 자동매매 화면)이 만들어 둔 알림 종류를 지운다. 같은 앱으로 덮어쓰기 때문에 남아 있다.
        for (String old : new String[] { "orders", "alerts", "cycle", "service" }) nm.deleteNotificationChannel(old);
        nm.createNotificationChannel(channel(Rules.CH_SIGNAL, "매수 신호", "나스닥100이 분할 매수 단계에 닿을 때", NotificationManager.IMPORTANCE_HIGH));
        nm.createNotificationChannel(channel(Rules.CH_RATE, "기준금리", "연준이 기준금리를 바꿀 때", NotificationManager.IMPORTANCE_HIGH));
        nm.createNotificationChannel(channel(Rules.CH_MARKET, "금리·환율 변동", "미 국채 10년 금리와 원/달러가 크게 움직일 때", NotificationManager.IMPORTANCE_DEFAULT));
        nm.createNotificationChannel(channel(Rules.CH_DATA, "시세 점검", "시세가 제때 들어오지 않을 때", NotificationManager.IMPORTANCE_LOW));
    }

    private static NotificationChannel channel(String id, String name, String description, int importance) {
        NotificationChannel c = new NotificationChannel(id, name, importance);
        c.setDescription(description);
        return c;
    }

    static boolean allowed(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        return nm != null && nm.areNotificationsEnabled();
    }

    static void post(Context context, Rules.Alert alert) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;
        ensureChannels(context);
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, alert.id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(context, alert.channel)
                .setSmallIcon(R.drawable.ic_stat_happy)
                .setColor(ACCENT)
                .setContentTitle(alert.title)
                .setContentText(alert.body)
                .setStyle(new Notification.BigTextStyle().bigText(alert.body))
                .setContentIntent(tap)
                .setAutoCancel(true)
                .setShowWhen(true)
                .build();
        try {
            nm.notify(alert.id, n);
        } catch (SecurityException ignored) {
            // 알림 권한을 거부한 상태. 설정 화면에서 안내한다.
        }
    }
}
