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

/**
 * Daily ورد reminder: one alarm a day, re-armed after it fires and after the phone restarts.
 * It fires while the app is closed, so the app leaves three things here whenever the wird changes: what is left of
 * today's wird ("today", for the day "day"), what the wird is on the days after ("next"), and whether today's is
 * already finished ("done": then there is nothing to remind of).
 */
public class Reminder extends BroadcastReceiver {
    static final String PREFS = "reminder";
    static final String CHANNEL = "wird";

    static void save(Context c, boolean on, int h, int m, String title, String today, String next, String day, boolean done) {
        c.getSharedPreferences(PREFS, 0).edit().putBoolean("on", on).putInt("h", h).putInt("m", m)
            .putString("title", title).putString("today", today).putString("next", next).putString("day", day).putBoolean("done", done).apply();
        schedule(c);
    }

    static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, Reminder.class).setAction("app.tilawa.hifz.REMIND");
        return PendingIntent.getBroadcast(c, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void schedule(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, 0);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = alarmIntent(c);
        am.cancel(pi);
        if (!p.getBoolean("on", false)) return;
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, p.getInt("h", 20));
        t.set(Calendar.MINUTE, p.getInt("m", 0));
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis() + 1000) t.add(Calendar.DAY_OF_YEAR, 1);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), pi);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent.getAction();
        if ("app.tilawa.hifz.REMIND".equals(a)) notify(c);
        schedule(c); // next day, or after boot / app update
    }

    static void notify(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, 0);
        if (!p.getBoolean("on", false)) return;
        // the same day key the app uses (year-month-day, in the phone's own time)
        Calendar now = Calendar.getInstance();
        String key = now.get(Calendar.YEAR) + "-" + (now.get(Calendar.MONTH) + 1) + "-" + now.get(Calendar.DAY_OF_MONTH);
        boolean same = key.equals(p.getString("day", ""));
        if (same && p.getBoolean("done", false)) return; // today's wird is finished
        // ("body": what a version before this one saved, until the app is opened again)
        String body = same ? p.getString("today", "") : p.getString("next", p.getString("body", ""));
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "تذكير الورد اليومي", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, CHANNEL)
            .setSmallIcon(c.getResources().getIdentifier("ic_stat", "drawable", c.getPackageName()))
            .setColor(0xFFD6B36A)
            .setContentTitle(p.getString("title", "حان وقت وردك"))
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build();
        nm.notify(7, n);
    }
}
