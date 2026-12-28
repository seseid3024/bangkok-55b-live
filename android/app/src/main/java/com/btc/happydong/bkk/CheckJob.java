package com.btc.happydong.bkk;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** 15분마다 시세를 확인하는 예약 작업. 앱을 닫아도, 휴대폰을 다시 켜도 이어진다. */
public final class CheckJob extends JobService {
    private static final int JOB_ID = 5501;
    private static final long PERIOD_MS = 15L * 60L * 1000L;

    static void schedule(Context context) {
        JobScheduler js = context.getSystemService(JobScheduler.class);
        if (js == null || js.getPendingJob(JOB_ID) != null) return; // 이미 걸려 있으면 주기를 건드리지 않는다
        JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(context, CheckJob.class))
                .setPeriodic(PERIOD_MS)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build();
        try {
            js.schedule(job);
        } catch (RuntimeException e) {
            // 예약이 거절돼도 화면은 떠야 한다. 다음에 앱을 열 때 다시 건다.
        }
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            try {
                Checker.run(getApplicationContext());
            } finally {
                jobFinished(params, false);
            }
        }, "bkk-check").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
