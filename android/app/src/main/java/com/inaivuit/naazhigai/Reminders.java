package com.inaivuit.naazhigai;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.text.format.DateFormat;
import androidx.core.app.NotificationCompat;
import java.util.Date;

/**
 * The bell and the ராகு காலம் warning, which work while the app is closed. Each is one alarm at a time: when it goes
 * off it shows a notification, whose channel carries the sound, and sets the next. So the phone's own silent mode,
 * Do Not Disturb and notification volume all apply.
 */
public class Reminders extends BroadcastReceiver {
    static final String BELL = "bell", RAHU = "rahu";
    private static final String AT = "at";
    private static final long LATE = 5 * 60_000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        long now = System.currentTimeMillis(), due = intent.getLongExtra(AT, now);
        // Anything else is the phone starting, its clock changing, an app update or a new permission: only set again.
        if (BELL.equals(intent.getAction()) && now - due < LATE) bell(context, due);
        if (RAHU.equals(intent.getAction())) rahu(context, now);
        schedule(context);
    }

    /** Sets both alarms from the current settings, replacing any already set. */
    static void schedule(Context context) {
        Settings s = new Settings(context);
        long now = System.currentTimeMillis();
        set(context, BELL, nextBell(s, now));
        set(context, RAHU, nextWarning(s, now));
    }

    /** The next time the bell should sound after `now`, or 0 for never. */
    static long nextBell(Settings s, long now) {
        if (s.bell.equals("off")) return 0;
        long at = now;
        for (int i = 0; i < 130; i++) { // at most two days of நாழிகை, for places with a very long night
            NazhigaiTime t = s.at(at);
            at = Math.max(s.bell.equals("jaamam") ? t.jaamamUntil() : t.until(), at + 1000);
            if (!s.nightMute || !NazhigaiTime.isNight(at, s.lat, s.lng)) return at;
        }
        return 0;
    }

    static long nextWarning(Settings s, long now) {
        if (s.alert == 0) return 0;
        long before = s.alert * 60_000L;
        long[] next = s.nextRahu(now);
        if (next != null && next[0] - before <= now) next = s.nextRahu(next[1] + 1000);
        return next == null ? 0 : next[0] - before;
    }

    private static void set(Context context, String what, long at) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent go = PendingIntent.getBroadcast(context, 0, new Intent(context, Reminders.class).setAction(what).putExtra(AT, at),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (at == 0) alarms.cancel(go);
        else if (exact(context)) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, go);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, go); // may be some minutes late
    }

    /** Whether the phone lets this app ring at the exact minute. */
    static boolean exact(Context context) {
        return Build.VERSION.SDK_INT < 31 || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    static void bell(Context context, long at) {
        Settings s = new Settings(context);
        NazhigaiTime t = s.at(at);
        String name = switch (s.sound) { case "sangu" -> "சங்கு"; case "parai" -> "பறை"; default -> "மணி"; };
        Uri sound = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/raw/" + s.sound);
        // A channel's sound cannot be changed later, so each sound has a channel of its own.
        show(context, 1, "bell-" + s.sound, "நாழிகை: " + name, sound,
                s.digits(t.nazhigai()) + " நாழிகை", t.jaamamName(), 2 * 60_000L);
    }

    static void rahu(Context context, long now) {
        long[] next = new Settings(context).nextRahu(now);
        if (next == null) return;
        long minutes = (next[0] - now + 59_999) / 60_000;
        if (minutes > 60) return; // the alarm came so late that this one is over
        java.text.DateFormat clock = DateFormat.getTimeFormat(context);
        show(context, 2, RAHU, "ராகு காலம்", null,
                minutes > 0 ? "ராகு காலம் இன்னும் " + new Settings(context).digits(minutes) + " நிமிடத்தில்" : "ராகு காலம் தொடங்கியது",
                clock.format(new Date(next[0])) + " – " + clock.format(new Date(next[1])), next[1] - now);
    }

    private static void show(Context context, int id, String channel, String channelName, Uri sound, String title, String text, long stay) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationCompat.Builder b = new NotificationCompat.Builder(context, channel)
                .setSmallIcon(R.drawable.ic_reminder).setContentTitle(title).setContentText(text)
                .setCategory(NotificationCompat.CATEGORY_REMINDER).setAutoCancel(true).setTimeoutAfter(stay)
                .setContentIntent(PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(channel, channelName, NotificationManager.IMPORTANCE_DEFAULT);
            if (sound != null) c.setSound(sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            manager.createNotificationChannel(c);
        } else if (sound != null) b.setSound(sound);
        else b.setDefaults(Notification.DEFAULT_SOUND);
        manager.notify(id, b.build());
    }
}
