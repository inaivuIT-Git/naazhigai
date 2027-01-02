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
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import org.junit.Before;
import org.junit.FixMethodOrder;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.junit.runners.MethodSorters;

/** Runs the native parts on a real Android, saving pictures of what they draw. */
@FixMethodOrder(MethodSorters.NAME_ASCENDING) // zLeaveReady must be last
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
                for (int id : new int[] {R.id.nazhigai, R.id.jaamam, R.id.range, R.id.main, R.id.sub}) {
                    TextView words = v.findViewById(id);
                    if (words == null) continue;
                    assertTrue(words.getText().length() > 2);
                    assertEquals("cut short: " + words.getText(), 1, words.getLayout().getLineCount());
                    assertTrue("too wide: " + words.getText(), words.getLayout().getLineWidth(0) <= words.getWidth());
                }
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
        // A tablet on its side, a few minutes before sunset.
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

    /** What the privacy policy promises: no internet, and the policy itself opens inside the app. */
    @Test
    public void privacy() throws Exception {
        assertEquals(android.content.pm.PackageManager.PERMISSION_DENIED, context.checkSelfPermission("android.permission.INTERNET"));
        MainActivity app = (MainActivity) test.startActivitySync(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        until(app, "!!document.querySelector('a[href=\"privacy.html\"]')");
        js(app, "document.querySelector('a[href=\"privacy.html\"]').click()");
        until(app, "location.pathname.endsWith('privacy.html') && !!document.querySelector('a[href^=mailto]')");
        test.runOnMainSync(app::finish);
    }

    /** Opens the birth card from the clock, fills it in, shares it and goes back to the clock, as a person would. */
    @Test
    public void birthCard() throws Exception {
        MainActivity app = (MainActivity) test.startActivitySync(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        until(app, "!!document.querySelector('a[href=\"birth.html\"]') && !!document.getElementById('time').textContent");
        js(app, "document.querySelector('a[href=\"birth.html\"]').click()");
        until(app, "!!document.getElementById('birth') && !document.getElementById('show').disabled");
        js(app, "document.getElementById('name').value='மீனா';document.getElementById('date').value='1992-08-14';"
                + "document.getElementById('clock').value='19:45';document.getElementById('city').value='madurai';document.getElementById('show').click()");
        until(app, "!document.getElementById('result').hidden && document.getElementById('card').naturalWidth === 1080");
        assertTrue(js(app, "document.getElementById('card').alt").contains("௩௪ நாழிகை ௦ விநாடி"));
        assertEquals("false", js(app, "document.getElementById('share').hidden"));
        Thread.sleep(1500); // scrolls into view
        save(test.getUiAutomation().takeScreenshot(), "birth");
        js(app, "document.getElementById('share').click()");
        Thread.sleep(4000);
        save(test.getUiAutomation().takeScreenshot(), "share");
        assertTrue(new File(context.getCacheDir(), "shared/naazhigai.png").length() > 50_000);
        test.getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
        Thread.sleep(1500);
        js(app, "document.querySelector('nav a[href=\"./\"]').click()");
        until(app, "!!document.getElementById('time')?.textContent");
        test.runOnMainSync(app::finish);
    }

    /** Opens the chart page from the clock, makes a passing chart, and keeps its PDF through Android's own screen. */
    @Test
    public void jathagam() throws Exception {
        MainActivity app = (MainActivity) test.startActivitySync(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        until(app, "!!document.querySelector('a[href=\"jathagam.html\"]') && !!document.getElementById('time').textContent");
        js(app, "document.querySelector('a[href=\"jathagam.html\"]').click()");
        until(app, "!!document.getElementById('rasi') && !document.getElementById('show').disabled");
        chart(app, "birth", "1992-08-14", "19:45", "madurai");
        assertTrue(js(app, "document.getElementById('count').textContent").contains("௩௪ நாழிகை ௦ விநாடி"));
        assertEquals("true", js(app, "document.getElementById('adaippu').hidden"));
        assertEquals("nothing wider than the phone", "true", js(app, "document.documentElement.scrollWidth <= innerWidth"));
        js(app, "document.getElementById('rasi').scrollIntoView()");
        Thread.sleep(1500);
        save(test.getUiAutomation().takeScreenshot(), "jathagam");

        chart(app, "passing", "2027-01-01", "14:45", "salem");
        assertTrue(js(app, "document.getElementById('closed').textContent").contains("2 மாதம் · 1 Mar 2027 வரை"));
        Thread.sleep(1500);
        save(test.getUiAutomation().takeScreenshot(), "passing");
        keepPdf(app, "ninaivu-kattam.pdf", "pdf");
        assertEquals("false", js(app, "document.getElementById('result').hidden")); // the chart is still there
        assertEquals("\"\"", js(app, "document.getElementById('pdf-problem').textContent"));
        test.runOnMainSync(app::finish);
    }

    /** Presses the page's PDF button, then Save on Android's own screen, and looks at the file that was kept. */
    private void keepPdf(MainActivity app, String file, String shot) throws Exception {
        shell("rm -f /sdcard/Download/" + file);
        js(app, "document.getElementById('pdf').click()");
        boolean pressed = false;
        for (int i = 0; i < 40 && !pressed; i++) {
            Thread.sleep(500);
            AccessibilityNodeInfo screen = test.getUiAutomation().getRootInActiveWindow();
            if (screen == null || context.getPackageName().equals(String.valueOf(screen.getPackageName()))) continue;
            for (AccessibilityNodeInfo n : screen.findAccessibilityNodeInfosByText("Save"))
                if (!pressed && n.isClickable() && n.isEnabled() && "save".equalsIgnoreCase(String.valueOf(n.getText()))) {
                    save(test.getUiAutomation().takeScreenshot(), shot + "-save");
                    pressed = n.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                }
        }
        Thread.sleep(1500);
        save(test.getUiAutomation().takeScreenshot(), shot + "-saved");
        assertTrue("found the Save button", pressed);
        String size = shell("stat -c %s /sdcard/Download/" + file).trim();
        assertTrue("kept: " + size, size.matches("\\d+") && Integer.parseInt(size) > 200_000);
        assertFalse("no copy stays in the app", new File(context.getCacheDir(), "chart.pdf").exists());
    }

    /** Opens the matching page from the clock, compares two people and keeps the PDF. */
    @Test
    public void porutham() throws Exception {
        MainActivity app = (MainActivity) test.startActivitySync(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        until(app, "!!document.querySelector('a[href=\"porutham.html\"]') && !!document.getElementById('time').textContent");
        js(app, "document.querySelector('a[href=\"porutham.html\"]').click()");
        until(app, "!!document.getElementById('ten') && !document.getElementById('show').disabled");
        js(app, "Object.entries({girl: ['மீனா', '1997-08-14', '07:45', 'madurai'], boy: ['குமார்', '1994-02-04', '04:30', 'salem']}).forEach(([who, v]) =>"
                + "['name', 'date', 'clock', 'city'].forEach((f, i) => { document.getElementById(who + '-' + f).value = v[i]; })); document.getElementById('show').click()");
        until(app, "!document.getElementById('result').hidden");
        assertEquals("\"10-க்கு 6 பொருத்தம்\"", js(app, "document.getElementById('count').textContent"));
        assertEquals("10", js(app, "document.querySelectorAll('#ten li').length"));
        assertEquals("nothing wider than the phone", "true", js(app, "document.documentElement.scrollWidth <= innerWidth"));
        Thread.sleep(1500);
        save(test.getUiAutomation().takeScreenshot(), "porutham");
        keepPdf(app, "porutham.pdf", "match");
        js(app, "document.getElementById('ten').scrollIntoView()");
        Thread.sleep(1000);
        save(test.getUiAutomation().takeScreenshot(), "ten");
        assertEquals("\"\"", js(app, "document.getElementById('pdf-problem').textContent"));
        test.runOnMainSync(app::finish);
    }

    private void chart(MainActivity app, String kind, String date, String time, String city) throws Exception {
        js(app, "document.querySelector('[name=kind][value=" + kind + "]').click();document.getElementById('name').value='மீனா';"
                + "document.getElementById('date').value='" + date + "';document.getElementById('clock').value='" + time + "';"
                + "document.getElementById('city').value='" + city + "';document.getElementById('show').click()");
        until(app, "!document.getElementById('result').hidden");
    }

    private String shell(String command) throws IOException {
        try (var in = new android.os.ParcelFileDescriptor.AutoCloseInputStream(test.getUiAutomation().executeShellCommand(command))) {
            var out = new java.io.ByteArrayOutputStream();
            byte[] part = new byte[4096];
            for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
            return out.toString();
        }
    }

    /** Pictures of the real app for the Play Store page. */
    @Test
    public void storePictures() throws Exception {
        MainActivity app = (MainActivity) test.startActivitySync(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        for (String face : new String[] {"classic", "wheel", "rings", "vattil"}) {
            until(app, "!!document.getElementById('time')?.textContent");
            js(app, "document.querySelector('[name=face][value=" + face + "]').click()");
            Thread.sleep(1500);
            assertEquals("no number is cut off on " + face, "true", js(app, "(() => { const d = document.getElementById('dial'), v = d.viewBox.baseVal; return [...d.querySelectorAll('text')].every((t) => { const m = t.getBBox(); return m.x >= v.x - 0.5 && m.x + m.width <= v.x + v.width + 0.5; }); })()"));
            save(test.getUiAutomation().takeScreenshot(), "store-" + face);
        }
        js(app, "document.querySelector('[name=face][value=classic]').click()");
        js(app, "document.getElementById('phone').open = true; document.getElementById('phone').scrollIntoView()");
        Thread.sleep(1500);
        save(test.getUiAutomation().takeScreenshot(), "store-phone");
        js(app, "document.getElementById('more').open = true; document.querySelector('[name=bell][value=nazhigai]').click(); document.querySelector('[name=bell]').closest('fieldset').scrollIntoView()");
        Thread.sleep(1500);
        save(test.getUiAutomation().takeScreenshot(), "store-bell");
        test.runOnMainSync(app::finish);
    }

    private String js(MainActivity app, String code) throws Exception {
        var answer = new java.util.concurrent.ArrayBlockingQueue<String>(1);
        test.runOnMainSync(() -> app.web.evaluateJavascript(code, v -> answer.add(String.valueOf(v))));
        String v = answer.poll(10, java.util.concurrent.TimeUnit.SECONDS);
        assertNotNull(code, v);
        return v;
    }

    private void until(MainActivity app, String condition) throws Exception {
        for (int i = 0; i < 60; i++) {
            if (js(app, condition).equals("true")) return;
            Thread.sleep(500);
        }
        fail("waited for " + condition);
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
    }

    private void save(Bitmap b, String name) {
        try (FileOutputStream out = new FileOutputStream(new File(context.getExternalFilesDir(null), name + ".png"))) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        } catch (IOException e) { throw new AssertionError(e); }
    }
}
