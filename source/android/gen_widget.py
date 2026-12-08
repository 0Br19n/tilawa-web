# the widget's coloured pieces, for each look the settings offer: theme (d/l) x accent (g e b r s) [x opacity x corners]
import os
D = "res/drawable"
ACC = {"d": {"g": "D6B36A", "e": "7FC8A0", "b": "8AB4F0", "r": "E59AA8", "s": "D8DEE0"},
       "l": {"g": "9A7424", "e": "2E7D5B", "b": "2F64B5", "r": "B24A62", "s": "4A5559"}}
BG = {"d": ("142019", "0A100F"), "l": ("FDFBF5", "F2EDE0")}
ALPHA = {100: "FF", 70: "B8", 40: "66"}
H = '<?xml version="1.0" encoding="utf-8"?>\n'
NS = 'xmlns:android="http://schemas.android.com/apk/res/android"'
def w(name, body): open(os.path.join(D, name + ".xml"), "w").write(H + body + "\n")
for t in "dl":
    ink = "ECE5D3" if t == "d" else "1A2220"
    w(f"wrow_{t}", f'<shape {NS} android:shape="rectangle"><solid android:color="#{"14" if t == "d" else "0D"}{ink}" /><corners android:radius="14dp" /></shape>')
    w(f"wrowd_{t}", f'<shape {NS} android:shape="rectangle"><solid android:color="#07{ink}" /><corners android:radius="14dp" /></shape>')
    for a, c in ACC[t].items():
        k = f"{t}_{a}"
        w(f"wpill_{k}", f'<shape {NS} android:shape="rectangle"><solid android:color="#{c}" /><corners android:radius="999dp" /></shape>')
        w(f"wcircle_{k}", f'<shape {NS} android:shape="oval"><solid android:color="#{c}" /></shape>')
        w(f"wline_{k}", f'<shape {NS} android:shape="oval"><solid android:color="#00000000" /><stroke android:width="1.2dp" android:color="#99{c}" /></shape>')
        w(f"wpilld_{k}", f'<shape {NS} android:shape="rectangle"><solid android:color="#00000000" /><stroke android:width="1dp" android:color="#80{c}" /><corners android:radius="999dp" /></shape>')
        w(f"wicon_{k}", f'<shape {NS} android:shape="oval"><solid android:color="#1F{c}" /><stroke android:width="1dp" android:color="#40{c}" /></shape>')
        w(f"wpct_{k}", f'<shape {NS} android:shape="rectangle"><solid android:color="#22{c}" /><corners android:radius="999dp" /></shape>')
        for al, hx in ALPHA.items():
            for r, rad in (("r", 26), ("s", 12)):
                w(f"wbg_{k}_{al}_{r}", f'<shape {NS} android:shape="rectangle"><gradient android:angle="270" android:startColor="#{hx}{BG[t][0]}" android:endColor="#{hx}{BG[t][1]}" /><corners android:radius="{rad}dp" /><stroke android:width="1dp" android:color="#59{c}" /></shape>')
print(len(os.listdir(D)), "drawables")
