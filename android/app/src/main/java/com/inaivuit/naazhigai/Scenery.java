package com.inaivuit.naazhigai;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Paints the ஐந்திணை landscape for a moment: the scene of that சிறுபொழுது, with the sun or moon where the day or the
 * night has got to. The shapes come from res/raw/scenes.json, which android/scenes.mjs draws and describes.
 */
final class Scenery {
    private static final float W = 1080, H = 2400;
    /** The last minutes of a சிறுபொழுது fade into the next. */
    private static final long FADE = 10 * 60_000L;
    private static final double LUNATION = 29.530588853 * 86_400_000, NEW_MOON = 947_182_440_000.0; // 6 January 2000

    private record Layer(Path path, Paint paint) {}
    private record Life(String kind, int colour, float[] points) {}
    private record Scene(String thinai, int[] sky, float[] stops, float sea, Layer[] layers, Life[] life) {}

    private final Scene[] scenes;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path bird = new Path();
    private int width, height;
    private float scale, left;
    private Bitmap still;
    private long stillFor = -1;

    Scenery(Context context) {
        try (InputStream in = context.getResources().openRawResource(R.raw.scenes)) {
            java.io.ByteArrayOutputStream all = new java.io.ByteArrayOutputStream();
            byte[] part = new byte[16384];
            for (int n; (n = in.read(part)) > 0; ) all.write(part, 0, n);
            JSONArray list = new JSONArray(new String(all.toByteArray(), StandardCharsets.UTF_8));
            scenes = new Scene[list.length()];
            for (int i = 0; i < scenes.length; i++) scenes[i] = scene(list.getJSONObject(i));
        } catch (IOException | JSONException e) { throw new IllegalStateException(e); }
    }

    String thinai(NazhigaiTime t) { return scenes[t.pozhuthu].thinai; }

    /** The part that stands still is painted once a minute into a picture; `seconds` moves the rest. */
    void paint(Canvas c, int w, int h, NazhigaiTime t, String title, String line, float seconds) {
        if (w != width || h != height) {
            width = w;
            height = h;
            // Fill the screen from the ground up. Wide screens repeat the scene sideways, mirrored.
            scale = Math.max(h / H, Math.min(w / W, h / 1500f));
            left = (w - W * scale) / 2;
            still = null;
        }
        long wait = t.pozhuthuUntil() - t.now;
        float next = wait < FADE ? 1 - (float) wait / FADE : 0;
        Scene now = scenes[t.pozhuthu], then = scenes[(t.pozhuthu + 1) % 6];
        long key = 31L * (t.now / 60_000) + (title + line).hashCode();
        if (still == null || key != stillFor) {
            stillFor = key;
            if (still == null) still = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas s = new Canvas(still);
            stand(s, now, t);
            if (next > 0) {
                s.saveLayerAlpha(0, 0, w, h, Math.round(next * 255));
                stand(s, then, t);
                s.restore();
            }
            words(s, title, line);
        }
        c.drawBitmap(still, 0, 0, null);
        move(c, now, seconds, 1 - next);
        if (next > 0) move(c, then, seconds, next);
    }

    // ---------- what stands still ----------
    private void stand(Canvas c, Scene s, NazhigaiTime t) {
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(Color.BLACK);
        paint.setShader(new LinearGradient(0, height - H * scale, 0, height - 800 * scale, s.sky, s.stops, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, width, height, paint);
        paint.setShader(null);
        c.save();
        c.translate(left, height - H * scale);
        c.scale(scale, scale);
        light(c, s, t);
        c.restore();
        each(c, () -> { for (Layer l : s.layers) c.drawPath(l.path, l.paint); });
    }

    /** Sun or moon, rising on the left and setting on the right. */
    private void light(Canvas c, Scene s, NazhigaiTime t) {
        float x = 130 + 820 * (float) t.part(), y = s.sea - (float) Math.sin(Math.PI * t.part()) * 1000 + 60;
        double age = (((t.now - NEW_MOON) % LUNATION) + LUNATION) % LUNATION / LUNATION;
        float bright = t.day() ? 1 : (float) (1 - Math.cos(2 * Math.PI * age)) / 2;
        if (bright < 0.02) return; // அமாவாசை: stars only
        int glow = t.day() ? 0x99FFF6CC : Color.argb(Math.round(0x55 * bright), 0xE8, 0xEE, 0xFF);
        paint.setColor(Color.BLACK);
        paint.setShader(new RadialGradient(x, y, 330, new int[] {glow, glow, glow & 0xFFFFFF}, new float[] {0, 0.12f, 1}, Shader.TileMode.CLAMP));
        c.drawCircle(x, y, 330, paint);
        paint.setShader(null);
        if (t.day()) {
            paint.setColor(0xFFFFF4C4);
            c.drawCircle(x, y, 74, paint);
            return;
        }
        paint.setColor(0x22F4F1DE);
        c.drawCircle(x, y, 58, paint);
        paint.setColor(0xFFF4F1DE);
        boolean waxing = age < 0.5;
        double edge = Math.cos(2 * Math.PI * age); // where the shadow's edge crosses the middle: 1 is the lit rim, -1 all lit
        Path lit = new Path();
        for (int i = 0; i <= 48; i++) {
            double a = Math.PI * (i <= 24 ? i / 24.0 : (48 - i) / 24.0) - Math.PI / 2;
            double across = Math.cos(a) * (i <= 24 ? 1 : edge) * (waxing ? 1 : -1);
            float px = x + (float) (58 * across), py = y + (float) (58 * Math.sin(a));
            if (i == 0) lit.moveTo(px, py); else lit.lineTo(px, py);
        }
        c.drawPath(lit, paint);
    }

    private void words(Canvas c, String title, String line) {
        if (title == null) return;
        float unit = Math.min(width, height) / 1080f;
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setColor(Color.WHITE);
        paint.setShadowLayer(14 * unit, 0, 2 * unit, 0xAA000000);
        paint.setTypeface(Typeface.DEFAULT_BOLD);
        paint.setTextSize(62 * unit);
        c.drawText(title, width / 2f, height * 0.37f, paint);
        paint.setTypeface(Typeface.DEFAULT);
        paint.setTextSize(40 * unit);
        c.drawText(line, width / 2f, height * 0.37f + 66 * unit, paint);
        paint.clearShadowLayer();
    }

    // ---------- what moves ----------
    private void move(Canvas c, Scene s, float time, float alpha) {
        each(c, () -> {
            for (Life f : s.life) for (int i = 0; i < f.points.length; i += 4)
                one(c, f, f.points[i], f.points[i + 1], f.points[i + 2], f.points[i + 3], time, alpha);
        });
    }

    private void one(Canvas c, Life f, float x, float y, float size, float phase, float time, float alpha) {
        float wave = (float) Math.sin(time * (0.8 + phase) + phase * 40), pulse = 0.3f + 0.7f * (0.5f + 0.5f * wave);
        paint.setStyle(Paint.Style.FILL);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setColor(f.colour);
        paint.setAlpha(Math.round(255 * alpha * (f.kind.equals("birds") ? 0.8f : f.kind.equals("drift") ? 0.6f : pulse)));
        switch (f.kind) {
            case "fly" -> c.drawCircle(x + 40 * (float) Math.sin(time * 0.3 + phase * 50), y + 26 * (float) Math.sin(time * 0.43 + phase * 90), size, paint);
            case "drift" -> c.drawCircle((x + time * (30 + 50 * phase)) % W, y + 10 * wave, size, paint);
            case "birds" -> {
                float at = (x + time * (16 + 14 * phase)) % (W + 120) - 60, flap = size * (0.35f + 0.3f * (float) Math.sin(time * 5 + phase * 20));
                paint.setStyle(Paint.Style.STROKE);
                paint.setStrokeWidth(size * 0.16f);
                bird.rewind();
                bird.moveTo(at - size, y - flap);
                bird.quadTo(at - size * 0.4f, y - flap * 1.4f, at, y);
                bird.quadTo(at + size * 0.4f, y - flap * 1.4f, at + size, y - flap);
                c.drawPath(bird, paint);
            }
            case "shimmer" -> {
                paint.setStrokeWidth(4);
                float half = size * (0.6f + 0.4f * pulse), at = x + 12 * wave;
                c.drawLine(at - half, y, at + half, y, paint);
            }
            default -> c.drawCircle(x, y, size, paint);
        }
        paint.setStyle(Paint.Style.FILL);
    }

    /** Runs `draw` in scene measurements, once for each copy of the scene the screen needs. */
    private void each(Canvas c, Runnable draw) {
        int side = left > 0 ? (int) Math.ceil(left / (W * scale)) : 0;
        for (int i = -side; i <= side; i++) {
            c.save();
            c.translate(left + i * W * scale, height - H * scale);
            c.scale(scale, scale);
            if (i % 2 != 0) c.scale(-1, 1, W / 2, 0);
            c.clipRect(0, 0, W, H);
            draw.run();
            c.restore();
        }
    }

    // ---------- reading the shapes ----------
    private static Scene scene(JSONObject o) throws JSONException {
        JSONArray sky = o.getJSONArray("sky"), layers = o.getJSONArray("layers"), fx = o.getJSONArray("fx");
        int[] colours = new int[sky.length()];
        float[] stops = new float[sky.length()];
        for (int i = 0; i < colours.length; i++) {
            stops[i] = (float) sky.getJSONArray(i).getDouble(0);
            colours[i] = Color.parseColor(sky.getJSONArray(i).getString(1));
        }
        Layer[] made = new Layer[layers.length()];
        for (int i = 0; i < made.length; i++) made[i] = layer(layers.getJSONObject(i));
        Life[] life = new Life[fx.length()];
        for (int i = 0; i < life.length; i++) {
            JSONObject f = fx.getJSONObject(i);
            JSONArray pts = f.getJSONArray("pts");
            float[] points = new float[pts.length() * 4];
            for (int k = 0; k < points.length; k++) points[k] = (float) pts.getJSONArray(k / 4).getDouble(k % 4);
            life[i] = new Life(f.getString("kind"), Color.parseColor(f.getString("c")), points);
        }
        return new Scene(o.getString("thinai"), colours, stops, (float) o.getDouble("sea"), made, life);
    }

    private static Layer layer(JSONObject o) throws JSONException {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        boolean line = o.has("w");
        int top = Color.parseColor(o.getJSONArray("c").getString(0)), bottom = Color.parseColor(o.getJSONArray("c").getString(1));
        p.setColor(top);
        if (line) {
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth((float) o.getDouble("w"));
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeJoin(Paint.Join.ROUND);
        } else if (top != bottom) {
            JSONArray y = o.getJSONArray("y");
            p.setShader(new LinearGradient(0, y.getInt(0), 0, y.getInt(1), top, bottom, Shader.TileMode.CLAMP));
        }
        Path path = new Path();
        JSONArray shapes = o.getJSONArray(line ? "l" : "p");
        for (int i = 0; i < shapes.length(); i++) {
            JSONArray s = shapes.getJSONArray(i);
            float[] xy = new float[s.length()];
            float turn = 0;
            for (int k = 0; k < xy.length; k++) xy[k] = s.getInt(k);
            for (int k = 0; k < xy.length; k += 2) {
                int n = (k + 2) % xy.length;
                turn += xy[k] * xy[n + 1] - xy[n] * xy[k + 1];
            }
            // All one way round, so shapes that overlap in a layer join instead of cutting holes in each other.
            boolean flip = !line && turn < 0;
            for (int k = 0; k < xy.length; k += 2) {
                int at = flip ? xy.length - 2 - k : k;
                if (k == 0) path.moveTo(xy[at], xy[at + 1]); else path.lineTo(xy[at], xy[at + 1]);
            }
            if (!line) path.close();
        }
        return new Layer(path, p);
    }
}
