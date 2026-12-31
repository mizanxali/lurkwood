#!/usr/bin/env bash
# Lifts the rendered film to social-media loudness and makes a lighter copy to share.
set -euo pipefail
cd "$(dirname "$0")/out"
ffmpeg -v error -y -i launch.mp4 -c:v copy -af "volume=7.5dB,alimiter=limit=0.82:attack=3:release=80:level=false" -c:a aac -b:a 256k -ar 48000 -movflags +faststart lurkwood-launch.mp4
ffmpeg -v error -y -i lurkwood-launch.mp4 -c:v h264_videotoolbox -b:v 5M -maxrate 8M -bufsize 16M -profile:v high -pix_fmt yuv420p -c:a copy -movflags +faststart lurkwood-launch-share.mp4
