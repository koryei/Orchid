# bench

`bench.ts` measures the dispatch path (path filling, query building, origin
resolution, MCP schema validation and SDK method dispatch against a local stub
transport) over 12,000 iterations and prints, as its last line:

```json
{"opsPerSec": 123456, "iterations": 12000}
```

Run it with `bun bench/bench.ts`.
