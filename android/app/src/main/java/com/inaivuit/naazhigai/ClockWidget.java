package com.inaivuit.naazhigai;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.widget.RemoteViews;
import java.text.DateFormat;
import java.util.Date;

/** Home-screen widget: the day dial, the current நாழிகை and ஜாமம், and the clock times it covers. */
public class ClockWidget extends AppWidgetProvider {
    static final String PREFS = "settings";
    private static final int[][] SKY = { // நாழிகை since sunrise, colour: the web app's வானம் palette
        {0, 0xf08a4b}, {5, 0xf7c65b}, {15, 0xfbe9a6}, {25, 0xf5b955}, {30, 0xdb5a3c},
        {35, 0x7a3b6b}, {45, 0x28306a}, {55, 0x4a5a9c}, {60, 0xf08a4b}};

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_TIME_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) refresh(context);
        else super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        long now = System.currentTimeMillis();
        NazhigaiTime t = current(context, now);
        manager.updateAppWidget(ids, views(context, t));
        // Next change. RTC (not RTC_WAKEUP): never wakes a sleeping phone, runs as soon as it is next used.
        context.getSystemService(AlarmManager.class).set(AlarmManager.RTC, Math.max(t.until(), now + 60_000) + 500, update(context));
    }

    @Override
    public void onDisabled(Context context) {
        context.getSystemService(AlarmManager.class).cancel(update(context));
    }

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ClockWidget.class));
        if (ids.length > 0) new ClockWidget().onUpdate(context, manager, ids);
    }

    private static PendingIntent update(Context context) {
        int[] ids = AppWidgetManager.getInstance(context).getAppWidgetIds(new ComponentName(context, ClockWidget.class));
        Intent i = new Intent(context, ClockWidget.class).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        return PendingIntent.getBroadcast(context, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static NazhigaiTime current(Context context, long now) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return NazhigaiTime.at(now, p.getBoolean("sunrise", false), p.getFloat("lat", 13.08f), p.getFloat("lng", 80.27f));
    }

    static RemoteViews views(Context context, NazhigaiTime t) {
        boolean tamil = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("tamil", true);
        DateFormat clock = android.text.format.DateFormat.getTimeFormat(context);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.clock_widget);
        v.setImageViewBitmap(R.id.dial, dial(t));
        v.setTextViewText(R.id.nazhigai, NazhigaiTime.digits(t.nazhigai(), tamil) + " நாழிகை");
        v.setTextViewText(R.id.jaamam, t.jaamamName());
        v.setTextViewText(R.id.range, clock.format(new Date(t.from())) + " – " + clock.format(new Date(t.until())));
        v.setOnClickPendingIntent(R.id.widget, PendingIntent.getActivity(context, 0,
                new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        return v;
    }

    /** Sixty slices: past ones bright, the current one outlined, with a hand pointing at it. */
    private static Bitmap dial(NazhigaiTime t) {
        int size = 360;
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bitmap);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        RectF box = new RectF(8, 8, size - 8, size - 8);
        float mid = size / 2f;
        for (int i = 0; i < 60; i++) {
            p.setColor(sky(i + 0.5f));
            p.setAlpha(i <= t.nazhigai() ? 255 : 75);
            c.drawArc(box, i * 6 - 90 + 0.4f, 5.2f, true, p);
        }
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(5);
        p.setColor(Color.WHITE);
        c.drawArc(box, t.nazhigai() * 6 - 90, 6, true, p);
        p.setStyle(Paint.Style.FILL);
        p.setColor(0xFF10162E);
        c.drawCircle(mid, mid, 74, p);
        p.setColor(0xFFF2EFE4);
        c.save();
        c.rotate((float) (t.total * 6), mid, mid);
        Path hand = new Path();
        hand.moveTo(mid - 9, mid + 16);
        hand.lineTo(mid, mid - 128);
        hand.lineTo(mid + 9, mid + 16);
        hand.close();
        c.drawPath(hand, p);
        c.restore();
        c.drawCircle(mid, mid, 13, p);
        return bitmap;
    }

    private static int sky(float n) {
        int i = 1;
        while (SKY[i][0] <= n) i++;
        float f = (n - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]);
        int a = SKY[i - 1][1], b = SKY[i][1];
        return Color.rgb(mix(a >> 16, b >> 16, f), mix(a >> 8, b >> 8, f), mix(a, b, f));
    }

    private static int mix(int a, int b, float f) {
        return Math.round((a & 255) * (1 - f) + (b & 255) * f);
    }
}
