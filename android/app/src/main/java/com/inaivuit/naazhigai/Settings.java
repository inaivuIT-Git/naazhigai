package com.inaivuit.naazhigai;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import org.json.JSONException;
import org.json.JSONObject;

/** The choices made on the clock page (settings.js), as the widgets, reminders and wallpaper need them. */
final class Settings {
    private static final String FILE = "settings";
    private static long[] months;
    private final Context context;
    final boolean sunrise, tamil, nightMute, wallWords;
    final double lat, lng;
    /** off, nazhigai or jaamam. */
    final String bell;
    /** mani, sangu or parai. */
    final String sound;
    /** Minutes of warning before ராகு காலம்; 0 for none. */
    final int alert;

    Settings(Context context) {
        this.context = context;
        SharedPreferences p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE);
        sunrise = p.getBoolean("sunrise", false);
        tamil = p.getBoolean("tamil", true);
        nightMute = p.getBoolean("nightmute", true);
        wallWords = p.getBoolean("wallwords", true);
        lat = p.getFloat("lat", 13.08f);
        lng = p.getFloat("lng", 80.27f);
        bell = p.getString("bell", "off");
        sound = p.getString("sound", "mani");
        alert = p.getInt("alert", 0);
    }

    /** Keeps what the page sent. */
    static void save(Context context, String json) throws JSONException {
        JSONObject s = new JSONObject(json);
        String alert = s.optString("alert");
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit()
                .putBoolean("sunrise", "sunrise".equals(s.getString("start")))
                .putBoolean("tamil", "tamil".equals(s.getString("digits")))
                .putBoolean("nightmute", s.optBoolean("nightmute", true))
                .putBoolean("wallwords", s.optBoolean("wallwords", true))
                .putFloat("lat", (float) s.getDouble("lat")).putFloat("lng", (float) s.getDouble("lng"))
                .putString("bell", s.optString("bell", "off")).putString("sound", s.optString("sound", "mani"))
                .putInt("alert", alert.equals("half") ? 12 : alert.equals("one") ? 24 : 0).commit();
    }

    NazhigaiTime at(long now) { return NazhigaiTime.at(now, sunrise, lat, lng); }
    long[] nextRahu(long now) { return NazhigaiTime.nextRahu(now, lat, lng); }
    String digits(long n) { return NazhigaiTime.digits(n, tamil); }

    /** "மார்கழி ௧௬", or null when it is not known. */
    String tamilDate(NazhigaiTime t) {
        int[] d = NazhigaiTime.tamilDate(t.solar, lat, lng, months(context));
        return d == null ? null : NazhigaiTime.MONTHS[d[0]] + " " + digits(d[1]);
    }

    private static synchronized long[] months(Context context) {
        if (months == null) {
            try (BufferedReader in = new BufferedReader(new InputStreamReader(context.getResources().openRawResource(R.raw.months)))) {
                months = in.lines().mapToLong(Long::parseLong).toArray();
            } catch (IOException e) { throw new IllegalStateException(e); }
        }
        return months;
    }
}
