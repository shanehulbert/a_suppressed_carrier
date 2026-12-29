#!/bin/bash
# WAV masters -> web sounds. usage: sounds.sh <folder of masters> <web folder>
# Loops get half a second of their own other end on each side, so MP3 padding never makes a gap;
# sounds/loops.json tells the site which part to repeat.
P=0.5
loop(){ N=$(ffprobe -v error -show_entries stream=duration -of csv=p=0 -select_streams a "$1"); T=$(python3 -c "print($N-$P)")
 ffmpeg -v error -y -i "$1" -filter_complex "[0:a]asplit=3[a][b][c];[a]atrim=start=$T,asetpts=PTS-STARTPTS[t];[c]atrim=end=$P,asetpts=PTS-STARTPTS[h];[t][b][h]concat=n=3:v=0:a=1" -c:a libmp3lame -b:a $3 "$2"
 echo "\"$(basename $2)\": {\"start\": $P, \"length\": $N}"; }
S=$2/sounds
{ echo "{"; loop $1/wall_approach_song.wav $S/wall_song.mp3 128k; echo ,;
  loop $1/bunker_whisper.wav $S/bunker_whisper.mp3 96k; echo ,; loop $1/bunker_air_hiss.wav $S/bunker_air.mp3 112k; echo "}"; } > $S/loops.json
# the long ones stream and repeat whole; each ends quietly, so a tiny gap is not heard
ffmpeg -v error -y -i $1/wall_left_right.wav -c:a libmp3lame -b:a 160k -joint_stereo 0 $S/wall_voices.mp3 &
ffmpeg -v error -y -i $1/horn_broadcast.wav -c:a libmp3lame -b:a 96k $S/horn.mp3
wait
