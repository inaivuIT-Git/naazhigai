package com.inaivuit.naazhigai;

import android.animation.ValueAnimator;
import android.graphics.Canvas;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;

/** The ஐந்திணை live wallpaper. Draws only while it can be seen. */
public class Wallpaper extends WallpaperService {
    @Override
    public Engine onCreateEngine() { return new Scene(); }

    private final class Scene extends Engine {
        private static final long FRAME = 66;
        private final Handler handler = new Handler(Looper.getMainLooper());
        private final Runnable draw = this::draw;
        private final Scenery scenery = new Scenery(Wallpaper.this);
        private boolean visible;

        @Override
        public void onVisibilityChanged(boolean now) {
            visible = now;
            handler.removeCallbacks(draw);
            if (now) draw();
        }

        @Override
        public void onSurfaceRedrawNeeded(SurfaceHolder holder) { draw(); }

        @Override
        public void onSurfaceDestroyed(SurfaceHolder holder) {
            visible = false;
            handler.removeCallbacks(draw);
            super.onSurfaceDestroyed(holder);
        }

        private void draw() {
            handler.removeCallbacks(draw);
            // With animations turned off on the phone, nothing drifts: only the minute changes the picture.
            boolean moving = Build.VERSION.SDK_INT < 26 || ValueAnimator.areAnimatorsEnabled();
            SurfaceHolder holder = getSurfaceHolder();
            Canvas c = null;
            try {
                c = Build.VERSION.SDK_INT >= 26 ? holder.lockHardwareCanvas() : holder.lockCanvas();
                if (c != null) paint(c, moving ? (SystemClock.elapsedRealtime() % 7_200_000) / 1000f : 20);
            } finally {
                if (c != null) holder.unlockCanvasAndPost(c);
            }
            if (visible) handler.postDelayed(draw, moving ? FRAME : 60_000 - System.currentTimeMillis() % 60_000);
        }

        private void paint(Canvas c, float seconds) {
            Settings s = new Settings(Wallpaper.this);
            NazhigaiTime t = s.at(System.currentTimeMillis());
            scenery.paint(c, c.getWidth(), c.getHeight(), t, s.wallWords ? s.digits(t.nazhigai()) + " நாழிகை" : null,
                    NazhigaiTime.POZHUTHU[t.pozhuthu] + " · " + scenery.thinai(t), seconds);
        }
    }
}
