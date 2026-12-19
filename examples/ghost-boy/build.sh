#!/bin/sh
# Concatenates src/ into a single self-contained index.html (Three.js r128 from cdnjs).
cd "$(dirname "$0")"
OUT=index.html
{
  cat src/00_head.html | sed 's#<title>GHOST BOY</title>#<title>GHOST BOY</title>\n<meta name="claude:search" content="A 3D open-world superhero action game in a comic-book art style. Play as a teenage half-ghost hero gliding, blinking and phasing across a stylized city, fighting street crews with combos and ice powers. Cel shading, ink outlines and halftone dots; an open-world brawler and traversal sandbox.">#'
  echo '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
  echo '<script>'
  cat src/01_core.js src/02_chars.js src/03_world.js src/04_demo.js
  echo 'boot();'
  echo '</script>'
  echo '</body></html>'
} > $OUT
cat src/01_core.js src/02_chars.js src/03_world.js src/04_demo.js > /tmp/claude-0/s/085383844558/scratchpad/game.js
echo built $(wc -c < $OUT) bytes
