package com.inaivuit.naazhigai;

import static org.junit.Assert.*;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Inflates the real widget the way a home screen does, and saves a picture of it. */
@RunWith(AndroidJUnit4.class)
public class WidgetTest {
    @Test
    public void draws() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        NazhigaiTime t = ClockWidget.current(context, System.currentTimeMillis());
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            View v = ClockWidget.views(context, t).apply(context, new FrameLayout(context));
            float dp = context.getResources().getDisplayMetrics().density;
            int w = (int) (300 * dp), h = (int) (120 * dp);
            v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
            v.layout(0, 0, w, h);
            TextView name = v.findViewById(R.id.nazhigai);
            assertTrue(name.getText().toString().endsWith("நாழிகை"));
            Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            v.draw(new Canvas(b));
            try (FileOutputStream out = new FileOutputStream(new File(context.getExternalFilesDir(null), "widget.png"))) {
                b.compress(Bitmap.CompressFormat.PNG, 100, out);
            } catch (java.io.IOException e) { throw new AssertionError(e); }
        });
    }
}
