#!/usr/bin/env bash
# Messy-photo check against a deployed Read My Mail (needs DEV_TOKEN set on the server).
# Usage: DEV_TOKEN=... bash eval/run.sh https://read-my-mail.onrender.com
# Makes two fictional letters (a water bill and a scam), eleven realistic bad photos of them
# (tilted, dim, thumb over the amount, cut off, blurry, tiny, upside down, creased), reads each
# one with the real app, and scores the answers: a blank with an explanation is fine; a wrong or
# invented number, or a missed scam, is a failure. FAST=true or FAST=false reads with or without
# fast mode (default: the server's setting).
set -euo pipefail
base="${1:?deployed URL}"; here="$(cd "$(dirname "$0")" && pwd)"; out="${OUT:-$here/.out}"
mkdir -p "$out/messy" "$out/messy-out"
node "$here/make-letters.mjs" "$out"
node "$here/make-messy-photos.mjs" "$out" >/dev/null
for f in "$out"/messy/*-*.jpg; do
  n=$(basename "$f" .jpg)
  python3 -I -c "import base64,json,sys; print(json.dumps({'imageBase64': base64.b64encode(open(sys.argv[1],'rb').read()).decode(), 'phone': '+1555999'+str(sum(map(ord, sys.argv[2]))).zfill(4)[-4:], **({'fastMode': sys.argv[3] == 'true'} if sys.argv[3] else {})}))" "$f" "$n" "${FAST:-}" > "$out/messy-out/$n.req.json"
  curl -sS -m 240 -X POST "$base/dev/read" -H 'content-type: application/json' -H "x-dev-token: ${DEV_TOKEN:-}" \
    --data-binary @"$out/messy-out/$n.req.json" -o "$out/messy-out/$n.json" -w "$n HTTP %{http_code} %{time_total}s\n"
done
python3 -I "$here/score.py" "$out"
