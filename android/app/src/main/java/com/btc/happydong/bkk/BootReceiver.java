package com.btc.happydong.bkk;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 휴대폰을 다시 켰거나 앱을 새로 깔았을 때 확인 작업을 다시 건다. */
public final class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Notifier.ensureChannels(context);
        CheckJob.schedule(context);
    }
}
