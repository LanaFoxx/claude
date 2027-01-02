package com.dreamwebdigital.deskwidget;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Opens Dream Desk in the installed home-screen app (the PWA) rather than a browser tab.
 * Installed web apps register for their own URLs, so the app is the handler for the Dream Desk
 * link that does not also open every other website. Falls back to the normal browser.
 */
public class OpenActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Uri u = getIntent().getData();
        if (u == null) { u = Uri.parse(DeskWidget.DEFAULT_OPEN); }
        Intent view = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            PackageManager pm = getPackageManager();
            Set<String> browsers = new HashSet<>();
            for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/")).addCategory(Intent.CATEGORY_BROWSABLE), PackageManager.MATCH_ALL)) {
                browsers.add(r.activityInfo.packageName);
            }
            String app = null;
            List<ResolveInfo> hs = pm.queryIntentActivities(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE), PackageManager.MATCH_ALL);
            for (ResolveInfo r : hs) {
                String pk = r.activityInfo.packageName;
                if (!browsers.contains(pk) && !pk.equals(getPackageName())) { app = pk; if (pk.contains("webapk")) { break; } }
            }
            if (app != null) { view.setPackage(app); }
            startActivity(view);
        } catch (Exception e) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
        }
        finish();
    }
}
