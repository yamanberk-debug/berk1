#!/usr/bin/env bash
#
# premarket_gappers.sh — premarket gap scanner with news catalysts.
#
#   Universe  : finance.yahoo.com gainers table
#   Catalysts : benzinga.com/quote/<TICKER>
#   Output    : ./premarket_gappers_YYYY-MM-DD.json
#
# A shell script cannot call WebFetch directly, so every fetch is delegated to
# the `claude` CLI in headless mode (`-p`) with WebFetch as the only allowed
# tool. That keeps the fetch+extract step in one place and lets the Benzinga
# lookup use the verbatim prompt the desk asked for.

set -uo pipefail

GAINERS_URL="https://finance.yahoo.com/markets/stocks/gainers/"
BENZINGA_URL="https://www.benzinga.com/quote"

MIN_GAP_PCT=5
MIN_PRICE=3
MIN_VOLUME=50000
MAX_NAMES=10

FETCH_TIMEOUT="${FETCH_TIMEOUT:-60}"   # seconds per WebFetch call; overridable for tests
OUT_FILE="./premarket_gappers_$(date +%F).json"
SCANNED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

die() { printf 'premarket_gappers: %s\n' "$*" >&2; exit 1; }
log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*" >&2; }

for dep in claude jq; do
  command -v "$dep" >/dev/null 2>&1 || die "required command not found: $dep"
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# extract_json — pull the JSON value out of one headless answer.
# The prompts ask for bare JSON, but a model may still wrap it in a markdown
# fence, a preamble ("Here is the data:"), or a trailing note. Drop fence lines,
# skip anything before the first `[` or `{`, then take the first complete JSON
# value and ignore whatever trails it. Emits nothing when no value parses, so
# callers read empty output as a failed lookup.
extract_json() {
  sed -e '/^[[:space:]]*```/d' \
    | sed -n '/^[[:space:]]*[[{]/,$p' \
    | jq -c -n 'input' 2>/dev/null || true
}

# ask <prompt> [raw_sink] — run one headless WebFetch turn, emit bare JSON on
# stdout. The unprocessed answer is copied to raw_sink (default /dev/null) so a
# caller that cannot parse the result can report the model's own words.
# Never fails the script: an empty stdout means the caller substitutes a default.
ask() {
  timeout "$FETCH_TIMEOUT" claude -p \
    --allowed-tools WebFetch \
    --output-format text \
    "$1" 2>/dev/null | tee "${2:-/dev/null}" | extract_json
}

# ---------------------------------------------------------------- universe ---
log "fetching gainers from Yahoo Finance"

read -r -d '' GAINERS_PROMPT <<PROMPT
Use WebFetch on ${GAINERS_URL} and read the stock table.

For every row, extract: the ticker symbol, the last price, the percent change,
and the trading volume. Volume may be abbreviated (e.g. "1.2M", "850K") —
expand it to a plain integer.

Return ONLY a JSON array and nothing else. No prose, no markdown fence.
Each element must be exactly:
  {"symbol": "TICK", "price": 12.34, "gap_pct": 7.5, "premarket_volume": 1200000}

price and gap_pct are numbers, premarket_volume is an integer. Omit any row
where a value is missing or unparseable. If the table cannot be read at all,
return [].
PROMPT

ask "$GAINERS_PROMPT" "$TMP/gainers_raw.txt" > "$TMP/raw.json"

if ! jq -e 'type == "array"' "$TMP/raw.json" >/dev/null 2>&1; then
  log "unusable answer: $(tr '\n' ' ' < "$TMP/gainers_raw.txt" | head -c 300)"
  die "could not parse the gainers table (source unreachable or layout changed)"
fi

RAW_COUNT="$(jq 'length' "$TMP/raw.json")"
log "parsed ${RAW_COUNT} rows"

# ----------------------------------------------------------------- filters ---
jq --argjson gap "$MIN_GAP_PCT" \
   --argjson px "$MIN_PRICE" \
   --argjson vol "$MIN_VOLUME" \
   --argjson cap "$MAX_NAMES" '
  [ .[]
    | select(.symbol != null and .price != null
             and .gap_pct != null and .premarket_volume != null)
    | select(.gap_pct > $gap and .price > $px and .premarket_volume > $vol)
  ]
  | sort_by(-.gap_pct)
  | .[0:$cap]
' "$TMP/raw.json" > "$TMP/filtered.json"

COUNT="$(jq 'length' "$TMP/filtered.json")"
log "${COUNT} names pass filters (gap>${MIN_GAP_PCT}%, px>\$${MIN_PRICE}, vol>${MIN_VOLUME})"

if [ "$COUNT" -eq 0 ]; then
  jq -n --arg scanned_at "$SCANNED_AT" '{scanned_at: $scanned_at, gappers: []}' > "$OUT_FILE"
  echo "Premarket Gappers: 0 names."
  exit 0
fi

# --------------------------------------------------------------- catalysts ---
# Fired in parallel: 10 sequential WebFetch calls would blow the runtime budget.
log "looking up catalysts for ${COUNT} names"

while read -r sym; do
  (
    read -r -d '' CATALYST_PROMPT <<PROMPT
Use WebFetch on ${BENZINGA_URL}/${sym} with exactly this prompt:

"What recent news or catalyst is driving ${sym} stock today? Return a one-sentence summary, then up to 2 recent headlines verbatim. Just the data — no commentary."

Then reformat that answer as JSON and return ONLY the JSON, no prose, no fence:
  {"catalyst": "<the one-sentence summary>", "headlines": ["<headline 1>", "<headline 2>"]}

headlines holds at most 2 strings, verbatim, and may be empty. If the page
cannot be fetched or has no usable news, return {"catalyst": null, "headlines": []}.
PROMPT

    out="$(ask "$CATALYST_PROMPT")"
    # A failed lookup degrades to a null catalyst; it never aborts the scan.
    if ! printf '%s' "$out" | jq -e 'type == "object" and has("catalyst")' >/dev/null 2>&1; then
      out='{"catalyst": null, "headlines": []}'
    fi
    printf '%s' "$out" | jq --arg s "$sym" '{($s): {catalyst: .catalyst, headlines: (.headlines // [])}}' \
      > "$TMP/cat_${sym}.json" 2>/dev/null \
      || printf '{"%s":{"catalyst":null,"headlines":[]}}' "$sym" > "$TMP/cat_${sym}.json"
  ) &
done < <(jq -r '.[].symbol' "$TMP/filtered.json")

wait
log "catalyst lookups complete"

jq -s 'add // {}' "$TMP"/cat_*.json > "$TMP/catalysts.json" 2>/dev/null \
  || echo '{}' > "$TMP/catalysts.json"

# ------------------------------------------------------------------ output ---
jq -n \
  --arg scanned_at "$SCANNED_AT" \
  --slurpfile gappers "$TMP/filtered.json" \
  --slurpfile catalysts "$TMP/catalysts.json" '
  {
    scanned_at: $scanned_at,
    gappers: [
      $gappers[0]
      | to_entries[]
      | .key as $i | .value as $g
      | {
          rank: ($i + 1),
          symbol: $g.symbol,
          price: $g.price,
          gap_pct: $g.gap_pct,
          premarket_volume: $g.premarket_volume,
          catalyst: ($catalysts[0][$g.symbol].catalyst // null),
          headlines: ($catalysts[0][$g.symbol].headlines // [])
        }
    ]
  }
' > "$OUT_FILE"

log "wrote ${OUT_FILE}"

jq -r '
  "Premarket Gappers: \(.gappers | length) names. Top: " +
  ([ .gappers[0:3][]
     | "\(.symbol) (\(.gap_pct)%) — \(.catalyst // "no catalyst found")"
   ] | join(", "))
' "$OUT_FILE"
