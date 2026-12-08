package app.tilawa.hifz;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import org.json.JSONObject;

/** The rows of the home-screen widget's list (see Wird). */
public class WirdRows extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        final Context c = getApplicationContext();
        final boolean wide = intent.getBooleanExtra("wide", false);
        return new RemoteViewsFactory() {
            ArrayList<JSONObject> rows = new ArrayList<>();
            boolean same = true;
            Wird.St st = Wird.St.of(new JSONObject());
            public void onCreate() { }
            public void onDataSetChanged() {
                JSONObject d = Reminder.data(c);
                same = Wird.sameDay(d);
                rows = Wird.rows(d);
                st = Wird.St.of(d);
            }
            public void onDestroy() { }
            public int getCount() { return rows.size(); }
            public RemoteViews getViewAt(int i) {
                RemoteViews v = new RemoteViews(c.getPackageName(), Wird.res(c, "widget_row", "layout"));
                if (i >= 0 && i < rows.size()) Wird.bind(c, v, rows.get(i), same, wide, true, st);
                return v;
            }
            public RemoteViews getLoadingView() { return new RemoteViews(c.getPackageName(), Wird.res(c, "widget_row", "layout")); }
            public int getViewTypeCount() { return 1; }
            public long getItemId(int i) { return i; }
            public boolean hasStableIds() { return false; }
        };
    }
}
