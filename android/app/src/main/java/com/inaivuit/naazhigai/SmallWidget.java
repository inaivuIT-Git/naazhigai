package com.inaivuit.naazhigai;

import android.content.Context;
import android.widget.RemoteViews;

/** Home-screen widget: just the dial and the நாழிகை. */
public class SmallWidget extends Widget {
    @Override
    long until(Settings s, NazhigaiTime t) { return t.until(); }

    @Override
    RemoteViews draw(Context context, Settings s, NazhigaiTime t) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.small_widget);
        v.setImageViewBitmap(R.id.dial, ClockWidget.dial(t));
        v.setTextViewText(R.id.nazhigai, s.digits(t.nazhigai()) + " நாழிகை");
        return v;
    }
}
