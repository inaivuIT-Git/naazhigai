package com.inaivuit.naazhigai;

import java.util.Calendar;

/** The app's native copy of the maths in nazhigai.js and panchang.js. Checked against them by NazhigaiTimeTest. */
final class NazhigaiTime {
    static final long NAZHIGAI = 24 * 60_000L;
    static final long HOUR = 3_600_000L;
    static final long CIVIL_DAY = 24 * HOUR;
    static final long DAY = 60 * NAZHIGAI;
    private static final String[] NTH = {"முதல்", "இரண்டாம்", "மூன்றாம்", "நான்காம்"};
    static final String[] POZHUTHU = {"காலை", "நண்பகல்", "எற்பாடு", "மாலை", "யாமம்", "வைகறை"};
    static final String[] WEEKDAYS = {"ஞாயிறு", "திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி"};
    static final String[] MONTHS = {"சித்திரை", "வைகாசி", "ஆனி", "ஆடி", "ஆவணி", "புரட்டாசி", "ஐப்பசி", "கார்த்திகை",
        "மார்கழி", "தை", "மாசி", "பங்குனி"};
    /** Which eighth of the daytime is ராகு காலம், Sunday first. */
    private static final int[] RAHU = {8, 2, 7, 5, 6, 4, 3};

    final long now;
    final long start;
    /** When the next day begins. */
    final long end;
    /** {sunrise, sunset, next sunrise} of this day, or null where the sun does not rise or set. */
    final long[] solar;
    /** நாழிகை since the day began, 0 to just under 60. */
    final double total;
    /** Sunset, in நாழிகை since the day began. */
    final double sunset;
    /** 0–7. */
    final int jaamam;
    /** 0–5, as in POZHUTHU. */
    final int pozhuthu;

    private NazhigaiTime(long now, long start, long end, double sunset, long[] solar) {
        this.now = now;
        this.start = start;
        this.end = end;
        this.sunset = sunset;
        this.solar = solar;
        long ms = Math.min(Math.max(now - start, 0), DAY - 1);
        total = (double) ms / NAZHIGAI;
        jaamam = nth(4);
        pozhuthu = nth(3);
    }

    int nazhigai() { return (int) total; }
    long from() { return start + nazhigai() * NAZHIGAI; }
    /**
     * When this நாழிகை ends. The last one runs on to the next day's start: a minute or two either way by the sun, and an
     * hour on the days when clocks change, which also cut a day short.
     */
    long until() { return nazhigai() == 59 ? end : Math.min(end, from() + NAZHIGAI); }
    /** When this ஜாமம் ends. */
    long jaamamUntil() { return jaamam == 7 ? end : at(bound(jaamam + 1, 4)); }
    /** When this சிறுபொழுது ends. */
    long pozhuthuUntil() { return pozhuthu == 5 ? end : at(bound(pozhuthu + 1, 3)); }
    /** How much of the daytime, or of the night, has passed: 0–1. */
    double part() { return total < sunset ? total / sunset : (total - sunset) / (60 - sunset); }
    boolean day() { return total < sunset; }
    String jaamamName() { return (jaamam < 4 ? "பகல் " : "இரவு ") + NTH[jaamam % 4] + " ஜாமம்"; }

    /** Which of the `parts` of the daytime, or after them of the night, it is. The hair keeps rounding from holding back a new one. */
    private int nth(int parts) { return (day() ? 0 : parts) + Math.min(parts - 1, (int) (part() * parts + 1e-9)); }
    private double bound(int i, int parts) {
        return i <= parts ? sunset * i / parts : sunset + (60 - sunset) * (i - parts) / parts;
    }
    private long at(double nazhigai) { return Math.min(end, start + (long) Math.ceil(nazhigai * NAZHIGAI)); }

    static NazhigaiTime at(long now, boolean fromSunrise, double lat, double lng) {
        if (fromSunrise) {
            long[] sun = solarDay(now, lat, lng);
            if (sun != null) return new NazhigaiTime(now, sun[0], sun[2], (double) (sun[1] - sun[0]) / NAZHIGAI, sun);
        }
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, 6);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() > now) c.add(Calendar.DAY_OF_MONTH, -1);
        long start = c.getTimeInMillis();
        c.add(Calendar.DAY_OF_MONTH, 1);
        return new NazhigaiTime(now, start, c.getTimeInMillis(), 30, solarDay(start + 6 * HOUR, lat, lng));
    }

    /** After sunset and before sunrise. Where the sun does not set or rise, 6 PM to 6 AM. */
    static boolean isNight(long now, double lat, double lng) {
        long[] sun = solarDay(now, lat, lng);
        if (sun != null) return now >= sun[1];
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        int hour = c.get(Calendar.HOUR_OF_DAY);
        return hour < 6 || hour >= 18;
    }

    /** Weekday of the day that began at this sunrise, by the sun at that longitude. 0 = Sunday. */
    static int weekday(long sunrise, double lng) {
        return (int) Math.floorMod(dayNumber(sunrise, lng) + 4, 7L); // 1 January 1970 was a Thursday
    }

    /** {start, end} of ராகு காலம் on the day of `solar`. */
    static long[] rahu(long[] solar, double lng) {
        double part = (solar[1] - solar[0]) / 8.0;
        int nth = RAHU[weekday(solar[0], lng)];
        return new long[] {Math.round(solar[0] + (nth - 1) * part), Math.round(solar[0] + nth * part)};
    }

    /** The ராகு காலம் going on at `now`, or else the next one. Null where the sun does not rise or set. */
    static long[] nextRahu(long now, double lat, double lng) {
        long[] sun = solarDay(now, lat, lng);
        if (sun == null) return null;
        long[] today = rahu(sun, lng);
        if (now < today[1]) return today;
        long[] tomorrow = solarDay(sun[2] + 2 * HOUR, lat, lng);
        return tomorrow == null ? null : rahu(tomorrow, lng);
    }

    /**
     * {month 0–11, day} in the Tamil calendar. `entered` holds the seconds at which the Sun enters each month, from
     * சித்திரை 2020 on (res/raw/months.txt). A month starts that day if it happens before sunset, otherwise the next.
     * Null outside those years.
     */
    static int[] tamilDate(long[] solar, double lat, double lng, long[] entered) {
        if (solar == null || solar[1] < entered[0] * 1000 || solar[1] > entered[entered.length - 1] * 1000) return null;
        int i = 0;
        while (entered[i + 1] * 1000 <= solar[1]) i++;
        long at = entered[i] * 1000, first = dayNumber(at, lng);
        long[] that = solarDay(first * CIVIL_DAY + 12 * HOUR - Math.round(lng / 15 * HOUR), lat, lng);
        if (that != null && at > that[1]) first++;
        return new int[] {i % 12, (int) (dayNumber(solar[1], lng) - first + 1)};
    }

    private static long dayNumber(long ms, double lng) { return (long) Math.floor((ms + lng / 15 * HOUR) / CIVIL_DAY); }

    /** {sunrise, sunset, next sunrise} of the sunrise-to-sunrise day around now, or null in polar day or night. */
    static long[] solarDay(long now, double lat, double lng) {
        long n = (long) Math.floor(now / 86_400_000.0 + 2440587.5 - 2451545 + 0.5);
        for (long d = n + 1; d >= n - 2; d--) {
            long[] sun = sunForDay(d, lat, lng);
            if (sun == null || sun[0] > now) continue;
            long[] next = sunForDay(d + 1, lat, lng);
            return next != null && next[0] > now ? new long[] {sun[0], sun[1], next[0]} : null;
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

    static String digits(long n, boolean tamil) {
        String s = Long.toString(n);
        if (!tamil) return s;
        StringBuilder b = new StringBuilder();
        for (char ch : s.toCharArray()) b.append((char) (0x0BE6 + ch - '0'));
        return b.toString();
    }
}
