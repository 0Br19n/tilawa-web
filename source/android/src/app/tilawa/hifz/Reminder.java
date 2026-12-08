package app.tilawa.hifz;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The reminders the person set: each has a time, days of the week and a kind (the memorization wird, the khatm
 * wird, a quiz, or all wirds). One alarm per reminder, re-armed after it fires and after the phone restarts.
 *
 * They fire while the app is closed, so the app leaves here, whenever a wird changes, what is left of each wird
 * today ("today", for the day "day"), what it is on the days after ("next"), and whether today's is finished
 * ("done": then that reminder stays silent).
 *
 * Saved JSON: {"items":[{"on":true,"h":20,"m":30,"days":[0..6 (Sunday = 0)],"kind":"all|hifz|khatm|thabit|quiz"}],
 *              "day":"2026-12-3", "info":{"hifz":{"today":..,"next":..,"done":..}, "khatm":{...}}}
 */
public class Reminder extends BroadcastReceiver {
    static final String PREFS = "reminder";
    static final String CHANNEL = "wird";
    static final int MAX = 20;

    static void save(Context c, String json) {
        c.getSharedPreferences(PREFS, 0).edit().putString("json", json).putBoolean("on", false).apply();
        schedule(c);
        Wird.refresh(c); // the home-screen widget shows the same day's wirds
    }

    static PendingIntent alarmIntent(Context c, int i) {
        Intent it = new Intent(c, Reminder.class).setAction("app.tilawa.hifz.REMIND").putExtra("i", i);
        return PendingIntent.getBroadcast(c, 100 + i, it, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static JSONObject data(Context c) {
        try { return new JSONObject(c.getSharedPreferences(PREFS, 0).getString("json", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        // the single alarm of versions before this one
        am.cancel(PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction("app.tilawa.hifz.REMIND"),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        JSONArray items = data(c).optJSONArray("items");
        for (int i = 0; i < MAX; i++) {
            PendingIntent pi = alarmIntent(c, i);
            am.cancel(pi);
            JSONObject it = items == null ? null : items.optJSONObject(i);
            if (it == null || !it.optBoolean("on", false)) continue;
            long at = next(it);
            if (at > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    /** the next time this reminder is due: its time, on the first of its days that is still ahead */
    static long next(JSONObject it) {
        JSONArray days = it.optJSONArray("days");
        boolean[] on = new boolean[7];
        if (days == null || days.length() == 0) java.util.Arrays.fill(on, true);
        else for (int k = 0; k < days.length(); k++) { int d = days.optInt(k, -1); if (d >= 0 && d < 7) on[d] = true; }
        long now = System.currentTimeMillis();
        for (int add = 0; add < 8; add++) {
            Calendar t = Calendar.getInstance();
            t.add(Calendar.DAY_OF_YEAR, add);
            t.set(Calendar.HOUR_OF_DAY, it.optInt("h", 20));
            t.set(Calendar.MINUTE, it.optInt("m", 0));
            t.set(Calendar.SECOND, 0);
            t.set(Calendar.MILLISECOND, 0);
            if (t.getTimeInMillis() <= now + 1000) continue;
            if (on[t.get(Calendar.DAY_OF_WEEK) - 1]) return t.getTimeInMillis();
        }
        return 0;
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        if ("app.tilawa.hifz.REMIND".equals(intent.getAction())) notify(c, intent.getIntExtra("i", 0));
        schedule(c); // the next ones, or after boot / app update / the clock or the time zone changed
        Wird.refresh(c); // (the widget follows the day too)
    }

    static void notify(Context c, int i) {
        JSONObject d = data(c);
        JSONArray items = d.optJSONArray("items");
        JSONObject it = items == null ? null : items.optJSONObject(i);
        if (it == null || !it.optBoolean("on", false)) return;
        // the same day key the app uses (year-month-day, in the phone's own time)
        Calendar now = new java.util.GregorianCalendar(); // (the app's day key is Gregorian, whatever the phone's calendar)
        String key = now.get(Calendar.YEAR) + "-" + (now.get(Calendar.MONTH) + 1) + "-" + now.get(Calendar.DAY_OF_MONTH);
        boolean same = key.equals(d.optString("day", ""));
        JSONObject info = d.optJSONObject("info");
        if (info == null) info = new JSONObject();
        String kind = it.optString("kind", "all");
        String title, body;
        if ("quiz".equals(kind)) {
            title = "اختبر حفظك";
            body = "آية عشوائية من محفوظك والصفحة مخفية، وتكمل منها";
        } else {
            StringBuilder sb = new StringBuilder();
            boolean left = false, any = false;
            for (String w : "all".equals(kind) ? new String[]{"hifz", "thabit", "khatm"} : new String[]{kind}) {
                JSONObject x = info.optJSONObject(w);
                if (x == null) continue;
                any = true;
                boolean done = same && x.optBoolean("done", false);
                if (done) continue;
                left = true;
                String t = same ? x.optString("today", "") : x.optString("next", "");
                if (t.length() > 0) { if (sb.length() > 0) sb.append(" · "); sb.append(t); }
            }
            if (any && !left) return; // the wird is finished today
            title = "hifz".equals(kind) ? "ورد الحفظ" : "khatm".equals(kind) ? "ورد الختمة" : "thabit".equals(kind) ? "ورد التثبيت" : "حان وقت وردك";
            body = sb.length() > 0 ? sb.toString() : "افتح المصحف وابدأ وردك";
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "تذكير الورد اليومي", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("open", kind);
        PendingIntent pi = PendingIntent.getActivity(c, 200 + i, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, CHANNEL)
            .setSmallIcon(c.getResources().getIdentifier("ic_stat", "drawable", c.getPackageName()))
            .setColor(0xFFD6B36A)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build();
        nm.notify(10 + i, n);
    }
}
