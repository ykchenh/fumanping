#!/bin/sh
# Joins the frames from "promo.mjs frames" into one MP4 with short cross-fades. usage: FFMPEG=<ffmpeg> sh tools/promo_video.sh <frames-dir> <out.mp4>
set -e
F=${FFMPEG:-ffmpeg}; D=$1; X=0.4
len() { ls "$D" | grep -c "^$1-"; }
off() { awk "BEGIN{printf \"%.3f\", ($1)/30 - $2*$X}"; }
k=$(len kids); l=$(len lantern); e=$(len envelope)
"$F" -v error -y -framerate 30 -i "$D/kids-%04d.jpg" -framerate 30 -i "$D/lantern-%04d.jpg" -framerate 30 -i "$D/envelope-%04d.jpg" -framerate 30 -i "$D/finale-%04d.jpg" -filter_complex \
"[0][1]xfade=duration=$X:offset=$(off $k 1)[a];[a][2]xfade=duration=$X:offset=$(off $k+$l 2)[b];[b][3]xfade=duration=$X:offset=$(off $k+$l+$e 3),scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]" \
 -map "[v]" -r 30 -c:v libx264 -preset medium -crf 20 -maxrate 4M -bufsize 8M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -map_metadata -1 "$2"
