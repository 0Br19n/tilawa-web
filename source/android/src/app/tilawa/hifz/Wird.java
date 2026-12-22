package app.tilawa.hifz;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The home-screen widget: today's wirds, a row for each part (الجديد، الجوار، المراجعة، التثبيت، الختمة) with a button
 * that starts it at once in the app and one that counts it as done.
 *
 * One layout for every size: the rows are a list that fills whatever height the widget has (what does not fit is
 * scrolled to; the parts not yet done come first, so a finished part gives its place to the next). Nothing is chosen by
 * the launcher. Only two things follow the size the launcher reports, and either way nothing is cut if it reports it
 * wrongly: a very short widget is one row with a small header, and a wide one writes its buttons in words.
 */
public class Wird extends AppWidgetProvider {
    /** shorter than this: one row only */
    static final int ONE_BELOW_DP = 140; // (launchers report a cell with its margins: a one-cell widget of 77dp says about 100)
    /** at least this wide: section icons, counts, and words on the buttons */
    static final int WIDE_DP = 290;

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
    }
    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }

    static void refresh(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            for (int id : m.getAppWidgetIds(new ComponentName(c, Wird.class))) draw(c, m, id);
        } catch (Exception e) { /* no widget on the home screen */ }
    }

    static void draw(Context c, AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        // (the size on a phone held upright)
        int h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0), w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        boolean wide = w >= WIDE_DP;
        if (h > 0 && h < ONE_BELOW_DP) { m.updateAppWidget(id, one(c, wide)); return; }
        m.updateAppWidget(id, list(c, id, wide, wide && h >= 190));
        m.notifyAppWidgetViewDataChanged(id, id(c, "list"));
    }

    /** how the widget looks, as chosen in the app's settings: night or day, the accent colour, how see-through, the
     *  corners, words or icons on the buttons, and whether «أتممت» shows */
    static class St {
        boolean dark = true, round = true, done = true; String a = "g", btn = "auto"; int alpha = 100;
        int text, sub, dim, accent, on;
        String k() { return (dark ? "d" : "l") + "_" + a; }
        static St of(JSONObject d) {
            St s = new St();
            JSONObject o = d.optJSONObject("style");
            if (o != null) {
                s.dark = o.optBoolean("dark", true); s.round = o.optBoolean("round", true); s.done = o.optBoolean("done", true);
                String a = o.optString("accent", "g"); s.a = "gebrs".contains(a) && a.length() == 1 ? a : "g";
                String b = o.optString("btn", "auto"); s.btn = b.equals("icons") || b.equals("words") ? b : "auto";
                int al = o.optInt("alpha", 100); s.alpha = al == 70 || al == 40 ? al : 100;
            }
            s.text = s.dark ? 0xFFECE5D3 : 0xFF1A2220; s.sub = s.dark ? 0xFF93A09B : 0xFF5E6A66; s.dim = s.dark ? 0xFF8C9792 : 0xFF8A938F;
            int[] dk = { 0xFFD6B36A, 0xFF7FC8A0, 0xFF8AB4F0, 0xFFE59AA8, 0xFFD8DEE0 }, lt = { 0xFF9A7424, 0xFF2E7D5B, 0xFF2F64B5, 0xFFB24A62, 0xFF4A5559 };
            s.accent = (s.dark ? dk : lt)["gebrs".indexOf(s.a)];
            s.on = s.dark ? 0xFF14110A : 0xFFFFFFFF;
            return s;
        }
    }
    static void bg(Context c, RemoteViews v, String view, String drawable) { v.setInt(id(c, view), "setBackgroundResource", res(c, drawable, "drawable")); }
    /** the frame and header, in the chosen look */
    static void frame(Context c, RemoteViews v, St st, boolean chip) {
        bg(c, v, "root", "wbg_" + st.k() + "_" + st.alpha + "_" + (st.round ? "r" : "s"));
        v.setTextColor(id(c, "title"), st.accent);
        v.setTextColor(id(c, "date"), st.sub);
        v.setTextColor(id(c, "empty"), st.sub);
        v.setTextColor(id(c, "pct"), chip ? st.accent : st.sub);
        if (chip) {
            bg(c, v, "pct", "wpct_" + st.k());
            if (android.os.Build.VERSION.SDK_INT >= 31) {
                v.setColorStateList(id(c, "bar"), "setProgressTintList", android.content.res.ColorStateList.valueOf(st.accent));
                v.setColorStateList(id(c, "bar"), "setProgressBackgroundTintList", android.content.res.ColorStateList.valueOf((st.text & 0x00FFFFFF) | 0x33000000));
            }
        }
    }

    // ---- what the app left for the widget ----
    static String today() {
        Calendar now = new java.util.GregorianCalendar(); // (the app's day key is Gregorian, whatever the phone's calendar)
        return now.get(Calendar.YEAR) + "-" + (now.get(Calendar.MONTH) + 1) + "-" + now.get(Calendar.DAY_OF_MONTH);
    }
    static boolean sameDay(JSONObject d) { return today().equals(d.optString("day", "")); }
    /** today's parts (on a new day before the app is opened: that day's), those not yet done first */
    static ArrayList<JSONObject> rows(JSONObject d) {
        boolean same = sameDay(d);
        JSONArray a = d.optJSONArray(same ? "rows" : "next");
        ArrayList<JSONObject> left = new ArrayList<>(), done = new ArrayList<>();
        if (a != null) for (int k = 0; k < a.length(); k++) {
            JSONObject r = a.optJSONObject(k);
            if (r == null) continue;
            try { r.put("day", d.optString("day", "")); } catch (Exception e) { }
            if (same && r.optBoolean("done", false)) done.add(r); else left.add(r);
        }
        left.addAll(done);
        return left;
    }
    static int left(JSONObject d, ArrayList<JSONObject> rows) {
        if (!sameDay(d)) return rows.size();
        int n = 0; for (JSONObject r : rows) if (!r.optBoolean("done", false)) n++;
        return n;
    }

    static Intent openIntent(Context c) { return new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP); }
    /** «أتممت» and the rows of the list go through Done: it asks on the home screen, or passes the tap on to the app */
    static Intent doneIntent(Context c) { return new Intent(c, Done.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP); }
    /**
     * The reading of a part counted from the home screen, without opening the app: its row becomes what the app said
     * it would be once read ("r"), the day's bar moves by what the app said ("dd"), and the part is kept for the app
     * to count in its own records the next time it runs (Shell.takeDone). False when there is nothing to count.
     */
    static boolean markRead(Context c, String g, String day) {
        try {
            JSONObject d = Reminder.data(c);
            if (!sameDay(d) || !today().equals(day)) return false;
            JSONArray a = d.optJSONArray("rows");
            if (a == null) return false;
            for (int k = 0; k < a.length(); k++) {
                JSONObject r = a.optJSONObject(k), after = r == null ? null : r.optJSONObject("r");
                if (r == null || after == null || !r.optString("go", "").equals("go:" + g) || !r.optBoolean("x", false)) continue;
                String kind = r.optString("k", ""); int dd = r.optInt("dd", 0);
                for (java.util.Iterator<String> it = after.keys(); it.hasNext();) { String key = it.next(); r.put(key, after.get(key)); }
                r.put("x", false); r.remove("r"); r.remove("dd");
                JSONObject info = d.optJSONObject("info"), x = info == null ? null : info.optJSONObject(kind);
                if (x != null) {
                    x.put("d", Math.min(x.optInt("t", 0), x.optInt("d", 0) + dd));
                    boolean all = true;
                    for (int j = 0; j < a.length(); j++) { JSONObject o = a.optJSONObject(j); if (o != null && o.optString("k", "").equals(kind) && !o.optBoolean("done", false)) all = false; }
                    x.put("done", all);
                }
                android.content.SharedPreferences sp = c.getSharedPreferences(Reminder.PREFS, 0);
                String old = sp.getString("done", "");
                sp.edit().putString("done", (old.length() > 0 ? old + "," : "") + g + "@" + day).commit();
                Reminder.save(c, d.toString());
                return true;
            }
        } catch (Exception e) { }
        return false;
    }
    static PendingIntent open(Context c, int code, String what) {
        return PendingIntent.getActivity(c, code, openIntent(c).putExtra("open", what), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** the list: header, the day's bar, and the rows (drawn by WirdRows) */
    static RemoteViews list(Context c, int widgetId, boolean wide, boolean date) {
        RemoteViews v = new RemoteViews(c.getPackageName(), res(c, "widget", "layout"));
        JSONObject d = Reminder.data(c);
        frame(c, v, St.of(d), true);
        boolean same = sameDay(d);
        ArrayList<JSONObject> rows = rows(d);
        int n = rows.size(), left = left(d, rows);
        v.setViewVisibility(id(c, "date"), date ? View.VISIBLE : View.GONE);
        if (date) v.setTextViewText(id(c, "date"), date());
        int pct = n > 0 ? Math.round((n - left) * 100f / n) : 0;
        if (same) { // (the app's own measure of the day counts every repetition, not only whole parts)
            JSONObject info = d.optJSONObject("info");
            int dd = 0, tt = 0;
            if (info != null) for (String k : new String[]{"hifz", "thabit", "khatm"}) { JSONObject x = info.optJSONObject(k); if (x != null) { dd += x.optInt("d", 0); tt += x.optInt("t", 0); } }
            if (tt > 0) pct = Math.min(100, Math.round(dd * 100f / tt));
            if (left > 0) pct = Math.min(pct, 99);
        }
        v.setViewVisibility(id(c, "pct"), n > 0 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(id(c, "bar"), n > 0 ? View.VISIBLE : View.GONE);
        v.setTextViewText(id(c, "pct"), n > 0 && left == 0 ? "تمّ ✓" : toArabic(pct) + "٪");
        v.setProgressBar(id(c, "bar"), 100, left == 0 && n > 0 ? 100 : pct, false);
        // (a different address for each widget and shape, so each has its own rows)
        Intent svc = new Intent(c, WirdRows.class).putExtra("wide", wide);
        svc.setData(Uri.parse("wird://rows/" + widgetId + "/" + (wide ? "w" : "n")));
        v.setRemoteAdapter(id(c, "list"), svc);
        v.setEmptyView(id(c, "list"), id(c, "empty"));
        int mutable = android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        v.setPendingIntentTemplate(id(c, "list"), PendingIntent.getActivity(c, 401, doneIntent(c), PendingIntent.FLAG_UPDATE_CURRENT | mutable));
        v.setOnClickPendingIntent(id(c, "head"), open(c, 299, "all"));
        v.setOnClickPendingIntent(id(c, "empty"), open(c, 298, "all"));
        return v;
    }

    /** the short widget: the first part not yet done, and when all are done, a word saying so */
    static RemoteViews one(Context c, boolean wide) {
        RemoteViews v = new RemoteViews(c.getPackageName(), res(c, "widget_one", "layout"));
        JSONObject d = Reminder.data(c);
        St st = St.of(d);
        frame(c, v, st, false);
        v.setViewVisibility(id(c, "head"), View.GONE); // (one cell is not tall enough for a header and a whole row)
        ArrayList<JSONObject> rows = rows(d);
        int n = rows.size(), left = left(d, rows);
        v.setOnClickPendingIntent(id(c, "head"), open(c, 299, "all"));
        if (n == 0 || left == 0) {
            JSONObject r = new JSONObject();
            try { r.put("t", n == 0 ? "لا ورد بعد" : "أتممت أورادك اليوم").put("s", n == 0 ? "أضف ورداً من التطبيق" : "تقبّل الله منك").put("done", n > 0).put("go", "all").put("a", ""); } catch (Exception e) { }
            bind(c, v, r, true, false, false, st);
            v.setViewVisibility(id(c, "c"), n == 0 ? View.GONE : View.VISIBLE);
            v.setTextViewText(id(c, "pct"), n == 0 ? "" : "تمّ ✓");
            v.setOnClickPendingIntent(id(c, "row"), open(c, 297, "all"));
            return v;
        }
        v.setTextViewText(id(c, "pct"), n > 1 ? "بقي " + toArabic(left) + " من " + toArabic(n) : "");
        bind(c, v, rows.get(0), sameDay(d), wide, false, st);
        return v;
    }

    /**
     * A row drawn: its name and pages, and its buttons, in words when wide and as round icons otherwise
     * (▶ read, a microphone: recite from memory, ?: quiz, ✓✓: «أتممت» for the reading alone, while it is still owed, a filled ✓: done).
     * `inList`: a row of the list answers taps through the list's template; else each button has its own.
     */
    static void bind(Context c, RemoteViews v, JSONObject r, boolean same, boolean wide, boolean inList, St st) {
        boolean words = st.btn.equals("words") || (wide && !st.btn.equals("icons"));
        String k = st.k();
        boolean ok = same && r.optBoolean("done", false);
        String go = r.optString("go", "all"), act = same ? r.optString("a", "") : "ابدأ", cnt = same ? r.optString("n", "") : "";
        v.setTextViewText(id(c, "t"), r.optString("t", ""));
        v.setTextViewText(id(c, "s"), r.optString("s", "") + (!wide && cnt.length() > 0 ? " · " + cnt : ""));
        v.setTextColor(id(c, "t"), ok ? st.dim : st.text);
        v.setTextColor(id(c, "s"), st.sub); v.setTextColor(id(c, "n"), st.sub);
        v.setTextColor(id(c, "x"), st.accent); v.setTextColor(id(c, "a"), st.on);
        bg(c, v, "row", (ok ? "wrowd_" : "wrow_") + (st.dark ? "d" : "l"));
        bg(c, v, "f", "wicon_" + k); bg(c, v, "x", "wpilld_" + k); bg(c, v, "xb", "wline_" + k);
        bg(c, v, "a", "wpill_" + k); bg(c, v, "ab", "wcircle_" + k); bg(c, v, "c", "wcircle_" + k);
        v.setInt(id(c, "i"), "setColorFilter", st.accent); v.setInt(id(c, "xi"), "setColorFilter", st.accent);
        v.setInt(id(c, "ai"), "setColorFilter", st.on); v.setInt(id(c, "ci"), "setColorFilter", st.on);
        v.setViewVisibility(id(c, "f"), wide ? View.VISIBLE : View.GONE);
        v.setImageViewResource(id(c, "i"), res(c, icon(go), "drawable"));
        v.setViewVisibility(id(c, "n"), wide && cnt.length() > 0 ? View.VISIBLE : View.GONE);
        v.setTextViewText(id(c, "n"), cnt);
        boolean a = !ok && act.length() > 0;
        boolean x = st.done && same && !ok && r.optBoolean("x", true) && go.startsWith("go:") && !r.optString("s", "").startsWith("بعد");
        v.setViewVisibility(id(c, "a"), a && words ? View.VISIBLE : View.GONE);
        v.setViewVisibility(id(c, "ab"), a && !words ? View.VISIBLE : View.GONE);
        v.setTextViewText(id(c, "a"), act);
        v.setImageViewResource(id(c, "ai"), res(c, act.equals("سمّع") ? "wa_mic" : act.equals("اختبار") ? "wa_quiz" : "wa_play", "drawable"));
        v.setViewVisibility(id(c, "x"), x && words ? View.VISIBLE : View.GONE);
        v.setViewVisibility(id(c, "xb"), x && !words ? View.VISIBLE : View.GONE);
        v.setViewVisibility(id(c, "c"), ok ? View.VISIBLE : View.GONE);
        // a part that is done opens its wird; the others start at once
        String main = ok || act.length() == 0 ? sheetOf(go) : go, done = go.startsWith("go:") ? "done:" + go.substring(3) + "@" + r.optString("day", "") : "all";
        if (inList) {
            v.setOnClickFillInIntent(id(c, "row"), new Intent().putExtra("open", main));
            v.setOnClickFillInIntent(id(c, "x"), new Intent().putExtra("open", done));
            v.setOnClickFillInIntent(id(c, "xb"), new Intent().putExtra("open", done));
        } else {
            v.setOnClickPendingIntent(id(c, "row"), open(c, 296, main));
            PendingIntent pi = PendingIntent.getActivity(c, 294, doneIntent(c).putExtra("open", done), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            v.setOnClickPendingIntent(id(c, "x"), pi);
            v.setOnClickPendingIntent(id(c, "xb"), pi);
        }
    }

    static String icon(String go) {
        if (go.endsWith("near")) return "wi_near";
        if (go.endsWith("far")) return "wi_far";
        // (7.31: several of a kind, "go:thabit.2", "go:khatm.3": until 7.33 those rows were drawn with the icon of الجديد)
        if (go.contains("thabit")) return "wi_thabit";
        if (go.contains("khatm")) return "wi_khatm";
        return "wi_new";
    }
    static String sheetOf(String go) {
        // (7.31: several of a kind, "go:thabit.2": the sheet opened is that one's)
        String g = go.startsWith("go:") ? go.substring(3) : go;
        if (g.startsWith("thabit") || g.startsWith("khatm")) return g;
        if (go.equals("all")) return "all";
        return "hifz";
    }

    /** today: the weekday, the Hijri date (Umm al-Qura), and the Gregorian one */
    static String date() {
        try {
            android.icu.util.ULocale hl = new android.icu.util.ULocale("ar_AE@calendar=islamic-umalqura;numbers=arab");
            android.icu.text.SimpleDateFormat h = new android.icu.text.SimpleDateFormat("EEEE، d MMMM", hl);
            h.setCalendar(android.icu.util.Calendar.getInstance(hl));
            android.icu.text.SimpleDateFormat g = new android.icu.text.SimpleDateFormat("d MMMM", new android.icu.util.ULocale("ar_AE@numbers=arab"));
            java.util.Date t = new java.util.Date();
            return h.format(t) + " · " + g.format(t);
        } catch (Throwable e) { return ""; }
    }

    static int id(Context c, String name) { return res(c, name, "id"); }
    static int res(Context c, String name, String type) { return c.getResources().getIdentifier(name, type, c.getPackageName()); }

    static String toArabic(int n) {
        String s = String.valueOf(n), d = "٠١٢٣٤٥٦٧٨٩";
        StringBuilder b = new StringBuilder();
        for (char ch : s.toCharArray()) b.append(Character.isDigit(ch) ? d.charAt(ch - '0') : ch);
        return b.toString();
    }
}
