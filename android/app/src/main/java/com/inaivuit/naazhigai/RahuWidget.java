package com.inaivuit.naazhigai;

import android.content.Context;
import android.text.format.DateFormat;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.Date;

/** Home-screen widget: the ராகு காலம் now, or the next one. */
public class RahuWidget extends Widget {
    @Override
    long until(Settings s, NazhigaiTime t) {
        long[] next = s.nextRahu(t.now);
        long change = next == null ? t.end : t.now < next[0] ? next[0] : next[1];
        return Math.min(change, midnight(t.now)); // "tomorrow" becomes "today" at midnight
    }

    @Override
    RemoteViews draw(Context context, Settings s, NazhigaiTime t) {
        long[] next = s.nextRahu(t.now);
        java.text.DateFormat clock = DateFormat.getTimeFormat(context);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.rahu_widget);
        v.setTextViewText(R.id.main, next == null ? "–" : clock.format(new Date(next[0])) + " – " + clock.format(new Date(next[1])));
        v.setTextViewText(R.id.sub, next == null ? "" : t.now >= next[0] ? "இப்போது நடக்கிறது" : next[0] < midnight(t.now) ? "இன்று" : "நாளை");
        return v;
    }

    private static long midnight(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        c.add(Calendar.DAY_OF_MONTH, 1);
        return c.getTimeInMillis();
    }
}
