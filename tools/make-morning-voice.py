"""يولّد أصوات تحية تايكو الصبح من src/data/morning.js ← public/voice/morning-N.mp3
تشغيل: python tools/make-morning-voice.py
بيستخدم مهارة egyptian-voice (Edge TTS، صوت مصري). بيتبعت للخدمة نص التحية بس — مفيش أي بيانات طلاب.
"""
import os
import re
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPEAK = os.path.join(os.environ["USERPROFILE"], ".claude", "skills", "egyptian-voice", "speak.py")
src = open(os.path.join(ROOT, "src", "data", "morning.js"), encoding="utf8").read()
lines = re.findall(r"say: '([^']+)'", src)
out_dir = os.path.join(ROOT, "public", "voice")
os.makedirs(out_dir, exist_ok=True)

force = "--force" in sys.argv
for i, say in enumerate(lines, 1):
    out = os.path.join(out_dir, f"morning-{i}.mp3")
    if os.path.exists(out) and os.path.getsize(out) > 1000 and not force:
        print(f"· morning-{i}.mp3 موجود (استخدم --force عشان تعيده)")
        continue
    # Edge TTS ساعات بيرجّع «No audio received» — نجرّب كذا مرة
    for attempt in range(4):
        r = subprocess.run([sys.executable, SPEAK, say, "--out", out, "--no-play"], capture_output=True)
        if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 1000:
            break
        time.sleep(2 + attempt * 2)
    else:
        sys.exit(f"✖ morning-{i}: {r.stderr.decode('utf8', 'replace')[-300:]}")
    print(f"✔ morning-{i}.mp3  {os.path.getsize(out) // 1024} KB")
