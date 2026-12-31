package com.inaivuit.naazhigai;

import android.content.Context;
import android.widget.RemoteViews;

/** Home-screen widget: today's Tamil date. */
public class DateWidget extends Widget {
    @Override
    long until(Settings s, NazhigaiTime t) { return t.end; }

    @Override
    RemoteViews draw(Context context, Settings s, NazhigaiTime t) {
        String date = s.tamilDate(t);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.date_widget);
        v.setTextViewText(R.id.main, date == null ? "–" : date);
        v.setTextViewText(R.id.sub, t.solar == null ? "" : NazhigaiTime.WEEKDAYS[NazhigaiTime.weekday(t.solar[0], s.lng)]);
        return v;
    }
}
