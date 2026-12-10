#!/bin/sh
# Run from the repository root after regenerating the overhead Blender preview.
set -eu
ffmpeg -y -loglevel error \
  -i assets/references/overhead/full-overhead-target.png \
  -i assets/blender/reference-overhead-preview.png \
  -filter_complex '[0:v]scale=900:900:force_original_aspect_ratio=decrease,pad=900:900:(ow-iw)/2:(oh-ih)/2:color=0x202426[a];[1:v]scale=900:900:force_original_aspect_ratio=decrease,pad=900:900:(ow-iw)/2:(oh-ih)/2:color=0x202426[b];[a][b]hstack=inputs=2[out]' \
  -map '[out]' -frames:v 1 \
  assets/blender/inspection/overhead-target-vs-render.png
