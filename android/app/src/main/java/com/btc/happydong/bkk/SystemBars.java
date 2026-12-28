package com.btc.happydong.bkk;

import android.os.Build;
import android.view.View;
import android.view.WindowInsets;

/** targetSdk 35 부터 화면이 상태 표시줄 아래까지 그려진다. 바깥 틀에 표시줄 두께만큼 여백을 준다. */
final class SystemBars {
    private SystemBars() { }

    static void pad(View root) {
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            int left, top, right, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                left = bars.left; top = bars.top; right = bars.right; bottom = bars.bottom;
            } else {
                left = insets.getSystemWindowInsetLeft(); top = insets.getSystemWindowInsetTop();
                right = insets.getSystemWindowInsetRight(); bottom = insets.getSystemWindowInsetBottom();
            }
            view.setPadding(left, top, right, bottom);
            return insets;
        });
        root.requestApplyInsets();
    }
}
