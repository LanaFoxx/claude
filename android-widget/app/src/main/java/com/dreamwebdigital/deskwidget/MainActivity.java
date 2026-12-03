package com.dreamwebdigital.deskwidget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Setup: paste the private link from Dream Desk → Connections → Phone widget, test it, save. */
public class MainActivity extends Activity {
    private EditText input;
    private TextView status;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        final SharedPreferences p = getSharedPreferences(DeskWidget.PREFS, Context.MODE_PRIVATE);
        int pad = dp(22);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(pad, dp(48), pad, pad);
        col.setBackgroundColor(Color.parseColor("#0B0D12"));

        col.addView(text("Dream Desk Widget", 24, "#E6E8EC", true));
        TextView how = text("1. In Dream Desk, open Connections → Phone widget and tap Copy link.\n2. Paste it below and tap Save.\n3. Long-press your home screen → Widgets → Dream Desk, and drag it onto the screen.", 15, "#9AA1B1", false);
        how.setPadding(0, dp(10), 0, dp(18));
        col.addView(how);

        input = new EditText(this);
        input.setHint("https://dreamwebdigital.com/wp-json/dwd/v1/widget?k=…");
        input.setText(p.getString("url", ""));
        input.setTextColor(Color.parseColor("#E6E8EC"));
        input.setHintTextColor(Color.parseColor("#646B7B"));
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setSingleLine(false);
        input.setPadding(dp(14), dp(12), dp(14), dp(12));
        GradientDrawable box = new GradientDrawable();
        box.setColor(Color.parseColor("#12151C"));
        box.setStroke(dp(1), Color.parseColor("#2E3342"));
        box.setCornerRadius(dp(12));
        input.setBackground(box);
        col.addView(input, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(14), 0, 0);
        Button paste = button("Paste", false);
        Button save = button("Save", true);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(50), 1);
        row.addView(paste, lp);
        LinearLayout.LayoutParams lp2 = new LinearLayout.LayoutParams(0, dp(50), 1);
        lp2.setMarginStart(dp(10));
        row.addView(save, lp2);
        col.addView(row);

        status = text("", 14, "#9AA1B1", false);
        status.setPadding(0, dp(16), 0, 0);
        col.addView(status);

        paste.setOnClickListener(v -> {
            ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            ClipData clip = cm != null ? cm.getPrimaryClip() : null;
            if (clip != null && clip.getItemCount() > 0) { input.setText(String.valueOf(clip.getItemAt(0).coerceToText(this)).trim()); }
        });
        save.setOnClickListener(v -> {
            final String url = input.getText().toString().trim();
            if (!url.startsWith("https://") || !url.contains("k=")) { status.setTextColor(Color.parseColor("#F87171")); status.setText("That doesn’t look like your widget link. Copy it from Dream Desk → Connections → Phone widget."); return; }
            status.setTextColor(Color.parseColor("#9AA1B1"));
            status.setText("Checking the link…");
            new Thread(() -> {
                String err = null;
                try { String json = DeskWidget.fetch(url); p.edit().putString("url", url).putString("last", json).apply(); }
                catch (Exception e) { err = e.getMessage(); }
                final String e2 = err;
                runOnUiThread(() -> {
                    if (e2 == null) {
                        status.setTextColor(Color.parseColor("#22C55E"));
                        status.setText("Saved ✓  Now add the widget: long-press your home screen → Widgets → Dream Desk.");
                        DeskWidget.requestRefresh(this);
                        finishConfigure();
                    } else {
                        status.setTextColor(Color.parseColor("#F87171"));
                        status.setText("Couldn’t load it (" + e2 + "). If you made a new link in Dream Desk, copy the new one.");
                    }
                });
            }).start();
        });

        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.parseColor("#0B0D12"));
        sv.addView(col);
        setContentView(sv);
        setResult(RESULT_CANCELED, configResult());
        if (!p.getString("url", "").isEmpty()) { status.setText("Your link is saved. The widget refreshes every 30 minutes, or tap ↻ on it."); }
    }

    /** When opened while adding the widget, tell the launcher setup is done. */
    private Intent configResult() {
        int id = getIntent() != null ? getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID) : AppWidgetManager.INVALID_APPWIDGET_ID;
        return new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
    }
    private void finishConfigure() {
        int id = configResult().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id != AppWidgetManager.INVALID_APPWIDGET_ID) { setResult(RESULT_OK, configResult()); finish(); }
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private TextView text(String s, int sp, String color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(Color.parseColor(color));
        if (bold) { t.setTypeface(Typeface.DEFAULT_BOLD); }
        t.setLineSpacing(0, 1.2f);
        return t;
    }
    private Button button(String s, boolean primary) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTextColor(Color.WHITE);
        b.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor(primary ? "#4F6BFF" : "#1B1F2A"));
        g.setCornerRadius(dp(12));
        b.setBackground(g);
        return b;
    }
}
