package com.dreamwebdigital.deskwidget;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Feeds the widget's scrollable to-do list from the last saved Dream Desk summary. */
public class TodoService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) { return new Factory(getApplicationContext()); }

    static class Factory implements RemoteViewsFactory {
        final Context ctx;
        final List<JSONObject> items = new ArrayList<>();
        Factory(Context c) { ctx = c; }

        @Override public void onCreate() { }
        @Override public void onDataSetChanged() {
            items.clear();
            try {
                String json = ctx.getSharedPreferences(DeskWidget.PREFS, Context.MODE_PRIVATE).getString("last", null);
                if (json == null) { return; }
                JSONObject t = new JSONObject(json).optJSONObject("todos");
                JSONArray top = t != null ? t.optJSONArray("top") : null;
                for (int i = 0; top != null && i < top.length(); i++) {
                    JSONObject o = top.optJSONObject(i);
                    if (o != null) { items.add(o); }
                }
            } catch (Exception ignored) { }
        }
        @Override public void onDestroy() { items.clear(); }
        @Override public int getCount() { return items.size(); }
        @Override public RemoteViews getViewAt(int i) {
            RemoteViews r = new RemoteViews(ctx.getPackageName(), R.layout.todo_row);
            if (i >= items.size()) { return r; }
            JSONObject it = items.get(i);
            r.setTextViewText(R.id.t, it.optString("text"));
            r.setTextViewText(R.id.w, it.optString("when"));
            r.setTextColor(R.id.w, Color.parseColor(it.optBoolean("late") ? "#F87171" : "#7C8496"));
            r.setOnClickFillInIntent(R.id.row, new Intent());
            return r;
        }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}
