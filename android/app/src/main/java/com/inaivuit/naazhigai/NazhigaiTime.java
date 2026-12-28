package com.inaivuit.naazhigai;

import java.util.Calendar;

/** The widget's copy of the maths in nazhigai.js. Checked against it by NazhigaiTimeTest. */
final class NazhigaiTime {
    static final long NAZHIGAI = 24 * 60_000L;
    static final long DAY = 60 * NAZHIGAI;
    private static final String[] NTH = {"முதல்", "இரண்டாம்", "மூன்றாம்", "நான்காம்"};

    final long start;
    /** நாழிகை since the day began, 0 to just under 60. */
    final double total;
    /** Sunset, in நாழிகை since the day began. */
    final double sunset;
    /** 0–7. */
    final int jaamam;

    private NazhigaiTime(long now, long start, double sunset) {
        this.start = start;
        this.sunset = sunset;
        long ms = Math.min(Math.max(now - start, 0), DAY - 1);
        total = (double) ms / NAZHIGAI;
        jaamam = total < sunset ? (int) (total / (sunset / 4))
                : 4 + Math.min(3, (int) ((total - sunset) / ((60 - sunset) / 4)));
    }

    int nazhigai() { return (int) total; }
    long from() { return start + nazhigai() * NAZHIGAI; }
    long until() { return from() + NAZHIGAI; }
    String jaamamName() { return (jaamam < 4 ? "பகல் " : "இரவு ") + NTH[jaamam % 4] + " ஜாமம்"; }

    static NazhigaiTime at(long now, boolean fromSunrise, double lat, double lng) {
        if (fromSunrise) {
            long[] sun = solarDay(now, lat, lng);
            if (sun != null) return new NazhigaiTime(now, sun[0], (double) (sun[1] - sun[0]) / NAZHIGAI);
        }
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, 6);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() > now) c.add(Calendar.DAY_OF_MONTH, -1);
        return new NazhigaiTime(now, c.getTimeInMillis(), 30);
    }

    /** {sunrise, sunset} of the sunrise-to-sunrise day around now, or null in polar day or night. */
    static long[] solarDay(long now, double lat, double lng) {
        long n = (long) Math.floor(now / 86_400_000.0 + 2440587.5 - 2451545 + 0.5);
        for (long d = n + 1; d >= n - 2; d--) {
            long[] sun = sunForDay(d, lat, lng);
            if (sun == null || sun[0] > now) continue;
            long[] next = sunForDay(d + 1, lat, lng);
            return next != null && next[0] > now ? sun : null;
        }
        return null;
    }

    private static long[] sunForDay(long n, double lat, double lng) {
        double rad = Math.PI / 180;
        double noon = n + 0.0009 - lng / 360;
        double m = (357.5291 + 0.98560028 * noon) * rad;
        double c = 1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m);
        double l = m + (c + 180 + 102.9372) * rad;
        double transit = noon + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * l);
        double dec = Math.asin(Math.sin(l) * Math.sin(23.44 * rad));
        double cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec))
                / (Math.cos(lat * rad) * Math.cos(dec));
        if (Math.abs(cosH) > 1) return null;
        double half = Math.acos(cosH) / (2 * Math.PI);
        return new long[] {minute(transit - half), minute(transit + half)};
    }

    private static long minute(double day) {
        return (long) Math.floor((2451545 + day - 2440587.5) * 1440) * 60_000L;
    }

    static String digits(int n, boolean tamil) {
        String s = Integer.toString(n);
        if (!tamil) return s;
        StringBuilder b = new StringBuilder();
        for (char ch : s.toCharArray()) b.append((char) (0x0BE6 + ch - '0'));
        return b.toString();
    }
}
