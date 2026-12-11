import { describe, expect, test } from "bun:test";
import path from "node:path";
import { fileURLToPath } from "node:url";

interface BenchMetrics {
  opsPerSec: number;
  iterations: number;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const benchPath = path.join(here, "..", "bench", "bench.ts");

describe("bench", () => {
  test(
    "bench.ts runs >= 10000 SDK/MCP dispatch iterations and prints opsPerSec JSON",
    () => {
      const proc = Bun.spawnSync([process.execPath, benchPath], { stdout: "pipe", stderr: "pipe" });
      const stderr = proc.stderr.toString();
      expect(stderr).toBe("");
      expect(proc.exitCode).toBe(0);
      const lines = proc.stdout.toString().trim().split(/\r?\n/);
      const last = lines[lines.length - 1] ?? "";
      const metrics = JSON.parse(last) as BenchMetrics;
      expect(typeof metrics.opsPerSec).toBe("number");
      expect(metrics.opsPerSec).toBeGreaterThan(0);
      expect(metrics.iterations).toBeGreaterThanOrEqual(10000);
    },
    60_000
  );
});
