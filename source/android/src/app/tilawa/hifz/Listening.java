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

    static void show(Context c, String title, String sub, boolean playing) { show(c, title, sub, "", playing, -1, -1); }
    /**
     * (7.30) `more`: where the listening is in its passage ("الآية ٢ من ٥ · المقطع ١ من ٣"). `pos` and `dur` (ms; -1: not
     * known) draw the notification's bar: the page gives the whole passage as the length and the place in it, and the
     * system moves the bar on by the clock until the page says otherwise (a new ayah, a repeat, a pause).
     */
    static void show(Context c, String title, String sub, String more, boolean playing, long pos, long dur) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "الاستماع للقارئ", NotificationManager.IMPORTANCE_LOW));
        if (session == null) {
            session = new MediaSession(c, "tilawa");
            session.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { hand("toggle"); }
                @Override public void onPause() { hand("toggle"); }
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
            .setOngoing(playing)
            .setShowWhen(false)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setDeleteIntent(action(c, "stop", 4))
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_previous, "السابقة", action(c, "prev", 1)).build())
            .addAction(new Notification.Action.Builder(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "إيقاف مؤقت" : "تشغيل", action(c, "toggle", 2)).build())
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_next, "التالية", action(c, "next", 3)).build())
            .addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", action(c, "stop", 4)).build())
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
            .build();
        // (7.33) playing: the notification is the listening service's own, which keeps the app alive with the screen
        // off; paused: the service ends and the notification stays as an ordinary one
        if (playing) { if (!ListenService.play(c, n)) nm.notify(ID, n); }
        else { ListenService.note = n; ListenService.end(true); nm.notify(ID, n); }
    }
    static android.media.AudioFocusRequest focusReq;
    static boolean lostForNow;
    /** A call or another app's sound: the page pauses («pause») and plays on when it ends («resume»). A message's tone
     *  (a short loss that may be played under) pauses nothing. */
    static void focus(Context c, boolean on) {
        android.media.AudioManager am = (android.media.AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        if (!on) { if (focusReq != null) { am.abandonAudioFocusRequest(focusReq); focusReq = null; } lostForNow = false; return; }
        if (focusReq != null) return;
        focusReq = new android.media.AudioFocusRequest.Builder(android.media.AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setOnAudioFocusChangeListener(new android.media.AudioManager.OnAudioFocusChangeListener() {
                @Override public void onAudioFocusChange(int f) {
                    if (f == android.media.AudioManager.AUDIOFOCUS_LOSS) { focusReq = null; lostForNow = false; hand("pause"); }
                    else if (f == android.media.AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { lostForNow = true; hand("pause"); }
                    else if (f == android.media.AudioManager.AUDIOFOCUS_GAIN && lostForNow) { lostForNow = false; hand("resume"); }
                }
            }).build();
        if (am.requestAudioFocus(focusReq) != android.media.AudioManager.AUDIOFOCUS_REQUEST_GRANTED) focusReq = null;
    }
    static void hide(Context c) {
        focus(c, false);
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
        if (act.get() == null) { if ("stop".equals(a)) hide(c); return; } // the app is gone: nothing plays
        hand(a);
    }
}
