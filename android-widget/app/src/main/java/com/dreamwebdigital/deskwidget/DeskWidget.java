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
                    try { json = fetch(url); p.edit().putString("last", json).apply(); }
                    catch (Exception e) { failed = true; }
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
        c.setRequestProperty("User-Agent", "DreamDeskWidget/1.0 (Android)");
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

    static String money(JSONObject m, String k) {
        if (m == null || m.isNull(k)) { return "–"; }
        NumberFormat f = NumberFormat.getCurrencyInstance(Locale.US);
        f.setMaximumFractionDigits(0);
        return f.format(m.optDouble(k, 0));
    }

    static void draw(Context ctx, String json, boolean noLink, boolean failed) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, DeskWidget.class));
        if (ids.length == 0) { return; }
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget);
        String open = DEFAULT_OPEN;
        int[] rows = { R.id.t1, R.id.t2, R.id.t3, R.id.t4 };
        try {
            if (json != null) {
                JSONObject d = new JSONObject(json);
                open = d.optString("open", DEFAULT_OPEN);
                v.setTextViewText(R.id.title, "Dream Desk · " + d.optString("label", ""));
                JSONObject m = d.optJSONObject("money");
                v.setTextViewText(R.id.bank, money(m, "bank"));
                v.setTextViewText(R.id.owed, money(m, "owed"));
                v.setTextViewText(R.id.month, money(m, "month"));
                v.setTextViewText(R.id.monthlbl, ("MADE IN " + (m != null ? m.optString("month_label", "") : "")).trim().toUpperCase(Locale.US));

                JSONObject md = d.optJSONObject("meditation");
                if (md != null) {
                    boolean done = md.optBoolean("done");
                    int st = md.optInt("streak");
                    String mn = md.optString("min", "");
                    v.setTextViewText(R.id.med, done ? "🧘 Done" + (mn.isEmpty() ? "" : " · " + mn + " min") + (st > 1 ? "\n🔥 " + st + "-day streak" : "") : "🧘 Meditate today" + (st > 0 ? "\n🔥 " + st + "-day streak" : "\nStart a streak"));
                    v.setTextColor(R.id.med, Color.parseColor(done ? "#22C55E" : "#F5B44A"));
                }
                JSONObject w = d.optJSONObject("workout");
                if (w != null) {
                    String kind = w.optString("kind");
                    v.setTextViewText(R.id.fit, ("walk".equals(kind) ? "🚶 " : "🏋️ ") + w.optString("text") + "\n" + w.optString("sub"));
                    v.setTextColor(R.id.fit, Color.parseColor("done".equals(kind) ? "#22C55E" : "lift".equals(kind) ? "#F5B44A" : "#E6E8EC"));
                }

                JSONObject t = d.optJSONObject("todos");
                if (t != null) {
                    int over = t.optInt("overdue"), today = t.optInt("today"), openN = t.optInt("open");
                    StringBuilder h = new StringBuilder("TO-DOS · ").append(openN).append(" OPEN");
                    if (over > 0) { h.append(" · ").append(over).append(" OVERDUE"); }
                    if (today > 0) { h.append(" · ").append(today).append(" TODAY"); }
                    v.setTextViewText(R.id.todohead, h.toString());
                    JSONArray top = t.optJSONArray("top");
                    for (int i = 0; i < rows.length; i++) {
                        JSONObject it = top != null && i < top.length() ? top.optJSONObject(i) : null;
                        if (it == null) { v.setTextViewText(rows[i], i == 0 ? "All clear ✓" : ""); v.setTextColor(rows[i], Color.parseColor("#9AA1B1")); continue; }
                        v.setTextViewText(rows[i], (it.optBoolean("work") ? "● " : "○ ") + it.optString("text") + "  ·  " + it.optString("when"));
                        v.setTextColor(rows[i], Color.parseColor(it.optBoolean("late") ? "#F87171" : "#E6E8EC"));
                    }
                }
                JSONObject ev = d.optJSONObject("event");
                v.setTextViewText(R.id.event, ev != null ? "📅 " + ev.optString("title") + "  ·  " + ev.optString("when") : "📅 No upcoming events");
                v.setTextViewText(R.id.updated, (failed ? "Couldn’t reach Dream Desk · showing " : "Updated ") + d.optString("at", "") + "  ·  tap to open");
            } else {
                v.setTextViewText(R.id.updated, noLink ? "Open the Dream Desk Widget app and paste your link" : "Couldn’t reach Dream Desk. Tap ↻ to retry.");
            }
        } catch (Exception e) {
            v.setTextViewText(R.id.updated, "Something went wrong. Tap ↻ to retry.");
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
