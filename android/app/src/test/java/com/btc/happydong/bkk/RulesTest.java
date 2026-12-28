package com.btc.happydong.bkk;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.List;

public class RulesTest {
    private final Rules.Options all = new Rules.Options();

    private static Rules.Snapshot snap(double dd, double low, double high, double y10, double fx, double fxPrev) {
        Rules.Snapshot s = new Rules.Snapshot();
        s.ndxDd = dd; s.fedLow = low; s.fedHigh = high; s.us10y = y10; s.fx = fx; s.fxPrev = fxPrev;
        s.updated = "12/28 11:24";
        return s;
    }

    private static Rules.Snapshot base(double dd) {
        return snap(dd, 4.00, 4.25, 5.04, 1335.6, 1336.25);
    }

    @Test
    public void 처음_켰을_때_이미_1단계면_한_번_알린다() {
        Rules.State st = new Rules.State();
        List<Rules.Alert> a = Rules.evaluate(st, base(-10.71), all, "2026-12-28");
        assertEquals(1, a.size());
        assertEquals("나스닥100 −10% · 1단계 매수", a.get(0).title);
        assertEquals("고점 대비 −10.7% · SGOV 1.0억 → SCHD · VOO 각 5,000만", a.get(0).body);
        assertEquals(Rules.CH_SIGNAL, a.get(0).channel);
        assertTrue(Rules.evaluate(st, base(-10.9), all, "2026-12-28").isEmpty());
    }

    @Test
    public void 신호가_없으면_처음에도_조용하다() {
        Rules.State st = new Rules.State();
        assertTrue(Rules.evaluate(st, base(-4.2), all, "2026-12-28").isEmpty());
        assertTrue(st.init);
    }

    @Test
    public void 단계가_깊어지면_그_단계를_알린다() {
        Rules.State st = new Rules.State();
        Rules.evaluate(st, base(-10.71), all, "d");
        List<Rules.Alert> a = Rules.evaluate(st, base(-20.3), all, "d");
        assertEquals("나스닥100 −20% · 2단계 매수", a.get(0).title);
        a = Rules.evaluate(st, base(-30.0), all, "d");
        assertEquals("나스닥100 −30% · 3단계 매수", a.get(0).title);
        assertEquals("고점 대비 −30.0% · SGOV 0.75억 → JEPQ · SPYI · SCHD 각 2,500만", a.get(0).body);
    }

    @Test
    public void 기준선에서_오르내릴_때_되풀이하지_않는다() {
        Rules.State st = new Rules.State();
        Rules.evaluate(st, base(-10.4), all, "d");
        assertTrue(Rules.evaluate(st, base(-9.5), all, "d").isEmpty());
        assertTrue(Rules.evaluate(st, base(-10.2), all, "d").isEmpty());
        assertTrue(Rules.evaluate(st, base(-7.9), all, "d").isEmpty());   // 2%p 넘게 회복 → 다시 알릴 준비
        assertEquals(1, Rules.evaluate(st, base(-10.1), all, "d").size());
    }

    @Test
    public void 금리_인하와_전환_기준() {
        Rules.State st = new Rules.State();
        Rules.evaluate(st, base(-4), all, "d");
        List<Rules.Alert> a = Rules.evaluate(st, snap(-4, 3.75, 4.00, 5.04, 1335.6, 1336.25), all, "d");
        assertEquals("미 기준금리 인하 · 3.75~4.00%", a.get(0).title);
        assertEquals("4.00~4.25% → 3.75~4.00% · 전환 기준 3.50%까지 0.50%p", a.get(0).body);
        assertTrue(Rules.evaluate(st, snap(-4, 3.75, 4.00, 5.04, 1335.6, 1336.25), all, "d").isEmpty());
        Rules.evaluate(st, snap(-4, 3.50, 3.75, 5.04, 1335.6, 1336.25), all, "d");
        a = Rules.evaluate(st, snap(-4, 3.25, 3.50, 5.04, 1335.6, 1336.25), all, "d");
        assertEquals("기준금리 3.50% 도달 · SGOV 전환", a.get(0).title);
        assertEquals("3.50~3.75% → 3.25~3.50% · SGOV 2.75억을 기본형 5종으로", a.get(0).body);
    }

    @Test
    public void 금리_인상과_5퍼센트() {
        Rules.State st = new Rules.State();
        Rules.evaluate(st, snap(-4, 4.50, 4.75, 5.04, 1335.6, 1336.25), all, "d");
        List<Rules.Alert> a = Rules.evaluate(st, snap(-4, 4.75, 5.00, 5.04, 1335.6, 1336.25), all, "d");
        assertEquals("기준금리 5.00% 도달", a.get(0).title);
        st = new Rules.State();
        Rules.evaluate(st, base(-4), all, "d");
        a = Rules.evaluate(st, snap(-4, 4.25, 4.50, 5.04, 1335.6, 1336.25), all, "d");
        assertEquals("미 기준금리 인상 · 4.25~4.50%", a.get(0).title);
    }

    @Test
    public void 국채_10년은_직전_알림_기준() {
        Rules.State st = new Rules.State();
        Rules.evaluate(st, base(-4), all, "d");
        assertTrue(Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.18, 1335.6, 1336.25), all, "d").isEmpty());
        List<Rules.Alert> a = Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.20, 1335.6, 1336.25), all, "d");
        assertEquals("미 국채 10년 5.20%", a.get(0).title);
        assertEquals("직전 알림 5.04% → 5.20% · +0.16%p", a.get(0).body);
        assertTrue(Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.25, 1335.6, 1336.25), all, "d").isEmpty());
        a = Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.04, 1335.6, 1336.25), all, "d");
        assertEquals("직전 알림 5.20% → 5.04% · −0.16%p", a.get(0).body);
    }

    @Test
    public void 환율은_하루에_방향마다_한_번() {
        Rules.State st = new Rules.State();
        Rules.evaluate(st, base(-4), all, "2026-12-28");
        List<Rules.Alert> a = Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.04, 1357.0, 1335.0), all, "2026-12-28");
        assertEquals("원/달러 1,357원 · 하루 +1.6%", a.get(0).title);
        assertEquals("전일 1,335원 → 1,357원", a.get(0).body);
        assertTrue(Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.04, 1360.0, 1335.0), all, "2026-12-28").isEmpty());
        assertEquals(1, Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.04, 1380.0, 1357.0), all, "2026-12-29").size());
    }

    @Test
    public void 끈_알림은_울리지_않고_기준만_옮긴다() {
        Rules.Options off = new Rules.Options();
        off.us10y = false; off.fx = false; off.stale = false;
        Rules.State st = new Rules.State();
        Rules.evaluate(st, base(-4), off, "d");
        assertTrue(Rules.evaluate(st, snap(-4, 4.00, 4.25, 5.30, 1400.0, 1335.0), off, "d").isEmpty());
        assertEquals(5.30, st.us10yRef, 1e-9);
    }

    @Test
    public void 갱신_지연은_두_번째에_한_번만() {
        Rules.State st = new Rules.State();
        Rules.Snapshot s = base(-4);
        s.stale = true;
        assertTrue(Rules.evaluate(st, s, all, "d").isEmpty());
        List<Rules.Alert> a = Rules.evaluate(st, s, all, "d");
        assertEquals("시세 갱신이 늦어지고 있습니다", a.get(0).title);
        assertEquals("마지막 갱신 12/28 11:24", a.get(0).body);
        assertTrue(Rules.evaluate(st, s, all, "d").isEmpty());
        s.stale = false;
        Rules.evaluate(st, s, all, "d");
        assertEquals(0, st.staleCount);
    }

    @Test
    public void 못_읽은_값은_건너뛴다() {
        Rules.State st = new Rules.State();
        Rules.Snapshot s = new Rules.Snapshot();
        assertTrue(Rules.evaluate(st, s, all, "d").isEmpty());
        assertEquals(1, Rules.evaluate(st, base(-12), all, "d").size());
    }
}
