package com.inaivuit.naazhigai;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import java.util.List;

/** What the home-screen widgets share: when they are drawn again, and that a tap opens the clock. */
abstract class Widget extends AppWidgetProvider {
    static List<Widget> all() { return List.of(new ClockWidget(), new SmallWidget(), new DateWidget(), new RahuWidget()); }

    abstract RemoteViews draw(Context context, Settings s, NazhigaiTime t);
    /** When the picture will next be out of date. */
    abstract long until(Settings s, NazhigaiTime t);

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_TIME_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) refresh(context);
        else super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        long now = System.currentTimeMillis();
        Settings s = new Settings(context);
        NazhigaiTime t = s.at(now);
        RemoteViews v = draw(context, s, t);
        v.setOnClickPendingIntent(R.id.widget, PendingIntent.getActivity(context, 0,
                new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        manager.updateAppWidget(ids, v);
        // RTC (not RTC_WAKEUP): never wakes a sleeping phone, runs as soon as it is next used.
        context.getSystemService(AlarmManager.class).set(AlarmManager.RTC, Math.max(until(s, t), now + 60_000) + 500, update(context));
    }

    @Override
    public void onDisabled(Context context) {
        context.getSystemService(AlarmManager.class).cancel(update(context));
    }

    private void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, getClass()));
        if (ids.length > 0) onUpdate(context, manager, ids);
    }

    static void refreshAll(Context context) {
        for (Widget w : all()) w.refresh(context);
    }

    private PendingIntent update(Context context) {
        int[] ids = AppWidgetManager.getInstance(context).getAppWidgetIds(new ComponentName(context, getClass()));
        Intent i = new Intent(context, getClass()).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        return PendingIntent.getBroadcast(context, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
