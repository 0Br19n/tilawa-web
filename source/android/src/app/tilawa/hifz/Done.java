package app.tilawa.hifz;

import android.app.Activity;
import android.content.DialogInterface;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

/**
 * What a tap on the home-screen widget's list lands on. «أتممت» asks here, over the home screen, and counts the
 * reading without opening the app (Wird.markRead); any other tap is passed on to the app.
 */
public class Done extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        String o = getIntent().getStringExtra("open");
        if (o == null || !o.startsWith("done:")) {
            startActivity(Wird.openIntent(this).putExtra("open", o == null ? "all" : o));
            finish(); overridePendingTransition(0, 0);
            return;
        }
        String[] p = o.substring(5).split("@");
        final String g = p[0], day = p.length > 1 ? p[1] : "";
        if (!Wird.today().equals(day)) { // a widget still showing another day
            Toast.makeText(this, "بدأ يوم جديد، لم يُحسب شيء", Toast.LENGTH_LONG).show();
            Wird.refresh(this); finish(); return;
        }
        // (7.31: several of a kind, "thabit.2", "khatm.3". Until 7.33 a second ورد تثبيت was asked about as «ورد الختمة»,
        // and a second khatma with the words of the other wirds: each is named now as its row in the widget names it)
        final boolean khatm = g.startsWith("khatm"), thabit = g.startsWith("thabit");
        String own = "";
        int ofKind = 0;
        try {
            org.json.JSONArray rows = Reminder.data(this).optJSONArray("rows");
            for (int i = 0; rows != null && i < rows.length(); i++) {
                org.json.JSONObject r = rows.optJSONObject(i);
                if (r == null) continue;
                if (r.optString("k", "").equals(khatm ? "khatm" : thabit ? "thabit" : "hifz")) ofKind++;
                if (r.optString("go", "").equals("go:" + g)) own = r.optString("t", "");
            }
        } catch (Exception e) { }
        String name = g.equals("new") ? "الجديد" : g.equals("near") ? "الجوار" : g.equals("far") ? "المراجعة"
            : (ofKind > 1 || g.indexOf('.') >= 0) && own.length() > 0 ? own : thabit ? "ورد التثبيت" : "ورد الختمة";
        // the widget's own look, not the phone's stock dialog: its ground, its accent, rounded like it
        boolean dark = Wird.St.of(Reminder.data(this)).dark;
        final float dp = getResources().getDisplayMetrics().density;
        int ground = dark ? 0xFF161E1C : 0xFFFFFFFF, ink = dark ? 0xFFECE5D3 : 0xFF1A2220, soft = dark ? 0xFF8C9A95 : 0xFF6E7A76, gold = dark ? 0xFFD6B36A : 0xFFA9812F;
        android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL);
        box.setLayoutDirection(android.view.View.LAYOUT_DIRECTION_RTL);
        box.setPadding((int) (22 * dp), (int) (22 * dp), (int) (22 * dp), (int) (16 * dp));
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
        bg.setColor(ground); bg.setCornerRadius(24 * dp); bg.setStroke((int) dp, dark ? 0xFF24302D : 0xFFE3DFD4);
        box.setBackground(bg);
        android.widget.TextView t = new android.widget.TextView(this);
        t.setText(khatm ? "أتممت " + name + "؟" : "أتممت قراءة " + name + "؟"); t.setTextColor(ink); t.setTextSize(18); t.setTypeface(null, android.graphics.Typeface.BOLD);
        android.widget.TextView m = new android.widget.TextView(this);
        m.setText(khatm ? "تُحسب صفحات ورد اليوم مقروءة، وتنتقل الختمة إلى ما بعدها." : "تُحسب قراءته منتهية اليوم. وإن كان له تسميع أو اختبار فيبقى عليك.");
        m.setTextColor(soft); m.setTextSize(14); m.setLineSpacing(4 * dp, 1f); m.setPadding(0, (int) (8 * dp), 0, (int) (18 * dp));
        android.widget.LinearLayout row = new android.widget.LinearLayout(this);
        row.setLayoutDirection(android.view.View.LAYOUT_DIRECTION_RTL);
        android.widget.TextView yes = new android.widget.TextView(this), no = new android.widget.TextView(this);
        android.graphics.drawable.GradientDrawable yb = new android.graphics.drawable.GradientDrawable(); yb.setColor(gold); yb.setCornerRadius(14 * dp);
        android.graphics.drawable.GradientDrawable nb = new android.graphics.drawable.GradientDrawable(); nb.setColor(dark ? 0xFF1D2926 : 0xFFEFECE4); nb.setCornerRadius(14 * dp);
        yes.setText("نعم، قرأته"); yes.setTextColor(0xFF17130A); yes.setBackground(yb); no.setText("لا"); no.setTextColor(ink); no.setBackground(nb);
        for (android.widget.TextView x : new android.widget.TextView[]{ yes, no }) { x.setGravity(android.view.Gravity.CENTER); x.setTextSize(15); x.setTypeface(null, android.graphics.Typeface.BOLD); x.setPadding(0, (int) (13 * dp), 0, (int) (13 * dp)); }
        android.widget.LinearLayout.LayoutParams ly = new android.widget.LinearLayout.LayoutParams(0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1.4f), ln = new android.widget.LinearLayout.LayoutParams(0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        ln.setMarginStart((int) (10 * dp));
        row.addView(yes, ly); row.addView(no, ln);
        box.addView(t); box.addView(m); box.addView(row);
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        d.setContentView(box);
        if (d.getWindow() != null) {
            d.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0));
            d.getWindow().setLayout((int) Math.min(getResources().getDisplayMetrics().widthPixels - 48 * dp, 360 * dp), android.view.ViewGroup.LayoutParams.WRAP_CONTENT);
        }
        yes.setOnClickListener(new android.view.View.OnClickListener() { public void onClick(android.view.View v) {
            boolean ok = Wird.markRead(Done.this, g, day);
            Toast.makeText(Done.this, ok ? "حُسبت القراءة ✓" : "افتح التطبيق ليتحدّث الودجت", Toast.LENGTH_SHORT).show();
            if (!ok) Wird.refresh(Done.this);
            d.dismiss();
        }});
        no.setOnClickListener(new android.view.View.OnClickListener() { public void onClick(android.view.View v) { d.dismiss(); } });
        d.setOnDismissListener(new DialogInterface.OnDismissListener() { public void onDismiss(DialogInterface x) { finish(); overridePendingTransition(0, 0); } });
        d.show();
    }
}
