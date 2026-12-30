package app.tilawa.hifz;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.ByteArrayOutputStream;
import android.content.Intent;
import org.json.JSONObject;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int MIC_REQ = 7;
    private static final int NOTIF_REQ = 8;
    private static final int SAVE_REQ = 21;
    private static final int OPEN_REQ = 22;
    private String pendingBackup;
    private WebView web;
    private volatile String pendingOpen = "";
    private PermissionRequest pending;

    // ---- the full listening model (68 MB): not in the APK, downloaded when the reader asks for it ----
    static final String FULL_PATH = "/v3/models/tilawa-v3-full-c16-l256-int8/";
    static final String FULL_URL = "https://tilawa.dev" + FULL_PATH + "1/";
    volatile String fullState = "none";
    /** (the v3 model has a folder of its own: a v2 one downloaded before 7.10 is in "full-model", removed at start) */
    java.io.File fullDir() { return new java.io.File(getFilesDir(), "full-model-v3"); }
    static void delTree(java.io.File f) { java.io.File[] k = f.listFiles(); if (k != null) for (java.io.File c : k) delTree(c); f.delete(); }
    /** what a file of the model must hash to, as the bundled engine manifest says */
    String shaOf(String rel) {
        try (InputStream in = getAssets().open("www/v6/manifest.json")) {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            org.json.JSONArray files = new org.json.JSONObject(b.toString("UTF-8")).getJSONArray("files");
            for (int i = 0; i < files.length(); i++) { org.json.JSONObject f = files.getJSONObject(i); if (f.getString("path").equals(rel)) return f.getString("sha256"); }
        } catch (Exception e) { }
        return null;
    }
    void checkFull() {
        java.io.File m = new java.io.File(fullDir(), "1/model.onnx"), j = new java.io.File(fullDir(), "1/manifest.json");
        if (!fullState.startsWith("dl:")) fullState = m.isFile() && j.isFile() ? "ready" : "none";
    }
    synchronized void startFullDownload() {
        if (fullState.startsWith("dl:") || "ready".equals(fullState)) return;
        fullState = "dl:0";
        new Thread(new Runnable() { public void run() {
            java.io.File dir = new java.io.File(fullDir(), "1"), tmp = new java.io.File(getCacheDir(), "full-dl");
            try {
                delTree(tmp); tmp.mkdirs(); dir.mkdirs();
                String[] names = { "manifest.json", "model.onnx" };
                long total = 0, done = 0;
                for (String n : names) {
                    String want = shaOf("models/tilawa-v3-full-c16-l256-int8/1/" + n);
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(FULL_URL + n).openConnection();
                    c.setConnectTimeout(20000); c.setReadTimeout(30000);
                    if (c.getResponseCode() != 200) throw new Exception("http " + c.getResponseCode());
                    long len = c.getContentLengthLong();
                    if (n.equals("model.onnx")) total = len > 0 ? len : 68114094L;
                    java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                    java.io.File out = new java.io.File(tmp, n);
                    try (InputStream in = c.getInputStream(); java.io.FileOutputStream o = new java.io.FileOutputStream(out)) {
                        byte[] buf = new byte[65536]; int k;
                        while ((k = in.read(buf)) > 0) {
                            o.write(buf, 0, k); md.update(buf, 0, k);
                            if (total > 0) { done += k; fullState = "dl:" + Math.min(99, (int) (done * 100 / total)); }
                        }
                    }
                    StringBuilder hex = new StringBuilder(); for (byte x : md.digest()) hex.append(String.format("%02x", x));
                    if (want != null && !want.equals(hex.toString())) throw new Exception("bad file");
                }
                for (String n : names) if (!new java.io.File(tmp, n).renameTo(new java.io.File(dir, n))) throw new Exception("move");
                fullState = "ready";
            } catch (Exception e) {
                fullState = "err:" + e.getMessage();
            } finally { delTree(tmp); }
        }}).start();
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        // what a tapped reminder or widget row asked for, once: not again when the phone brings the app back by itself
        // (after closing it in the background) or when it is opened from the recent apps
        Intent li = getIntent();
        boolean fresh = b == null && li != null && (li.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0;
        pendingOpen = fresh && li.getStringExtra("open") != null ? li.getStringExtra("open") : "";
        if (li != null) li.removeExtra("open");
        // (7.33: the screen is kept on only while the page asks for it, during a recitation: Shell.keepOn)
        // the v2 full model (before 7.10) does not work with the v3 engine: its 68 MB are freed
        final java.io.File oldFull = new java.io.File(getFilesDir(), "full-model");
        if (oldFull.exists()) new Thread(new Runnable() { public void run() { delTree(oldFull); } }).start();
        // (engine 3.x has one model: a v3 «full» model downloaded before is of no use, its 68 MB are freed)
        final java.io.File oldFull3 = fullDir();
        if (oldFull3.exists()) new Thread(new Runnable() { public void run() { delTree(oldFull3); } }).start();
        checkFull();
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath();
                if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
                // (nothing outside the app's own pages and the downloaded model is ever served)
                if (path.contains("..")) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new java.io.ByteArrayInputStream(new byte[0]));
                try {
                    // the full listening model is downloaded on request, into the app's own files
                    InputStream in = path.startsWith(FULL_PATH) ? new java.io.FileInputStream(new java.io.File(fullDir(), path.substring(FULL_PATH.length())))
                        : getAssets().open("www" + path);
                    Map<String, String> h = new HashMap<>();
                    h.put("Access-Control-Allow-Origin", "*");
                    h.put("Cache-Control", "no-cache");
                    // cross-origin isolation lets the engine use several CPU cores
                    h.put("Cross-Origin-Opener-Policy", "same-origin");
                    h.put("Cross-Origin-Embedder-Policy", "require-corp");
                    h.put("Cross-Origin-Resource-Policy", "same-origin");
                    return new WebResourceResponse(mime(path), null, 200, "OK", h, in);
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), null);
                }
            }
            /** (7.33) The page's own process was closed by the phone (short of memory) or crashed: without this the whole
             *  app is closed with it, or stays as a blank screen. The screen is built again, as on opening. */
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                if (v != web) return true;
                try { android.view.ViewParent par = web.getParent(); if (par instanceof android.view.ViewGroup) ((android.view.ViewGroup) par).removeView(web); web.destroy(); } catch (Exception e) { }
                web = null;
                Listening.gone(MainActivity.this);
                try { recreate(); } catch (Exception e) { finish(); }
                return true;
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                // a link out of the app (the new version's download): the phone's browser opens it
                if ("https".equals(u.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) {}
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest req) {
                runOnUiThread(new Runnable() { public void run() {
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        req.grant(req.getResources());
                    } else {
                        pending = req;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_REQ);
                    }
                }});
            }
        });
        Listening.act = new java.lang.ref.WeakReference<>(this);
        web.addJavascriptInterface(new Object() {
            /** the trial app, installed beside the app (build.sh, TRIAL) */
            @android.webkit.JavascriptInterface
            public boolean trial() { return getPackageName().endsWith(".next"); }
            // the WebView always reports a light system theme (the app theme is a light one), so the page asks here
            @android.webkit.JavascriptInterface
            public boolean night() {
                return (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                    == android.content.res.Configuration.UI_MODE_NIGHT_YES;
            }
            @android.webkit.JavascriptInterface
            public void theme(final boolean dark) { themeColor(dark, dark ? "#0C1211" : "#F7F5EF"); }
            /** the phone's bars and the page behind the app in the background chosen in المظهر */
            @android.webkit.JavascriptInterface
            public void themeColor(final boolean dark, final String hex) {
                int c;
                try { c = android.graphics.Color.parseColor(hex); } catch (Exception e) { c = dark ? 0xFF0C1211 : 0xFFF7F5EF; }
                final int bgc = c | 0xFF000000;
                runOnUiThread(new Runnable() { public void run() {
                    int bg = bgc;
                    getWindow().setStatusBarColor(bg);
                    getWindow().setNavigationBarColor(bg);
                    android.view.View d = getWindow().getDecorView();
                    int f = d.getSystemUiVisibility();
                    int light = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    d.setSystemUiVisibility(dark ? (f & ~light) : (f | light));
                    if (web != null) web.setBackgroundColor(bg);
                }});
            }
            @android.webkit.JavascriptInterface
            public void setReminders(String json, boolean ask) {
                boolean on = json.contains("\"on\":true");
                if (on && ask && android.os.Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                    runOnUiThread(new Runnable() { public void run() {
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, NOTIF_REQ);
                    }});
                }
                Reminder.save(MainActivity.this, json);
            }
            /** what a tapped reminder asked to open ("quiz", "hifz", "khatm", "all"), once */
            /** the phone's list of apps exempt from battery saving, where the reader can let the reminders through */
            @android.webkit.JavascriptInterface
            public void battery() {
                runOnUiThread(new Runnable() { public void run() {
                    try { startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
                    catch (Exception e) { try { startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS)); } catch (Exception e2) { } }
                }});
            }
            /** the notification of the reciter's voice (and, from 7.33, the service that keeps it playing with the screen off) */
            @android.webkit.JavascriptInterface
            public void listening(final String title, final String sub, final boolean playing, final boolean on) {
                runOnUiThread(new Runnable() { public void run() {
                    if (on) Listening.show(MainActivity.this, title, sub, playing); else Listening.hide(MainActivity.this);
                }});
            }
            /** (7.41) the new player's sound is not paused by the phone itself for a call: the phone's sound is asked for
             *  here ("play", or "mic" for a take; "": given back), and the page is told when a call (or another app's
             *  sound) takes it and when it comes back. False: a call has it now, and «resume» comes when it ends. */
            @android.webkit.JavascriptInterface
            public boolean sound(String kind) { try { return Listening.sound(MainActivity.this, kind); } catch (Exception e) { return true; } }
            /** (7.67) the microphone gives this app only silence: a call, or another app, has it */
            @android.webkit.JavascriptInterface
            public boolean micTaken() { try { return Listening.micTaken(MainActivity.this); } catch (Exception e) { return false; } }
            /** (7.30) the same, with where the listening is in its passage and the bar's place and length in ms (-1: not known);
             *  (7.67) `state`: "play", "pause", or "hold" (it stands still and goes on by itself) */
            @android.webkit.JavascriptInterface
            public void listening3(final String title, final String sub, final String more, final String state, final double pos, final double dur) {
                runOnUiThread(new Runnable() { public void run() { Listening.show(MainActivity.this, title, sub, more == null ? "" : more, state, (long) pos, (long) dur); }});
            }
            /** the screen kept on, or left to the phone's own timeout: the page asks for it while a recitation is listened to */
            @android.webkit.JavascriptInterface
            public void keepOn(final boolean on) {
                runOnUiThread(new Runnable() { public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }});
            }
            /** the parts counted as read from the widget since the app last asked ("far@2026-12-8,khatm@…"), once */
            @android.webkit.JavascriptInterface
            public String takeDone() {
                android.content.SharedPreferences sp = getSharedPreferences(Reminder.PREFS, 0);
                String o = sp.getString("done", "");
                if (o.length() > 0) sp.edit().remove("done").commit();
                return o;
            }
            @android.webkit.JavascriptInterface
            public String takeOpen() {
                String o = pendingOpen; pendingOpen = ""; return o == null ? "" : o;
            }
            @android.webkit.JavascriptInterface
            public void saveBackup(final String name, final String json) {
                runOnUiThread(new Runnable() { public void run() {
                    pendingBackup = json;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                    try { startActivityForResult(i, SAVE_REQ); } catch (Exception e) { pendingBackup = null; }
                }});
            }
            /** a take's summary sent on (WhatsApp, a message…) through the phone's own share sheet */
            @android.webkit.JavascriptInterface
            public void share(final String text) {
                runOnUiThread(new Runnable() { public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                    try { startActivity(Intent.createChooser(i, "مشاركة")); } catch (Exception e) { }
                }});
            }
            /** the full listening model: "ready", "none", "dl:<percent>" or "err:<reason>" */
            @android.webkit.JavascriptInterface
            public String fullState() { return fullState; }
            @android.webkit.JavascriptInterface
            public void fullDownload() { startFullDownload(); }
            @android.webkit.JavascriptInterface
            public void fullRemove() { if (fullState.startsWith("dl:")) return; delTree(fullDir()); fullDir().mkdirs(); fullState = "none"; }
            /** a take's recording, sent from the page in pieces (the bridge carries text), then shared as a file */
            private java.io.FileOutputStream shareOut; private java.io.File shareFile;
            @android.webkit.JavascriptInterface
            public void fileBegin(String name) {
                try {
                    if (shareOut != null) shareOut.close();
                    java.io.File d = Shared.dir(MainActivity.this);
                    java.io.File[] old = d.listFiles(); if (old != null) for (java.io.File f : old) f.delete();
                    shareFile = new java.io.File(d, name.replaceAll("[^A-Za-z0-9._-]", "_"));
                    shareOut = new java.io.FileOutputStream(shareFile);
                } catch (Exception e) { shareOut = null; }
            }
            @android.webkit.JavascriptInterface
            public void fileChunk(String b64) {
                try { if (shareOut != null) shareOut.write(android.util.Base64.decode(b64, android.util.Base64.DEFAULT)); } catch (Exception e) { }
            }
            @android.webkit.JavascriptInterface
            public void shareFile(final String text, final String mime) {
                try { if (shareOut != null) shareOut.close(); } catch (Exception e) { }
                shareOut = null;
                final java.io.File f = shareFile;
                if (f == null || !f.isFile()) { share(text); return; }
                runOnUiThread(new Runnable() { public void run() {
                    Uri u = Uri.parse("content://" + Shared.auth(MainActivity.this) + "/" + f.getName());
                    Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_TEXT, text)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(android.content.ClipData.newRawUri("", u));
                    try { startActivity(Intent.createChooser(i, "مشاركة").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); } catch (Exception e) { }
                }});
            }
            /** the weekly backup, written quietly to Download/Tilawa (replacing the last one); where it went, or "" */
            @android.webkit.JavascriptInterface
            public String autoBackup(String json) {
                // (a trial copy installed beside the app keeps its own, and leaves the app's alone)
                String home = "app.tilawa.hifz".equals(getPackageName()) ? "Tilawa" : "Tilawa-trial";
                String name = "tilawa-backup.json";
                try {
                    byte[] bytes = json.getBytes("UTF-8");
                    if (android.os.Build.VERSION.SDK_INT >= 29) {
                        android.content.ContentResolver cr = getContentResolver();
                        Uri col = android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                        String dir = android.os.Environment.DIRECTORY_DOWNLOADS + "/" + home + "/";
                        Uri uri = null;
                        long had = 0;
                        try (android.database.Cursor q = cr.query(col, new String[]{ android.provider.MediaStore.MediaColumns._ID, android.provider.MediaStore.MediaColumns.SIZE },
                                android.provider.MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + android.provider.MediaStore.MediaColumns.RELATIVE_PATH + "=?",
                                new String[]{ name, dir }, null)) {
                            if (q != null && q.moveToFirst()) { uri = android.content.ContentUris.withAppendedId(col, q.getLong(0)); had = q.getLong(1); }
                        }
                        // (review 12-24) The copy about to be written over is more than twice this one: the app's data
                        // was most likely cleared, and that copy is the good one. It is kept beside the new, under
                        // another name (one such copy: a later large one replaces it).
                        if (uri != null && had > 4096 && had > 2L * bytes.length) {
                            try {
                                String old = "tilawa-backup-previous.json";
                                Uri ou = null;
                                try (android.database.Cursor q = cr.query(col, new String[]{ android.provider.MediaStore.MediaColumns._ID },
                                        android.provider.MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + android.provider.MediaStore.MediaColumns.RELATIVE_PATH + "=?",
                                        new String[]{ old, dir }, null)) {
                                    if (q != null && q.moveToFirst()) ou = android.content.ContentUris.withAppendedId(col, q.getLong(0));
                                }
                                if (ou == null) {
                                    android.content.ContentValues v = new android.content.ContentValues();
                                    v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, old);
                                    v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/json");
                                    v.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, dir);
                                    ou = cr.insert(col, v);
                                }
                                if (ou != null) try (java.io.InputStream in = cr.openInputStream(uri); OutputStream o = cr.openOutputStream(ou, "wt")) {
                                    byte[] buf = new byte[65536]; int n;
                                    while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                                }
                            } catch (Exception e) { /* the backup itself goes on */ }
                        }
                        if (uri == null) {
                            android.content.ContentValues v = new android.content.ContentValues();
                            v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
                            v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/json");
                            v.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, dir);
                            uri = cr.insert(col, v);
                        }
                        if (uri == null) return "";
                        try (OutputStream o = cr.openOutputStream(uri, "wt")) { o.write(bytes); }
                        return "Download/" + home + "/" + name;
                    }
                    java.io.File f = new java.io.File(getExternalFilesDir(null), name);
                    if (f.isFile() && f.length() > 4096 && f.length() > 2L * bytes.length) {
                        java.io.File old = new java.io.File(getExternalFilesDir(null), "tilawa-backup-previous.json");
                        old.delete(); f.renameTo(old);
                    }
                    try (OutputStream o = new java.io.FileOutputStream(f)) { o.write(bytes); }
                    return f.getAbsolutePath();
                } catch (Exception e) { return ""; }
            }
            @android.webkit.JavascriptInterface
            public void openBackup() {
                runOnUiThread(new Runnable() { public void run() {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                    try { startActivityForResult(i, OPEN_REQ); } catch (Exception e) { }
                }});
            }
        }, "Shell");
        // (a saved state that holds no page — after the page's process was closed by the phone and the screen built
        // anew — restores nothing: the app is then opened from its start, not left as an empty screen)
        if (b == null || web.restoreState(b) == null) web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        Uri uri = (result == RESULT_OK && data != null) ? data.getData() : null;
        if (web == null) return;
        if (code == SAVE_REQ) {
            boolean ok = false;
            if (uri != null && pendingBackup != null) {
                try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) {
                    o.write(pendingBackup.getBytes("UTF-8"));
                    ok = true;
                } catch (Exception e) { ok = false; }
            }
            pendingBackup = null;
            if (uri != null) web.evaluateJavascript("window.onBackupSaved && window.onBackupSaved(" + ok + ")", null);
        } else if (code == OPEN_REQ && uri != null) {
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                String text = bo.toString("UTF-8");
                web.evaluateJavascript("window.onBackupFile && window.onBackupFile(" + JSONObject.quote(text) + ")", null);
            } catch (Exception e) {
                web.evaluateJavascript("window.onBackupFile && window.onBackupFile('')", null);
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code != MIC_REQ || pending == null) return; // the notification permission needs no follow-up
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) pending.grant(pending.getResources());
        else pending.deny();
        pending = null;
    }

    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("window.onBack ? window.onBack() : false", new android.webkit.ValueCallback<String>() {
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) MainActivity.super.onBackPressed();
            }
        });
    }

    // the phone switched between day and night while the app is open
    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String o = i.getStringExtra("open");
        i.removeExtra("open");
        if (o != null && web != null) { pendingOpen = o; web.evaluateJavascript("window.onOpenFrom && window.onOpenFrom()", null); }
    }

    /** a button of the listening notification: handed to the page, which plays the audio */
    void listeningAction(String a) {
        if (web != null) web.evaluateJavascript("window.onPlayerAction && window.onPlayerAction(" + JSONObject.quote(a) + ")", null);
    }
    @Override protected void onDestroy() {
        // (another screen of the app may have been opened already: what is its own is left to it)
        if (Listening.act.get() == this) { Listening.gone(this); Listening.act = new java.lang.ref.WeakReference<>(null); }
        // (7.67) the page goes with its screen. It was left behind, and with the app closed from the recent apps the
        // reciter's voice (or the microphone) went on in it until the phone closed the app itself, with nothing to stop it by
        final WebView w = web;
        web = null;
        if (w != null) try { android.view.ViewParent par = w.getParent(); if (par instanceof android.view.ViewGroup) ((android.view.ViewGroup) par).removeView(w); w.destroy(); } catch (Exception e) { }
        super.onDestroy();
    }
    @Override protected void onPause() {
        // the widget is seen only once the app is left: it is told now what each row becomes after «أتممت»
        if (web != null) web.evaluateJavascript("window.onAppHide && window.onAppHide()", null);
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.onWidgetDone && window.onWidgetDone()", null);
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration c) {
        super.onConfigurationChanged(c);
        if (web != null) web.evaluateJavascript("window.onSystemTheme && window.onSystemTheme()", null);
    }
    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); if (web != null) web.saveState(o); }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }
}
