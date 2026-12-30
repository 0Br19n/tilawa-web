package app.tilawa.hifz;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;

/**
 * السماع in the notifications: while the reciter's voice plays, a notification with the ayah and the reciter, and
 * buttons to go back, pause or play, go on, and stop. Its buttons come back here and are handed to the page
 * (window.onPlayerAction), which plays the audio. Shown and taken away by the page (Shell.listening).
 */
public class Listening extends BroadcastReceiver {
    static final String CHANNEL = "listening";
    static final int ID = 40;
    static java.lang.ref.WeakReference<MainActivity> act = new java.lang.ref.WeakReference<>(null);
    static MediaSession session;

    static void show(Context c, String title, String sub, boolean playing) { show(c, title, sub, "", playing ? "play" : "pause", -1, -1); }
    /**
     * (7.30) `more`: where the listening is in its passage ("الآية ٢ من ٥ · المقطع ١ من ٣"). `pos` and `dur` (ms; -1: not
     * known) draw the notification's bar: the page gives the whole passage as the length and the place in it, and the
     * system moves the bar on by the clock until the page says otherwise (a new ayah, a repeat, a pause).
     * (7.67) `state`: "play"; "pause" (by hand); "hold": it stands still and goes on by itself (a call, or a line that
     * is lost). Until 7.67 a call was a pause like any other: the service ended with it, and a phone with its screen off
     * then froze or closed the app before the call was over, so the listening never came back.
     */
    static void show(Context c, String title, String sub, String more, String state, long pos, long dur) {
        final boolean playing = "play".equals(state), hold = "hold".equals(state);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "الاستماع للقارئ", NotificationManager.IMPORTANCE_LOW));
        if (session == null) {
            session = new MediaSession(c, "tilawa");
            session.setCallback(new MediaSession.Callback() {
                // (7.67: each says what it asks for. Both were «toggle», so a headset that says «pause» on being taken
                // off began a listening that was paused, and a car that says «play» after a call paused one that played)
                @Override public void onPlay() { hand("play"); }
                @Override public void onPause() { hand("pause"); }
                @Override public void onSkipToNext() { hand("next"); }
                @Override public void onSkipToPrevious() { hand("prev"); }
                @Override public void onStop() { hand("stop"); }
            });
        }
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_STOP)
            .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, dur > 0 && pos >= 0 ? pos : PlaybackState.PLAYBACK_POSITION_UNKNOWN, playing ? 1f : 0f).build());
        android.media.MediaMetadata.Builder md = new android.media.MediaMetadata.Builder()
            .putString(android.media.MediaMetadata.METADATA_KEY_TITLE, title)
            .putString(android.media.MediaMetadata.METADATA_KEY_ARTIST, sub)
            .putString(android.media.MediaMetadata.METADATA_KEY_ALBUM, more);
        if (dur > 0) md.putLong(android.media.MediaMetadata.METADATA_KEY_DURATION, dur);
        session.setMetadata(md.build());
        session.setActive(true);
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 400, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int icon = c.getResources().getIdentifier("ic_stat", "drawable", c.getPackageName());
        Notification n = new Notification.Builder(c, CHANNEL)
            .setSmallIcon(icon)
            .setColor(0xFFD6B36A)
            .setContentTitle(title)
            .setContentText(sub)
            .setSubText(more.isEmpty() ? null : more)
            .setContentIntent(pi)
            .setOngoing(playing || hold)
            .setShowWhen(false)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setDeleteIntent(action(c, "stop", 4))
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_previous, "السابقة", action(c, "prev", 1)).build())
            .addAction(new Notification.Action.Builder(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "إيقاف مؤقت" : "تشغيل", playing ? action(c, "pause", 2) : action(c, "play", 5)).build())
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_next, "التالية", action(c, "next", 3)).build())
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", action(c, "stop", 4)).build())
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
            .build();
        // (7.33) playing: the notification is the listening service's own, which keeps the app alive with the screen
        // off (7.67: and so while it stands still to go on by itself); paused: the service ends and the notification
        // stays as an ordinary one
        watchNoisy(c, playing || hold);
        if (playing || hold) { if (!ListenService.play(c, n, hold)) nm.notify(ID, n); }
        else { ListenService.note = n; ListenService.end(true); nm.notify(ID, n); }
    }
    // ---------- the phone's sound ----------
    static android.media.AudioFocusRequest focusReq;
    /** what the sound was asked for: "play" (the reciter's voice), "mic" (a take); "": not asked for */
    static String kind = "";
    /** taken from the app for a while (a call, an alarm, a voice message): the phone says when it is given back */
    static volatile boolean lostForNow;
    /**
     * The phone's sound asked for (`k`: "play" or "mic") or given back (""). A call or another app's sound then tells the
     * page: «hold» (for a while), «resume» (given back), «lost» (for good). A message's tone (a short loss that may be
     * played under) pauses nothing. False: a call has the sound now; «resume» comes when it ends.
     * (7.67) "mic": other apps' music stops while a take is heard, and goes on after it: it was heard by the microphone.
     */
    static synchronized boolean sound(Context c, String k) {
        android.media.AudioManager am = (android.media.AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return true;
        // (asked again while a call has it: the phone is asked anew. Until 7.67 «تشغيل» then played over the call)
        if (!k.isEmpty() && focusReq != null && k.equals(kind) && !lostForNow) return true;
        if (focusReq != null) { am.abandonAudioFocusRequest(focusReq); focusReq = null; }
        lostForNow = false; kind = k;
        if (k.isEmpty()) return true;
        final android.media.AudioFocusRequest[] me = new android.media.AudioFocusRequest[1];
        final android.media.AudioFocusRequest r = me[0] = new android.media.AudioFocusRequest.Builder("mic".equals(k)
                ? android.media.AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE : android.media.AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAcceptsDelayedFocusGain(true)
            .setOnAudioFocusChangeListener(new android.media.AudioManager.OnAudioFocusChangeListener() {
                @Override public void onAudioFocusChange(int f) { changed(me[0], f); }
            }, new android.os.Handler(android.os.Looper.getMainLooper())).build();
        int got = am.requestAudioFocus(r);
        if (got == android.media.AudioManager.AUDIOFOCUS_REQUEST_DELAYED) { focusReq = r; lostForNow = true; return false; }
        if (got == android.media.AudioManager.AUDIOFOCUS_REQUEST_GRANTED) focusReq = r;
        return true;
    }
    private static void changed(android.media.AudioFocusRequest r, int f) {
        String a = null;
        synchronized (Listening.class) {
            if (r != focusReq) return; // (a request given back already)
            if (f == android.media.AudioManager.AUDIOFOCUS_LOSS) { focusReq = null; lostForNow = false; a = "lost"; }
            else if (f == android.media.AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { lostForNow = true; a = "hold"; }
            else if (f == android.media.AudioManager.AUDIOFOCUS_GAIN && lostForNow) { lostForNow = false; a = "resume"; }
        }
        if (a == null) return;
        if ("resume".equals(a)) ListenService.awake(); // (the page is to have the time to go on)
        hand(a);
    }
    /** what holds the microphone silent for this app: a call, or another app that records */
    static boolean micTaken(Context c) {
        android.media.AudioManager am = (android.media.AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return false;
        if (am.getMode() == android.media.AudioManager.MODE_IN_CALL) return true;
        if (android.os.Build.VERSION.SDK_INT >= 29)
            for (android.media.AudioRecordingConfiguration r : am.getActiveRecordingConfigurations()) if (r.isClientSilenced()) return true;
        return false;
    }
    /** (7.67) The headphones pulled out, or their Bluetooth gone: paused, as in every player. The reciter's voice went on
     *  from the phone's own loudspeaker. Only while something plays or is to go on by itself. */
    private static BroadcastReceiver noisy;
    private static void watchNoisy(Context c, boolean on) {
        Context app = c.getApplicationContext();
        if (on == (noisy != null)) return;
        try {
            if (on) {
                BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { hand("pause"); } };
                android.content.IntentFilter f = new android.content.IntentFilter(android.media.AudioManager.ACTION_AUDIO_BECOMING_NOISY);
                if (android.os.Build.VERSION.SDK_INT >= 33) app.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED); else app.registerReceiver(r, f);
                noisy = r;
            } else { BroadcastReceiver r = noisy; noisy = null; app.unregisterReceiver(r); }
        } catch (Exception e) { }
    }
    /** the page is gone (closed, or its process ended): nothing of it is left */
    static void gone(Context c) { sound(c, ""); hide(c); }
    static void hide(Context c) {
        // (the phone's sound is given back by the page itself: a listening begun right after this one has it already)
        watchNoisy(c, false);
        ListenService.end(false);
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(ID);
        if (session != null) { session.setActive(false); session.release(); session = null; }
    }
    private static PendingIntent action(Context c, String a, int code) {
        Intent i = new Intent(c, Listening.class).setAction("app.tilawa.hifz.LISTEN").putExtra("a", a);
        return PendingIntent.getBroadcast(c, 410 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static void hand(final String a) {
        final MainActivity m = act.get();
        if (m == null) return;
        m.runOnUiThread(new Runnable() { public void run() { m.listeningAction(a); } });
    }
    @Override public void onReceive(Context c, Intent i) {
        String a = i.getStringExtra("a");
        if (a == null) return;
        if (act.get() == null) { gone(c); return; } // the app is gone, and nothing plays: its notification goes too (its buttons did nothing)
        hand(a);
    }
}
