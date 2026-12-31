package com.inaivuit.naazhigai;

import static org.junit.Assert.*;

import android.Manifest;
import android.app.Instrumentation;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.WallpaperManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.media.MediaPlayer;
import android.service.notification.StatusBarNotification;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Runs the native parts on a real Android, saving pictures of what they draw. */
@RunWith(AndroidJUnit4.class)
public class PhoneTest {
    private final Instrumentation test = InstrumentationRegistry.getInstrumentation();
    private final Context context = test.getTargetContext();

    @Before
    public void allow() throws Exception {
        test.getUiAutomation().grantRuntimePermission(context.getPackageName(), Manifest.permission.POST_NOTIFICATIONS);
        choose("nazhigai", "parai", "half", false);
    }

    private void choose(String bell, String sound, String alert, boolean mute) throws Exception {
        Settings.save(context, "{\"start\":\"sunrise\",\"digits\":\"tamil\",\"lat\":13.08,\"lng\":80.27,\"bell\":\"" + bell
                + "\",\"sound\":\"" + sound + "\",\"alert\":\"" + alert + "\",\"nightmute\":" + mute + "}");
    }

    @Test
    public void widgetsDraw() {
        Settings s = new Settings(context);
        NazhigaiTime t = s.at(System.currentTimeMillis());
        int[][] sizes = {{300, 120}, {150, 150}, {200, 90}, {220, 90}};
        test.runOnMainSync(() -> {
            float dp = context.getResources().getDisplayMetrics().density;
            for (int i = 0; i < sizes.length; i++) {
                Widget w = Widget.all().get(i);
                assertTrue(w.until(s, t) > t.now);
                View v = w.draw(context, s, t).apply(context, new FrameLayout(context));
                int width = (int) (sizes[i][0] * dp), height = (int) (sizes[i][1] * dp);
                v.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY));
                v.layout(0, 0, width, height);
                TextView main = v.findViewById(i < 2 ? R.id.nazhigai : R.id.main);
                assertTrue(main.getText().length() > 3);
                assertEquals("cut short: " + main.getText(), 0, main.getLayout().getEllipsisCount(0));
                assertTrue("too wide: " + main.getText(), main.getLayout().getLineWidth(0) <= main.getWidth());
                Bitmap b = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                v.draw(new Canvas(b));
                save(b, "widget" + i);
            }
        });
    }

    @Test
    public void wallpaperDraws() {
        Scenery scenery = new Scenery(context);
        long day = NazhigaiTime.solarDay(System.currentTimeMillis(), 13.08, 80.27)[0];
        Bitmap sheet = Bitmap.createBitmap(6 * 360, 800, Bitmap.Config.ARGB_8888);
        for (int i = 0; i < 6; i++) {
            NazhigaiTime t = NazhigaiTime.at(day + (2 + 4 * i) * NazhigaiTime.HOUR, true, 13.08, 80.27);
            assertEquals(i, t.pozhuthu);
            Canvas c = new Canvas(sheet);
            c.translate(i * 360, 0);
            c.clipRect(0, 0, 360, 800);
            scenery.paint(c, 360, 800, t, NazhigaiTime.digits(t.nazhigai(), true) + " நாழிகை", NazhigaiTime.POZHUTHU[i] + " · " + scenery.thinai(t), 12.5f);
        }
        save(sheet, "scenes");
        // A tablet on its side, a few minutes before மாலை, when two scenes are fading.
        NazhigaiTime t = NazhigaiTime.at(day, true, 13.08, 80.27);
        NazhigaiTime dusk = NazhigaiTime.at(t.solar[1] - 4 * 60_000, true, 13.08, 80.27);
        Bitmap wide = Bitmap.createBitmap(1280, 800, Bitmap.Config.ARGB_8888);
        long start = System.nanoTime();
        scenery.paint(new Canvas(wide), 1280, 800, dusk, null, "", 3);
        long first = System.nanoTime() - start;
        start = System.nanoTime();
        for (int i = 0; i < 20; i++) scenery.paint(new Canvas(wide), 1280, 800, dusk, null, "", i);
        System.out.println("scene ms " + first / 1_000_000 + ", frame ms " + (System.nanoTime() - start) / 20_000_000);
        save(wide, "wide");
    }

    @Test
    public void everySoundPlays() {
        for (int id : new int[] {R.raw.mani, R.raw.sangu, R.raw.parai}) {
            MediaPlayer p = MediaPlayer.create(context, id);
            assertNotNull(p);
            assertTrue(p.getDuration() > 2000 && p.getDuration() < 6000);
            p.release();
        }
    }

    @Test
    public void bellAndWarningTimes() throws Exception {
        long day = NazhigaiTime.solarDay(System.currentTimeMillis(), 13.08, 80.27)[0];
        Settings s = new Settings(context);
        assertEquals(day + NazhigaiTime.NAZHIGAI, Reminders.nextBell(s, day + 1000));
        for (int h = 0; h < 48; h++) {
            long now = day + h * NazhigaiTime.HOUR, warn = Reminders.nextWarning(s, now);
            assertTrue(warn > now);
            assertEquals(warn + 12 * 60_000, s.nextRahu(warn)[0]);
        }
        choose("jaamam", "sangu", "off", true);
        Settings quiet = new Settings(context);
        assertEquals(0, Reminders.nextWarning(quiet, day));
        for (long now = day; now < day + 2 * NazhigaiTime.CIVIL_DAY; now += 25 * 60_000) {
            long next = Reminders.nextBell(quiet, now);
            assertTrue(next > now && !NazhigaiTime.isNight(next, 13.08, 80.27));
        }
        choose("off", "mani", "off", true);
        assertEquals(0, Reminders.nextBell(new Settings(context), day));
    }

    @Test
    public void bellAndWarningShow() throws Exception {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        long now = System.currentTimeMillis();
        Reminders.bell(context, now);
        Reminders.rahu(context, new Settings(context).nextRahu(now)[0] - 12 * 60_000);
        Thread.sleep(1500);
        String seen = "";
        for (StatusBarNotification n : manager.getActiveNotifications()) seen += n.getNotification().extras.getString(Notification.EXTRA_TITLE) + "|";
        assertTrue(seen, seen.contains(" நாழிகை|"));
        assertTrue(seen, seen.contains("ராகு காலம் இன்னும் ௧௨ நிமிடத்தில்|"));
        assertTrue(manager.getNotificationChannel("bell-parai").getSound().toString().endsWith("/raw/parai"));
        manager.cancelAll();
    }

    /** Leaves the phone with the wallpaper on and a bell every நாழிகை, for smoke.sh to look at. */
    @Test
    public void zLeaveReady() throws Exception {
        test.getUiAutomation().adoptShellPermissionIdentity("android.permission.SET_WALLPAPER_COMPONENT");
        WallpaperManager w = WallpaperManager.getInstance(context);
        WallpaperManager.class.getMethod("setWallpaperComponent", ComponentName.class).invoke(w, new ComponentName(context, Wallpaper.class));
        test.getUiAutomation().dropShellPermissionIdentity();
        choose("nazhigai", "mani", "half", false);
        long bell = Reminders.nextBell(new Settings(context), System.currentTimeMillis() + 4 * 60_000);
        try (FileOutputStream out = new FileOutputStream(new File(context.getExternalFilesDir(null), "bell.txt"))) {
            out.write(Long.toString(bell / 1000).getBytes());
        }
        assertNotNull(context.getPackageManager().resolveActivity(new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER), 0));
    }

    private void save(Bitmap b, String name) {
        try (FileOutputStream out = new FileOutputStream(new File(context.getExternalFilesDir(null), name + ".png"))) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        } catch (IOException e) { throw new AssertionError(e); }
    }
}
