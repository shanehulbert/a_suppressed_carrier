#!/bin/bash
# jpg -> ktx2 at two sizes. usage: textures.sh <texture folder> <web folder>
K=/home/user/tools/ktx; export LD_LIBRARY_PATH=$K/lib
mkdir -p build/png
one(){ f=$1; w=$2; n=$(basename $f .jpg | sed 's/quest_//'); W=$(ffprobe -v error -show_entries stream=width -of csv=p=0 $f)
 for t in full light; do s=$W; [ $t = light ] && [ $W -gt 1024 ] && s=$((W/2))
  ffmpeg -v error -y -i $f -vf "scale=$s:$s:flags=lanczos,format=rgb24" build/png/${n}_$t.png
  $K/bin/ktx create --format R8G8B8_SRGB --assign-oetf srgb --assign-primaries bt709 --generate-mipmap --encode basis-lz --clevel 2 --qlevel 230 --threads 1 build/png/${n}_$t.png $w/textures/$t/$n.ktx2 || echo FAIL $n
 done; echo done $n; }
export -f one; export K
ls $1/*.jpg | grep -v Cables | xargs -P 4 -I{} bash -c 'one {} '$2
[ -f $1/quest_Wall_Cables.jpg ] && ffmpeg -v error -y -i $1/quest_Wall_Cables.jpg $2/textures/cables.png
