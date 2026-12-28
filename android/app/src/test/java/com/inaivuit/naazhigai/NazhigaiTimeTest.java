package com.inaivuit.naazhigai;

import static org.junit.Assert.*;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.Calendar;
import org.junit.Test;

public class NazhigaiTimeTest {
    @Test
    public void agreesWithTheWebClock() throws Exception {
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
            }
        }
        assertEquals(2400, checked);
    }

    @Test
    public void fixedDay() {
        Calendar c = Calendar.getInstance();
        c.set(2026, Calendar.DECEMBER, 28, 23, 23, 0);
        NazhigaiTime t = NazhigaiTime.at(c.getTimeInMillis(), false, 0, 0);
        assertEquals(43, t.nazhigai());
        assertEquals("இரவு இரண்டாம் ஜாமம்", t.jaamamName());
        assertEquals("௪௩", NazhigaiTime.digits(43, true));
    }
}
