#!/usr/bin/env bash
set -euo pipefail
DB="${1:-$(cd "$(dirname "$0")/.." && pwd)/.atrui/pool.db}"
if [ ! -f "$DB" ]; then
  echo "No ledger yet at $DB (start Atrui to create it)."
  exit 0
fi
python3 - "$DB" <<'PYEOF'
import sqlite3, sys
db = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
row = db.execute('''
  SELECT COUNT(*),
         COALESCE(SUM(prompt_tokens), 0),
         COALESCE(SUM(cached_tokens), 0),
         COALESCE(SUM(completion_tokens), 0),
         COALESCE(SUM(cost_micro), 0)
  FROM ledger WHERE settled = 1
''').fetchone()
reqs, prompt, cached, out, cost_micro = row
fresh = max(0, prompt - cached)
total_toks = prompt + out
shadow = (fresh * 0.10 + cached * 0.01 + out * 0.50) / 1e6
cache_pct = (cached / prompt * 100.0) if prompt else 0.0
print("=== universal-mcp-factory | Live Token & Shadow-Cost Receipt ===")
print(f"Settled requests : {reqs:,}")
print(f"Total tokens     : {total_toks:,} ({total_toks/1e9:.4f} B / {total_toks/1e12:.6f} T)")
print(f"  Fresh input    : {fresh:,}  (@ $0.10/1M = ${fresh*0.10/1e6:,.4f})")
print(f"  Cached input   : {cached:,} ({cache_pct:.1f}% hit) (@ $0.01/1M = ${cached*0.01/1e6:,.4f})")
print(f"  Output         : {out:,}  (@ $0.50/1M = ${out*0.50/1e6:,.4f})")
print(f"Shadow cost      : ${shadow:,.4f} (ledger booked: ${cost_micro/1e6:,.4f})")
PYEOF
