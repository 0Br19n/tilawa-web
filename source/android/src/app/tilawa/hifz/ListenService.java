package app.tilawa.hifz;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/**
 * (7.33, the owner: «السماع والشاشة مطفأة… يوقفها بعد فترة لو طول») The reciter's voice goes on with the screen off:
 * while it plays, the listening notification is this service's own (a foreground service of the "mediaPlayback"
 * kind), so the phone does not freeze or close the app, and it holds the processor and the Wi-Fi awake for the next
 * ayah to be fetched and started. Paused: the service ends and the notification stays as an ordinary one; closed: both
 * go. The sound itself is still played by the page (the WebView); this only keeps the app alive for it.
 */
public class ListenService extends Service {
    /** the notification to show (built by Listening.show) and whether the voice is playing */
    static volatile Notification note;
    static volatile boolean wanted;
    /** when the service ends: whether its notification stays (paused) or goes (closed) */
    static volatile boolean keepNote;
    static volatile ListenService me;
    private PowerManager.WakeLock wake;
    private WifiManager.WifiLock wifi;
    /** the processor is let go by itself after this long even if nothing ends the listening (a page that died) */
    private static final long HOLD_MS = 4L * 60 * 60 * 1000;

    /** (7.67) it stands still for a while, to go on by itself (a call; a lost line): the service stays */
    static volatile boolean held;
    /** a call that never ends, an app that never gives the sound back: after this long it is a pause like any other */
    static final long HELD_MAX_MS = 60L * 60 * 1000;
    private final android.os.Handler clock = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable tooLong = new Runnable() { public void run() { if (me == ListenService.this && held) { Listening.hand("pause"); end(true); } } };

    /** playing: the service starts (or takes the new notification). Returns false if the phone refused to start it. */
    static boolean play(Context c, Notification n) { return play(c, n, false); }
    static boolean play(Context c, Notification n, boolean hold) {
        note = n; wanted = true; held = hold;
        ListenService s = me;
        if (s != null) { s.show(); return true; }
        try {
            Intent i = new Intent(c, ListenService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
            return true;
        } catch (Exception e) { wanted = false; return false; } // (started from the background where that is not allowed)
    }
    /** paused or closed: the service ends; `keep`: the notification stays (it is then shown as an ordinary one) */
    static void end(boolean keep) {
        wanted = false; held = false; keepNote = keep;
        ListenService s = me;
        if (s == null) return; // (not created yet, if it was asked for a moment ago: onStartCommand ends it, by `keepNote`)
        try { s.stopForeground(keep ? Service.STOP_FOREGROUND_DETACH : Service.STOP_FOREGROUND_REMOVE); } catch (Exception e) { }
        me = null; // (7.67: played again before the phone has taken this one away: a new one is started, not this one shown)
        s.stopSelf();
    }
    /** the sound is given back: the processor is kept awake until the page has gone on (it then holds it itself) */
    static void awake() {
        ListenService s = me;
        if (s == null) return;
        try { s.make(); s.wake.acquire(20000); } catch (Exception e) { }
    }

    private void show() {
        Notification n = note;
        if (n == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(Listening.ID, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(Listening.ID, n);
        } catch (Exception e) {
            // (refused: the notification is shown as an ordinary one, and the listening goes on as before 7.33)
            try { ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(Listening.ID, n); } catch (Exception e2) { }
            stopSelf();
            return;
        }
        clock.removeCallbacks(tooLong);
        if (held) clock.postDelayed(tooLong, HELD_MAX_MS);
        // (during a call the phone may sleep; a lost line is asked again and again, and needs it awake)
        if (held && Listening.lostForNow) free(); else hold();
    }
    private void make() {
        if (wake != null) return;
        wake = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tilawa:listening");
        wake.setReferenceCounted(false);
    }
    private void hold() {
        try {
            make();
            wake.acquire(HOLD_MS);
            if (wifi == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) { wifi = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "tilawa:listening"); wifi.setReferenceCounted(false); }
            }
            if (wifi != null && !wifi.isHeld()) wifi.acquire();
        } catch (Exception e) { }
    }
    private void free() {
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Exception e) { }
        try { if (wifi != null && wifi.isHeld()) wifi.release(); } catch (Exception e) { }
    }

    @Override public void onCreate() { super.onCreate(); me = this; }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        // (a service started with startForegroundService must show its notification, even if it is to end at once)
        show();
        // (paused or closed between the asking and this start: ended as `end` would have ended it)
        if (!wanted) { try { stopForeground(keepNote ? Service.STOP_FOREGROUND_DETACH : Service.STOP_FOREGROUND_REMOVE); } catch (Exception e) { } stopSelf(); }
        return START_NOT_STICKY;
    }
    @Override public void onDestroy() { clock.removeCallbacks(tooLong); free(); if (me == this) me = null; super.onDestroy(); }
    /** the app swiped away from the recent apps: the page is gone, and nothing plays */
    @Override public void onTaskRemoved(Intent i) {
        wanted = false;
        try { stopForeground(Service.STOP_FOREGROUND_REMOVE); } catch (Exception e) { }
        stopSelf();
        super.onTaskRemoved(i);
    }
    @Override public IBinder onBind(Intent i) { return null; }
}
