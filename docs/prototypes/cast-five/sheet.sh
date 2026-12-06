#!/bin/zsh
# One JPEG per state: the three phone sizes side by side.
S=${0:A:h}/shots; O=${0:A:h}/sheets; mkdir -p $O
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
G=28; TOP=60; PW=$((412+375+375+G*4)); PH=$((812+TOP+G))
for f in $S/*-412x772.png; do
  k=${${f:t}%-412x772.png}
  cat > $O/s.html <<HTML
<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:${PW}px;height:${PH}px;background:#f4f1ea;overflow:hidden;font:600 16px/1.2 -apple-system,Helvetica,sans-serif;color:#1b1b1b}
.c{position:absolute;top:0}.l{height:${TOP}px;display:flex;align-items:center}.l small{font-weight:500;color:#8a5a00;margin-left:8px;font-size:13px}
img{display:block;border-radius:14px;box-shadow:0 0 0 1px rgba(0,0,0,.15)}
</style></head><body>
<div class="c" style="left:${G}px"><div class="l">412 × 772<small>Pixel</small></div><img src="file://$S/$k-412x772.png" width="412" height="772"></div>
<div class="c" style="left:$((412+G*2))px"><div class="l">375 × 667</div><img src="file://$S/$k-375x667.png" width="375" height="667"></div>
<div class="c" style="left:$((412+375+G*3))px"><div class="l">375 × 812</div><img src="file://$S/$k-375x812.png" width="375" height="812"></div>
</body></html>
HTML
  "$CH" --headless=new --disable-gpu --hide-scrollbars --user-data-dir=$O/prof --window-size=$PW,$PH --force-device-scale-factor=2 --allow-file-access-from-files --virtual-time-budget=3000 --screenshot=$O/o.png "file://$O/s.html" 2>/dev/null
  sips -s format jpeg -s formatOptions 84 $O/o.png --out $O/$k.jpg >/dev/null && echo $k.jpg
done
rm -f $O/o.png $O/s.html
