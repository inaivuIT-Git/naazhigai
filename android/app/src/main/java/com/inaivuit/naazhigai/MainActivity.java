package com.inaivuit.naazhigai;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.WallpaperManager;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONException;

/** Shows the clock from files inside the app, so it opens without internet. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int ASK_LOCATION = 1, ASK_NOTIFICATIONS = 2, SAVE_PDF = 3;
    WebView web;
    private FrameLayout frame;
    private GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        web = new WebView(this);
        frame.addView(web);
        setContentView(frame);
        ViewCompat.setOnApplyWindowInsetsListener(frame, (view, insets) -> {
            Insets i = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    | WindowInsetsCompat.Type.ime());
            view.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.addJavascriptInterface(new Bridge(), "NaazhigaiAndroid");
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                // Links to "./" mean the clock; files in the app have no such default page.
                return loader.shouldInterceptRequest(url.toString().endsWith("/") ? Uri.withAppendedPath(url, "index.html") : url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (HOST.equals(request.getUrl().getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
                } catch (ActivityNotFoundException ignored) { /* nothing on this phone can open it */ }
                return true; // only the app's own pages open here, next to the bridge
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                    return;
                }
                locationCallback = callback;
                locationOrigin = origin;
                requestPermissions(new String[] {Manifest.permission.ACCESS_COARSE_LOCATION}, ASK_LOCATION);
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/assets/web/index.html");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code != ASK_LOCATION || locationCallback == null) return;
        locationCallback.invoke(locationOrigin, results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED, false);
        locationCallback = null;
    }

    /** A chart waiting for the person to choose where to keep it. A file, because Android may close the app meanwhile. */
    private File waitingPdf() { return new File(getCacheDir(), "chart.pdf"); }

    private void say(int words) { runOnUiThread(() -> Toast.makeText(getApplicationContext(), words, Toast.LENGTH_LONG).show()); }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != SAVE_PDF) { super.onActivityResult(code, result, data); return; }
        Uri to = result == RESULT_OK && data != null ? data.getData() : null;
        if (to == null) { waitingPdf().delete(); return; } // they went back
        new Thread(() -> { // the chosen place can be a slow one, such as an online drive
            try (InputStream in = new FileInputStream(waitingPdf()); OutputStream out = getContentResolver().openOutputStream(to, "wt")) {
                if (out == null) throw new IOException("cannot write there");
                byte[] part = new byte[65536];
                for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
                out.flush();
                say(R.string.pdf_saved);
            } catch (IOException | RuntimeException e) { say(R.string.pdf_failed); } // other apps' storage can throw anything
            waitingPdf().delete();
        }).start();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    /** What the web page can ask the app to do (app.js: `android`). Called off the main thread. */
    private final class Bridge {
        @JavascriptInterface
        public void saveSettings(String json) {
            try {
                Settings.save(MainActivity.this, json);
                Widget.refreshAll(MainActivity.this);
                Reminders.schedule(MainActivity.this);
            } catch (JSONException ignored) { /* keep the last good settings */ }
        }

        /** What stands in the way of the bell and warnings: "notify", "exact" (they may be late), or "" for nothing. */
        @JavascriptInterface
        public String remindersNeed() {
            if (!NotificationManagerCompat.from(MainActivity.this).areNotificationsEnabled()) return "notify";
            return Reminders.exact(MainActivity.this) ? "" : "exact";
        }

        /** Asks for notifications the first time; after that Android only lets the person change it in its settings. */
        @JavascriptInterface
        public void askNotifications() {
            if (Build.VERSION.SDK_INT >= 33 && remindersNeed().equals("notify"))
                runOnUiThread(() -> requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTIFICATIONS));
        }

        @JavascriptInterface
        public void openPermission(String need) {
            if (need.equals("exact") && Build.VERSION.SDK_INT >= 31)
                open(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
            else if (Build.VERSION.SDK_INT >= 26)
                open(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName()));
            else open(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }

        /** Android shows its own preview, where the person sets it or goes back. */
        @JavascriptInterface
        public void openWallpaper() {
            if (!open(new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(
                    WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new ComponentName(MainActivity.this, Wallpaper.class))))
                open(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
        }

        /** Offers a widget to the home screen; `which` counts through Widget.all(). False if this home screen can't. */
        @JavascriptInterface
        public boolean addWidget(int which) {
            AppWidgetManager widgets = AppWidgetManager.getInstance(MainActivity.this);
            return Build.VERSION.SDK_INT >= 26 && widgets.isRequestPinAppWidgetSupported()
                    && widgets.requestPinAppWidget(new ComponentName(MainActivity.this, Widget.all().get(which).getClass()), null, null);
        }

        private boolean open(Intent intent) {
            try {
                startActivity(intent);
                return true;
            } catch (ActivityNotFoundException e) { return false; }
        }

        @JavascriptInterface
        public void setPaper(String colour, boolean dark) {
            runOnUiThread(() -> {
                frame.setBackgroundColor(Color.parseColor(colour));
                var bars = WindowCompat.getInsetsController(getWindow(), frame);
                bars.setAppearanceLightStatusBars(!dark);
                bars.setAppearanceLightNavigationBars(!dark);
            });
        }

        /** Opens Android's own screen for choosing where a file goes, which needs no permission. */
        @JavascriptInterface
        public void savePdf(String base64, String name) {
            try (FileOutputStream out = new FileOutputStream(waitingPdf())) {
                out.write(Base64.decode(base64, Base64.DEFAULT));
            } catch (IOException e) { say(R.string.pdf_failed); return; }
            Intent choose = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/pdf").putExtra(Intent.EXTRA_TITLE, name);
            runOnUiThread(() -> {
                try {
                    startActivityForResult(choose, SAVE_PDF);
                } catch (ActivityNotFoundException e) { waitingPdf().delete(); say(R.string.pdf_failed); }
            });
        }

        @JavascriptInterface
        public void sharePicture(String base64, String text) {
            try {
                File file = new File(getCacheDir(), "shared/naazhigai.png");
                file.getParentFile().mkdirs();
                try (FileOutputStream out = new FileOutputStream(file)) { out.write(Base64.decode(base64, Base64.DEFAULT)); }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", file);
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (!text.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, text);
                send.setClipData(android.content.ClipData.newRawUri(null, uri));
                runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
            } catch (IOException ignored) { /* no space: nothing to share */ }
        }
    }
}
