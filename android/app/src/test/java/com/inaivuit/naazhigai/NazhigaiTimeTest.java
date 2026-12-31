package com.inaivuit.naazhigai;

import static org.junit.Assert.*;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.Calendar;
import org.junit.Test;

public class NazhigaiTimeTest {
    @Test
    public void agreesWithTheWebClock() throws Exception {
        long[] months = Files.readAllLines(Paths.get("src/main/res/raw/months.txt")).stream().mapToLong(Long::parseLong).toArray();
        int checked = 0;
        try (BufferedReader in = new BufferedReader(new InputStreamReader(getClass().getResourceAsStream("/days.csv")))) {
            for (String row; (row = in.readLine()) != null; checked++) {
                String[] f = row.split(",");
                long now = Long.parseLong(f[0]);
                double lat = Double.parseDouble(f[1]), lng = Double.parseDouble(f[2]);
                if (f[3].equals("none")) { assertNull(row, NazhigaiTime.solarDay(now, lat, lng)); continue; }
                NazhigaiTime t = NazhigaiTime.at(now, true, lat, lng);
                assertEquals(row, Long.parseLong(f[3]), t.start);
                assertEquals(row, Integer.parseInt(f[4]), t.nazhigai());
                assertEquals(row, Integer.parseInt(f[5]), t.jaamam);
                assertEquals(row, Integer.parseInt(f[6]), t.pozhuthu);
                assertEquals(row, Integer.parseInt(f[7]), NazhigaiTime.weekday(t.solar[0], lng));
                long[] rahu = NazhigaiTime.rahu(t.solar, lng);
                assertEquals(row, Long.parseLong(f[8]), Math.round(rahu[0] / 1000.0));
                assertEquals(row, Long.parseLong(f[9]), Math.round(rahu[1] / 1000.0));
                assertArrayEquals(row, new int[] {Integer.parseInt(f[10]), Integer.parseInt(f[11])}, NazhigaiTime.tamilDate(t.solar, lat, lng, months));
                assertEquals(row, Long.parseLong(f[12]), t.end);
            }
        }
        assertEquals(2400, checked);
    }

    @Test
    public void fixedDay() {
        NazhigaiTime t = NazhigaiTime.at(clock(23, 23), false, 0, 0);
        assertEquals(43, t.nazhigai());
        assertEquals("இரவு இரண்டாம் ஜாமம்", t.jaamamName());
        assertEquals("௪௩", NazhigaiTime.digits(43, true));
        assertEquals(clock(23, 36), t.until());
        assertEquals(clock(24, 0), t.jaamamUntil());
        assertEquals(clock(26, 0), t.pozhuthuUntil());
    }

    @Test
    public void everyBoundaryMovesOn() {
        for (boolean sunrise : new boolean[] {false, true}) {
            long now = clock(6, 0), stop = now + 400 * NazhigaiTime.CIVIL_DAY;
            for (int bells = 0; now < stop; bells++) {
                NazhigaiTime t = NazhigaiTime.at(now, sunrise, 13.08, 80.27);
                for (long next : new long[] {t.until(), t.jaamamUntil(), t.pozhuthuUntil()}) assertTrue(next > now && next <= t.end);
                NazhigaiTime after = NazhigaiTime.at(t.jaamamUntil(), sunrise, 13.08, 80.27);
                assertEquals(t.jaamamUntil() == t.end ? 0 : t.jaamam + 1, after.jaamam);
                after = NazhigaiTime.at(t.pozhuthuUntil(), sunrise, 13.08, 80.27);
                assertEquals(t.pozhuthuUntil() == t.end ? 0 : t.pozhuthu + 1, after.pozhuthu);
                after = NazhigaiTime.at(t.until(), sunrise, 13.08, 80.27);
                assertEquals(t.until() == t.end ? 0 : t.nazhigai() + 1, after.nazhigai());
                now = t.until();
            }
        }
    }

    @Test
    public void nextRahuIsNeverOver() {
        for (long now = clock(0, 0), stop = now + 20 * NazhigaiTime.CIVIL_DAY; now < stop; now += 7 * 60_000) {
            long[] next = NazhigaiTime.nextRahu(now, 13.08, 80.27);
            assertTrue(next[1] > now && next[0] - now < 36 * NazhigaiTime.HOUR);
            assertTrue(next[1] - next[0] > 80 * 60_000 && next[1] - next[0] < 100 * 60_000);
        }
    }

    private static long clock(int hour, int minute) {
        Calendar c = Calendar.getInstance();
        c.clear();
        c.set(2026, Calendar.DECEMBER, 28, hour, minute, 0);
        return c.getTimeInMillis();
    }
}
