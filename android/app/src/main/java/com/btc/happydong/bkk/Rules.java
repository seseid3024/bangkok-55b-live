package com.btc.happydong.bkk;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * 알림을 낼지 정하는 규칙. 안드로이드에 기대지 않는 순수 계산이라 PC 에서 시험한다.
 * 같은 일로 두 번 울리지 않게, 직전 상태(State)와 비교해 달라졌을 때만 알림을 만든다.
 */
final class Rules {
    static final String CH_SIGNAL = "signal";
    static final String CH_RATE = "rate";
    static final String CH_MARKET = "market";
    static final String CH_DATA = "data";

    static final double RATE_FLOOR = 3.50;   // 이 값 이하로 내려오면 SGOV 를 기본형으로 전환
    static final double RATE_CEIL = 5.00;    // 이 값 이상이면 관망안으로 되돌릴 조건
    static final double US10Y_STEP = 0.15;   // 직전 알림 대비 이만큼(%p) 움직이면 알림
    static final double FX_DAY_PCT = 1.5;    // 전일 대비 이만큼(%) 움직이면 알림
    static final double REARM_GAP = 2.0;     // 단계 기준에서 이만큼(%p) 회복해야 같은 단계를 다시 알림
    private static final double EPS = 1e-9;

    /** 지금 시장 값. 못 읽은 값은 NaN. */
    static final class Snapshot {
        double ndxDd = Double.NaN;     // 나스닥100 52주 고점 대비 (%)
        double fedLow = Double.NaN;
        double fedHigh = Double.NaN;
        double us10y = Double.NaN;
        double fx = Double.NaN;        // 원/달러
        double fxPrev = Double.NaN;    // 전일 종가
        boolean stale;                 // 시세 파일이 제때 안 바뀜
        String updated = "";           // 마지막 갱신 시각 (표시용)
    }

    /** 직전에 알린 상태. 기기에 저장한다. */
    static final class State {
        boolean init;
        int stage;
        double fedLow = Double.NaN;
        double fedHigh = Double.NaN;
        double us10yRef = Double.NaN;
        String fxDay = "";
        int fxDir;
        int staleCount;
        boolean staleNotified;
    }

    static final class Options {
        boolean us10y = true;
        boolean fx = true;
        boolean stale = true;
    }

    static final class Alert {
        final String channel;
        final int id;
        final String title;
        final String body;

        Alert(String channel, int id, String title, String body) {
            this.channel = channel;
            this.id = id;
            this.title = title;
            this.body = body;
        }
    }

    private Rules() { }

    static int stageOf(double dd) {
        if (dd <= -30 + EPS) return 3;
        if (dd <= -20 + EPS) return 2;
        if (dd <= -10 + EPS) return 1;
        return 0;
    }

    static List<Alert> evaluate(State st, Snapshot s, Options o, String today) {
        List<Alert> out = new ArrayList<>();
        boolean first = !st.init;

        // 1) 분할 매수 단계
        if (!Double.isNaN(s.ndxDd)) {
            int cur = stageOf(s.ndxDd);
            if (cur > st.stage) {
                out.add(stageAlert(cur, s.ndxDd));
                st.stage = cur;
            } else if (cur < st.stage) {
                // 기준선 근처에서 오르내릴 때 같은 알림이 반복되지 않게, 충분히 회복한 뒤에만 낮춘다
                st.stage = Math.min(st.stage, Math.max(cur, stageOf(s.ndxDd - REARM_GAP)));
            }
        }

        // 2) 기준금리
        if (!Double.isNaN(s.fedHigh) && !Double.isNaN(s.fedLow)) {
            if (first || Double.isNaN(st.fedHigh)) {
                if (s.fedHigh <= RATE_FLOOR + EPS) {
                    out.add(new Alert(CH_RATE, 200, "기준금리 3.50% 이하 · SGOV 전환 조건",
                            "지금 " + range(s.fedLow, s.fedHigh) + " · SGOV 2.75억을 기본형 5종으로"));
                }
            } else if (Math.abs(s.fedHigh - st.fedHigh) > EPS || Math.abs(s.fedLow - st.fedLow) > EPS) {
                String move = range(st.fedLow, st.fedHigh) + " → " + range(s.fedLow, s.fedHigh);
                boolean cut = s.fedHigh < st.fedHigh;
                if (cut && s.fedHigh <= RATE_FLOOR + EPS && st.fedHigh > RATE_FLOOR + EPS) {
                    out.add(new Alert(CH_RATE, 200, "기준금리 3.50% 도달 · SGOV 전환",
                            move + " · SGOV 2.75억을 기본형 5종으로"));
                } else if (!cut && s.fedHigh >= RATE_CEIL - EPS && st.fedHigh < RATE_CEIL - EPS) {
                    out.add(new Alert(CH_RATE, 200, "기준금리 5.00% 도달",
                            move + " · 기본형 → 관망안 전환 조건 · 매도 차익 22% 과세"));
                } else {
                    String tail = s.fedHigh > RATE_FLOOR + EPS
                            ? "전환 기준 3.50%까지 " + num(s.fedHigh - RATE_FLOOR, 2) + "%p"
                            : "전환 기준 3.50% 이하 유지";
                    out.add(new Alert(CH_RATE, 200, "미 기준금리 " + (cut ? "인하" : "인상") + " · " + range(s.fedLow, s.fedHigh),
                            move + " · " + tail));
                }
            }
            st.fedLow = s.fedLow;
            st.fedHigh = s.fedHigh;
        }

        // 3) 미 국채 10년
        if (!Double.isNaN(s.us10y)) {
            if (Double.isNaN(st.us10yRef)) {
                st.us10yRef = s.us10y;
            } else if (Math.abs(s.us10y - st.us10yRef) >= US10Y_STEP - EPS) {
                if (o.us10y) {
                    double d = s.us10y - st.us10yRef;
                    out.add(new Alert(CH_MARKET, 300, "미 국채 10년 " + num(s.us10y, 2) + "%",
                            "직전 알림 " + num(st.us10yRef, 2) + "% → " + num(s.us10y, 2) + "% · " + signed(d, 2) + "%p"));
                }
                st.us10yRef = s.us10y;
            }
        }

        // 4) 원/달러 하루 변동
        if (!Double.isNaN(s.fx) && !Double.isNaN(s.fxPrev) && s.fxPrev > 0) {
            double chg = (s.fx / s.fxPrev - 1) * 100;
            int dir = chg >= FX_DAY_PCT - EPS ? 1 : chg <= -FX_DAY_PCT + EPS ? -1 : 0;
            if (dir != 0 && !(today.equals(st.fxDay) && st.fxDir == dir)) {
                if (o.fx) {
                    out.add(new Alert(CH_MARKET, 400, "원/달러 " + won(s.fx) + " · 하루 " + signed(chg, 1) + "%",
                            "전일 " + won(s.fxPrev) + " → " + won(s.fx)));
                }
                st.fxDay = today;
                st.fxDir = dir;
            }
        }

        // 5) 시세 갱신 지연
        if (s.stale) {
            st.staleCount++;
            if (st.staleCount >= 2 && !st.staleNotified) {
                if (o.stale) {
                    out.add(new Alert(CH_DATA, 500, "시세 갱신이 늦어지고 있습니다",
                            s.updated.isEmpty() ? "두 번 연속 새 시세가 들어오지 않았습니다" : "마지막 갱신 " + s.updated));
                }
                st.staleNotified = true;
            }
        } else {
            st.staleCount = 0;
            st.staleNotified = false;
        }

        st.init = true;
        return out;
    }

    private static Alert stageAlert(int stage, double dd) {
        String now = "고점 대비 " + signed(dd, 1) + "%";
        switch (stage) {
            case 1:
                return new Alert(CH_SIGNAL, 101, "나스닥100 −10% · 1단계 매수",
                        now + " · SGOV 1.0억 → SCHD · VOO 각 5,000만");
            case 2:
                return new Alert(CH_SIGNAL, 102, "나스닥100 −20% · 2단계 매수",
                        now + " · SGOV 1.0억 → GPIQ · SPYI 각 5,000만");
            default:
                return new Alert(CH_SIGNAL, 103, "나스닥100 −30% · 3단계 매수",
                        now + " · SGOV 0.75억 → JEPQ · SPYI · SCHD 각 2,500만");
        }
    }

    static String range(double low, double high) {
        return num(low, 2) + "~" + num(high, 2) + "%";
    }

    static String num(double v, int digits) {
        return String.format(Locale.US, "%." + digits + "f", Math.abs(v) < 0.5 * Math.pow(10, -digits) ? 0.0 : v);
    }

    /** 부호를 붙인 숫자. 음수는 긴 빼기표(−)로 쓴다. */
    static String signed(double v, int digits) {
        String body = String.format(Locale.US, "%." + digits + "f", Math.abs(v));
        return (v < 0 ? "−" : "+") + body;
    }

    static String won(double v) {
        return String.format(Locale.US, "%,d원", Math.round(v));
    }
}
