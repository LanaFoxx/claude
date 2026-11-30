package com.dreamwebdigital.deskwidget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.NumberFormat;
import java.util.Locale;

/** Home-screen widget: today from Dream Desk. Refreshes every 30 minutes, on tap of ↻, and after the link is saved. */
public class DeskWidget extends AppWidgetProvider {
    static final String ACTION_REFRESH = "com.dreamwebdigital.deskwidget.REFRESH";
    static final String PREFS = "desk";
    static final String DEFAULT_OPEN = "https://dreamwebdigital.com/wp-admin/admin.php?page=client-desk#home";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) { refresh(ctx); }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (ACTION_REFRESH.equals(intent.getAction())) { refresh(ctx); }
    }

    /** Ask every widget to reload (used by the app after the link is saved). */
    static void requestRefresh(Context ctx) {
        Intent i = new Intent(ctx, DeskWidget.class).setAction(ACTION_REFRESH);
        ctx.sendBroadcast(i);
    }

    private void refresh(Context ctx) {
        final PendingResult pr = goAsync();
        final Context app = ctx.getApplicationContext();
        new Thread(() -> {
            try {
                SharedPreferences p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                String url = p.getString("url", "");
                String json = null;
                boolean failed = false;
                if (!url.isEmpty()) {
                    try { json = fetch(url); }
                    catch (Exception e) { try { Thread.sleep(2500); json = fetch(url); } catch (Exception e2) { failed = true; } }
                    if (json != null) { p.edit().putString("last", json).apply(); }
                }
                if (json == null) { json = p.getString("last", null); }
                draw(app, json, url.isEmpty(), failed);
            } finally { pr.finish(); }
        }).start();
    }

    static String fetch(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(15000);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 DreamDeskWidget/1.1");
        int code = c.getResponseCode();
        if (code != 200) { throw new Exception("HTTP " + code); }
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"))) {
            String line; while ((line = r.readLine()) != null) { sb.append(line); }
        }
        String s = sb.toString();
        new JSONObject(s); // must be the widget JSON, not a login page
        return s;
    }

    /** $106,312 -> "$106.3k" so it never truncates; below $10k shows whole dollars. */
    static String money(JSONObject m, String k) {
        if (m == null || m.isNull(k)) { return "–"; }
        double x = m.optDouble(k, 0);
        double a = Math.abs(x);
        String sign = x < 0 ? "-" : "";
        if (a >= 1000000) { return sign + "$" + trim(a / 1000000.0) + "M"; }
        if (a >= 10000) { return sign + "$" + trim(a / 1000.0) + "k"; }
        NumberFormat f = NumberFormat.getCurrencyInstance(Locale.US);
        f.setMaximumFractionDigits(0);
        return f.format(x);
    }
    static String trim(double v) {
        String s = String.format(Locale.US, v >= 100 ? "%.0f" : "%.1f", v);
        return s.endsWith(".0") ? s.substring(0, s.length() - 2) : s;
    }

    static void draw(Context ctx, String json, boolean noLink, boolean failed) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, DeskWidget.class));
        if (ids.length == 0) { return; }
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget);
        String open = DEFAULT_OPEN;
        int[] rows = { R.id.r1, R.id.r2, R.id.r3, R.id.r4 };
        int[] txt = { R.id.t1, R.id.t2, R.id.t3, R.id.t4 };
        int[] when = { R.id.w1, R.id.w2, R.id.w3, R.id.w4 };
        int shown = 3; // keep it airy: three to-dos
        try {
            if (json != null) {
                JSONObject d = new JSONObject(json);
                open = d.optString("open", DEFAULT_OPEN);
                v.setTextViewText(R.id.title, d.optString("label", "Today"));
                JSONObject m = d.optJSONObject("money");
                v.setTextViewText(R.id.bank, money(m, "bank"));
                v.setTextViewText(R.id.owed, money(m, "owed"));
                v.setTextViewText(R.id.month, money(m, "month"));
                v.setTextViewText(R.id.monthlbl, ("MADE " + (m != null ? m.optString("month_label", "") : "")).trim().toUpperCase(Locale.US));

                JSONObject md = d.optJSONObject("meditation");
                if (md != null) {
                    boolean done = md.optBoolean("done");
                    int st = md.optInt("streak");
                    String mn = md.optString("min", "");
                    String s = done ? "Meditated" + (mn.isEmpty() ? "" : " " + mn + "m") : "Meditate";
                    if (st > 0) { s += " · " + st + "d"; }
                    v.setTextViewText(R.id.med, s);
                    v.setImageViewResource(R.id.meddot, done ? R.drawable.dot_green : R.drawable.dot_amber);
                }
                JSONObject w = d.optJSONObject("workout");
                if (w != null) {
                    String kind = w.optString("kind");
                    v.setTextViewText(R.id.fit, "done".equals(kind) ? w.optString("text") + " ✓" : w.optString("text"));
                    v.setImageViewResource(R.id.fitdot, "done".equals(kind) ? R.drawable.dot_green : "lift".equals(kind) ? R.drawable.dot_amber : R.drawable.dot_blue);
                }

                JSONObject t = d.optJSONObject("todos");
                if (t != null) {
                    int over = t.optInt("overdue"), openN = t.optInt("open");
                    String h = "TO-DOS  " + openN;
                    if (over > 0) { h += "  ·  " + over + " LATE"; }
                    v.setTextViewText(R.id.todohead, h);
                    JSONArray top = t.optJSONArray("top");
                    for (int i = 0; i < rows.length; i++) {
                        JSONObject it = top != null && i < top.length() && i < shown ? top.optJSONObject(i) : null;
                        if (it == null) {
                            if (i == 0) {
                                v.setViewVisibility(rows[i], android.view.View.VISIBLE);
                                v.setTextViewText(txt[i], "All clear");
                                v.setTextColor(txt[i], Color.parseColor("#7C8496"));
                                v.setTextViewText(when[i], "");
                            } else { v.setViewVisibility(rows[i], android.view.View.GONE); }
                            continue;
                        }
                        v.setViewVisibility(rows[i], android.view.View.VISIBLE);
                        v.setTextViewText(txt[i], it.optString("text"));
                        v.setTextColor(txt[i], Color.parseColor("#E6E8EC"));
                        v.setTextViewText(when[i], it.optString("when"));
                        v.setTextColor(when[i], Color.parseColor(it.optBoolean("late") ? "#F87171" : "#7C8496"));
                    }
                }
                JSONObject ev = d.optJSONObject("event");
                v.setTextViewText(R.id.event, ev != null ? ev.optString("title") + "  ·  " + ev.optString("when") : "Nothing scheduled");
                v.setTextViewText(R.id.updated, (failed ? "Offline · " : "Updated ") + d.optString("at", ""));
            } else {
                for (int r : rows) { v.setViewVisibility(r, android.view.View.GONE); }
                v.setTextViewText(R.id.updated, noLink ? "Open the app to paste your link" : "Couldn’t reach Dream Desk · tap ↻");
            }
        } catch (Exception e) {
            v.setTextViewText(R.id.updated, "Something went wrong · tap ↻");
        }
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent openI = new Intent(Intent.ACTION_VIEW, Uri.parse(open));
        v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(ctx, 0, openI, fl));
        Intent ref = new Intent(ctx, DeskWidget.class).setAction(ACTION_REFRESH);
        v.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(ctx, 1, ref, fl));
        if (noLink && json == null) {
            Intent setup = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(ctx, 2, setup, fl));
        }
        mgr.updateAppWidget(ids, v);
    }
}
