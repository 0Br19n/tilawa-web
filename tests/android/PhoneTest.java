package app.tilawa.hifz;
import android.app.*; import android.content.*; import android.media.*; import android.media.session.*; import android.webkit.WebView;
import org.junit.*; import static org.junit.Assert.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*; import org.robolectric.android.controller.*;
import static org.robolectric.Shadows.shadowOf;
/** 7.67: the phone's side of the listening: a call, another app's sound, a headset's buttons, headphones pulled out, the
 *  app closed; on Android 14's own code (Robolectric). */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34, manifest = Config.NONE)
public class PhoneTest {
  ActivityController<MainActivity> c; MainActivity m; WebView web; AudioManager raw; ShadowAudioManager am; ServiceController<ListenService> sc;
  static final int LOSS = AudioManager.AUDIOFOCUS_LOSS, FOR_NOW = AudioManager.AUDIOFOCUS_LOSS_TRANSIENT, DUCK = AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK, GAIN = AudioManager.AUDIOFOCUS_GAIN;
  void idle() { ShadowLooper.idleMainLooper(); }
  /** what the page was told since the last time */
  String told() { idle(); String j = String.valueOf(shadowOf(web).getLastEvaluatedJavascript()); web.evaluateJavascript("-", null); java.util.regex.Matcher x = java.util.regex.Pattern.compile("onPlayerAction\\(\"(\\w+)\"").matcher(j); return x.find() ? x.group(1) : ""; }
  AudioFocusRequest req() { return am.getLastAudioFocusRequest().audioFocusRequest; }
  void phone(AudioFocusRequest r, int f) { try { java.lang.reflect.Field x = AudioFocusRequest.class.getDeclaredField("mFocusListener"); x.setAccessible(true); ((AudioManager.OnAudioFocusChangeListener) x.get(r)).onAudioFocusChange(f); } catch (Exception e) { throw new RuntimeException(e); } }
  void phone(int f) { phone(req(), f); }
  MediaSession.Callback buttons() throws Exception { java.lang.reflect.Field cb = MediaSession.class.getDeclaredField("mCallback"); cb.setAccessible(true); Object h = cb.get(Listening.session); java.lang.reflect.Field in = h.getClass().getDeclaredField("mCallback"); in.setAccessible(true); return (MediaSession.Callback) in.get(h); }
  boolean on() { return shadowOf(sc.get()).getLastForegroundNotification() != null && !shadowOf(sc.get()).isForegroundStopped() && !shadowOf(sc.get()).isStoppedBySelf(); }
  boolean awake() throws Exception { java.lang.reflect.Field w = ListenService.class.getDeclaredField("wake"); w.setAccessible(true); android.os.PowerManager.WakeLock l = (android.os.PowerManager.WakeLock) w.get(sc.get()); return l != null && l.isHeld(); }
  void unplug() { RuntimeEnvironment.getApplication().sendBroadcast(new Intent(AudioManager.ACTION_AUDIO_BECOMING_NOISY)); }
  void show(String st) { Listening.show(m, "البقرة ٦", "العفاسي", "", st, 1000, 5000); idle(); }
  void service() { sc = Robolectric.buildService(ListenService.class).create().startCommand(0, 1); idle(); }
  @Before public void up() throws Exception {
    c = Robolectric.buildActivity(MainActivity.class).create(); m = c.get(); idle();
    java.lang.reflect.Field f = MainActivity.class.getDeclaredField("web"); f.setAccessible(true); web = (WebView) f.get(m);
    raw = (AudioManager) m.getSystemService(Context.AUDIO_SERVICE); am = shadowOf(raw); told();
  }
  @After public void down() { try { if (!m.isDestroyed()) c.destroy(); } catch (Exception e) { } ListenService.me = null; }
  void playing() { assertTrue(Listening.sound(m, "play")); show("play"); service(); assertTrue(on()); told(); }

  @Test public void a_call_and_back() throws Exception { playing(); assertTrue(awake());
    phone(FOR_NOW); assertEquals("hold", told()); show("hold");
    assertTrue("the service stays through the call", on()); assertFalse("the phone may sleep in the call", awake());
    phone(GAIN); assertTrue("awake to go on", awake()); assertEquals("resume", told()); show("play"); assertTrue(on()); }
  @Test public void another_app_for_good() { playing(); phone(LOSS); assertEquals("lost", told()); show("pause"); assertFalse(on());
    AudioFocusRequest was = req(); assertTrue(Listening.sound(m, "play")); assertNotSame("«تشغيل»: asked anew", was, req()); }
  @Test public void a_messages_tone() { playing(); phone(DUCK); phone(GAIN); assertEquals("", told()); assertTrue(on()); }
  @Test public void begun_in_a_call() { am.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_DELAYED);
    assertFalse("not over the call", Listening.sound(m, "play")); phone(GAIN); assertEquals("and begins after it", "resume", told()); }
  @Test public void play_pressed_in_the_call() { playing(); phone(FOR_NOW); told(); show("hold"); AudioFocusRequest was = req();
    am.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_DELAYED); assertFalse(Listening.sound(m, "play")); assertNotSame(was, req());
    phone(was, GAIN); assertEquals("a request given back says nothing", "", told()); phone(GAIN); assertEquals("resume", told()); }
  @Test public void headset_buttons() throws Exception { playing(); buttons().onPause(); assertEquals("pause", told()); buttons().onPlay(); assertEquals("play", told()); buttons().onSkipToNext(); assertEquals("next", told()); }
  @Test public void headphones_out() { playing(); unplug(); assertEquals("pause", told()); show("pause"); unplug(); assertEquals("paused: nothing", "", told());
    show("hold"); unplug(); assertEquals("in a call: not from the loudspeaker after it", "pause", told()); Listening.hide(m); unplug(); assertEquals("", told()); }
  @Test public void a_take_and_the_reciter_in_it() { assertTrue(Listening.sound(m, "mic")); AudioFocusRequest r = req(); assertEquals(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE, r.getFocusGain());
    assertTrue(Listening.sound(m, "mic")); assertSame("not asked again", r, req()); Listening.hide(m); phone(FOR_NOW); assertEquals("hold", told()); phone(GAIN); assertEquals("resume", told());
    assertTrue(Listening.sound(m, "")); assertSame("given back: other apps go on", r, am.getLastAbandonedAudioFocusRequest()); }
  @Test public void mic_taken_by_a_call() { assertFalse(Listening.micTaken(m)); raw.setMode(AudioManager.MODE_IN_CALL); assertTrue(Listening.micTaken(m)); }
  @Test public void the_call_never_ends() { playing(); phone(FOR_NOW); show("hold"); told(); ShadowLooper.idleMainLooper(61, java.util.concurrent.TimeUnit.MINUTES); assertEquals("pause", told()); assertFalse(on()); }
  @Test public void line_lost_keeps_awake() throws Exception { playing(); show("hold"); assertTrue(on()); assertTrue(awake()); }
  @Test public void paused_and_played_at_once() { playing(); show("pause"); assertNull(ListenService.me); while (shadowOf(RuntimeEnvironment.getApplication()).getNextStartedService() != null) { } show("play");
    assertEquals("a new service is started, not the one going shown", ListenService.class.getName(), shadowOf(RuntimeEnvironment.getApplication()).getNextStartedService().getComponent().getClassName()); }
  @Test public void app_closed() { playing(); c.destroy(); assertTrue("the page, and its sound, go with the screen", shadowOf(web).wasDestroyCalled()); assertFalse(on()); assertNull(Listening.session); assertNotNull(am.getLastAbandonedAudioFocusRequest()); }
  @Test public void another_screen_is_left_alone() { MainActivity n = Robolectric.buildActivity(MainActivity.class).create().get(); idle(); c.destroy(); assertSame(n, Listening.act.get()); }
  @Test public void a_dead_apps_notification() { show("pause"); Listening.act = new java.lang.ref.WeakReference<>(null); new Listening().onReceive(m, new Intent().putExtra("a", "play"));
    assertEquals("goes at the first press", 0, shadowOf((NotificationManager) m.getSystemService(Context.NOTIFICATION_SERVICE)).size()); }
}
