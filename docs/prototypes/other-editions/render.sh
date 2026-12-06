#!/bin/zsh
# render.sh WxH name... -> out/<name>-<W>x<H>.jpg: the page in a WxH iframe (a true phone viewport), 2x
cd "${0:A:h}"; CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; mkdir -p out
SZ=$1; shift; W=${SZ%x*}; H=${SZ#*x}
for n in "$@"; do
  cat > frame.html <<HTML
<!doctype html><html><body style="margin:0;background:#000;width:${W}px;height:${H}px;overflow:hidden"><iframe src="$n.html" style="border:0;width:${W}px;height:${H}px;display:block"></iframe></body></html>
HTML
  "$CH" --headless=new --disable-gpu --hide-scrollbars --user-data-dir=/private/tmp/claude-501/s/557557753981/scratchpad/chprof2 --window-size=900,$H --force-device-scale-factor=2 --virtual-time-budget=8000 --screenshot=out/o.png "http://localhost:4174/frame.html" 2>/dev/null
  python3 -c "from PIL import Image; Image.open('out/o.png').convert('RGB').crop((0,0,$W*2,$H*2)).save('out/$n-$SZ.jpg',quality=88)" && echo out/$n-$SZ.jpg
done
