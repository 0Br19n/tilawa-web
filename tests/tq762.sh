#!/bin/bash
# the voices tq762.mjs needs, from everyayah.com: tq/t_<reader>_<ayah>.wav (the reader), /tmp/ay2/<reciter>_<ayah>.mp3 (the reciter in the app)
mkdir -p tq /tmp/ay2; cd "$(dirname "$0")"
T="silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
for r in Alafasy_128kbps Minshawy_Murattal_128kbps Husary_128kbps; do for a in 040001 020001 002001 036001 055001 089001 074021 002255; do
  f=/tmp/ay2/${r}_$a.mp3; [ -s $f ] || curl -s -m 60 -o $f https://everyayah.com/data/$r/$a.mp3
  ffmpeg -loglevel error -y -i $f -ar 16000 -ac 1 -af "$T" tq/t_${r%%_*}_$a.wav
done; done
ffmpeg -loglevel error -y -i tq/t_Minshawy_040001.wav -af atempo=2 tq/t_MinshawyF_040001.wav
ffmpeg -loglevel error -y -i /tmp/ay2/Husary_128kbps_002255.mp3 -ar 16000 -ac 1 tq/Husary_002255.wav
