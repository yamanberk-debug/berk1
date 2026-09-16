#!/usr/bin/env bash
#
# test_premarket_gappers.sh — behavioural tests for premarket_gappers.sh.
#
# The scanner reaches the network only through the `claude` CLI, so every test
# puts a stub `claude` on PATH ahead of the real one and drives the scanner with
# canned answers. No network access is required or attempted.
#
# Usage: ./test_premarket_gappers.sh   (exit 0 = all pass)

set -uo pipefail

SCRIPT="$(cd "$(dirname "$0")" && pwd)/premarket_gappers.sh"
[ -x "$SCRIPT" ] || { echo "not executable: $SCRIPT" >&2; exit 1; }

PASS=0
FAIL=0
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# ------------------------------------------------------------------- stub ---
# Dispatches on $STUB_MODE. The scanner passes its prompt as the last argument;
# the gainers prompt is the one mentioning the gainers URL, and a catalyst
# prompt carries the ticker in a /quote/<TICKER> path.
mkdir -p "$WORK/bin"
cat > "$WORK/bin/claude" <<'STUB'
#!/usr/bin/env bash
prompt="${@: -1}"
sym="$(printf '%s' "$prompt" | sed -n 's#.*/quote/\([A-Za-z.-]*\).*#\1#p' | head -1)"

# Five rows: AAA and BBB pass, the rest are each excluded by one filter.
rows='[{"symbol":"AAA","price":12.34,"gap_pct":22.5,"premarket_volume":1200000},
{"symbol":"BBB","price":8.10,"gap_pct":9.1,"premarket_volume":400000},
{"symbol":"CHEAP","price":1.20,"gap_pct":40.0,"premarket_volume":900000},
{"symbol":"THIN","price":20.00,"gap_pct":30.0,"premarket_volume":1000},
{"symbol":"FLAT","price":50.00,"gap_pct":1.0,"premarket_volume":800000}]'

is_gainers=0
case "$prompt" in *"stocks/gainers"*) is_gainers=1 ;; esac

case "$STUB_MODE" in
  fenced)
    if [ "$is_gainers" = 1 ]; then
      printf 'Here is the data you asked for:\n\n```json\n%s\n```\n\nLet me know if you need more.\n' "$rows"
    elif [ "$sym" = "AAA" ]; then
      printf 'Sure!\n```json\n{"catalyst":"Upgraded to Buy.","headlines":["AAA upgraded","AAA guides higher"]}\n```\n'
    else
      # Valid object, but no headlines key — must default to [].
      printf '{"catalyst":"Reported earnings."}\n'
    fi
    ;;
  bare)
    if [ "$is_gainers" = 1 ]; then printf '%s\n' "$rows"
    else printf '{"catalyst":"Bare answer.","headlines":[]}\n'; fi
    ;;
  trailing)
    if [ "$is_gainers" = 1 ]; then printf '%s\nThat is the whole table.\n' "$rows"
    else printf '{"catalyst":"Trailing answer.","headlines":[]}\nHope that helps.\n'; fi
    ;;
  catalyst_garbage)
    if [ "$is_gainers" = 1 ]; then printf '%s\n' "$rows"
    else printf 'I could not read that page at all.\n'; fi
    ;;
  empty_table)
    printf 'No rows matched today.\n```json\n[]\n```\n'
    ;;
  no_json)
    printf 'The fetch failed (the outbound proxy refused the connection).\n'
    ;;
  slow)
    sleep 5
    printf '%s\n' "$rows"
    ;;
esac
STUB
chmod +x "$WORK/bin/claude"

# ------------------------------------------------------------- assertions ---
check() { # check <label> <expected> <actual>
  if [ "$2" = "$3" ]; then
    PASS=$((PASS + 1)); printf '  ok   %s\n' "$1"
  else
    FAIL=$((FAIL + 1)); printf '  FAIL %s\n         expected: %s\n         actual:   %s\n' "$1" "$2" "$3"
  fi
}

# run <mode> [fetch_timeout] — run the scanner in a clean cwd under the stub.
# Sets RUN_EXIT, RUN_STDERR and RUN_JSON (the output file, or empty if none).
run() {
  local mode="$1" dir
  dir="$WORK/run_${mode}_$RANDOM"
  mkdir -p "$dir"
  ( cd "$dir" \
    && STUB_MODE="$mode" PATH="$WORK/bin:$PATH" FETCH_TIMEOUT="${2:-60}" \
       bash "$SCRIPT" >"$dir/stdout" 2>"$dir/stderr" )
  RUN_EXIT=$?
  RUN_STDERR="$(cat "$dir/stderr")"
  RUN_STDOUT="$(cat "$dir/stdout")"
  RUN_JSON="$(cat "$dir"/premarket_gappers_*.json 2>/dev/null)"
}

j() { printf '%s' "$RUN_JSON" | jq -r "$1" 2>/dev/null; }

# ------------------------------------------------------------------ tests ---
echo "prose + markdown fence around the JSON"
run fenced
check "exits 0"                    "0"   "$RUN_EXIT"
check "keeps only passing names"   "2"   "$(j '.gappers | length')"
check "ranks by gap descending"    "AAA BBB" "$(j '[.gappers[].symbol] | join(" ")')"
check "assigns ranks in order"     "1 2" "$(j '[.gappers[].rank] | join(" ")')"
check 'excludes sub-$3 price'      "0"   "$(j '[.gappers[] | select(.symbol=="CHEAP")] | length')"
check "excludes thin volume"       "0"   "$(j '[.gappers[] | select(.symbol=="THIN")] | length')"
check "excludes small gap"         "0"   "$(j '[.gappers[] | select(.symbol=="FLAT")] | length')"
check "attaches catalyst"          "Upgraded to Buy." "$(j '.gappers[0].catalyst')"
check "attaches headlines"         "2"   "$(j '.gappers[0].headlines | length')"
check "defaults missing headlines" "0"   "$(j '.gappers[1].headlines | length')"
check "records scan timestamp"     "true" "$(j '.scanned_at | test("^[0-9]{4}-[0-9]{2}-[0-9]{2}T")')"

echo "bare JSON, no wrapping"
run bare
check "exits 0"                    "0"   "$RUN_EXIT"
check "parses the table"           "2"   "$(j '.gappers | length')"
check "parses the catalyst"        "Bare answer." "$(j '.gappers[0].catalyst')"

echo "prose trailing after the JSON"
run trailing
check "exits 0"                    "0"   "$RUN_EXIT"
check "parses the table"           "2"   "$(j '.gappers | length')"
check "parses the catalyst"        "Trailing answer." "$(j '.gappers[0].catalyst')"

echo "catalyst lookup returns no JSON"
run catalyst_garbage
check "does not abort the scan"    "0"   "$RUN_EXIT"
check "still reports both names"   "2"   "$(j '.gappers | length')"
check "degrades to null catalyst"  "null" "$(j '.gappers[0].catalyst')"
check "degrades to no headlines"   "0"   "$(j '.gappers[0].headlines | length')"

echo "gainers table is genuinely empty"
run empty_table
check "exits 0"                    "0"   "$RUN_EXIT"
check "writes an empty report"     "0"   "$(j '.gappers | length')"
check "says so on stdout"          "Premarket Gappers: 0 names." "$RUN_STDOUT"

echo "gainers answer contains no JSON"
run no_json
check "exits 1"                    "1"   "$RUN_EXIT"
check "writes no report"           ""    "$RUN_JSON"
check "logs the unusable answer"   "yes" "$(case "$RUN_STDERR" in *"unusable answer"*) echo yes ;; *) echo no ;; esac)"
check "names the likely cause"     "yes" "$(case "$RUN_STDERR" in *"could not parse the gainers table"*) echo yes ;; *) echo no ;; esac)"

echo "fetch exceeds its timeout"
run slow 1
check "exits 1"                    "1"   "$RUN_EXIT"
check "writes no report"           ""    "$RUN_JSON"

# ----------------------------------------------------------------- report ---
printf '\n%d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
