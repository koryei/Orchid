import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpTools } from "../src/mcp";

describe("dispatch surface", () => {
  test("every endpoint can be dispatched by its operationId", () => {
    const client = new OrchidClient({ fetch: async () => new Response("{}") });
    const tools = createMcpTools(client);
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, number> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        const name = match[1];
        if (name) {
          params[name] = 1;
        }
      }
      const url = client.buildUrl(endpoint.path, params);
      expect(url.origin).toBe("https://gitlab.com");
      expect(url.pathname.startsWith("/api/v3/")).toBe(true);
    }
  });

  test("benchmark prints opsPerSec and iterations JSON", () => {
    const benchPath = fileURLToPath(new URL("../bench/bench.ts", import.meta.url));
    const result = spawnSync(process.execPath, [benchPath], { encoding: "utf8" });
    expect(`${result.status}: ${result.stdout}${result.stderr}`).toStartWith("0: ");
    const lines = result.stdout.trim().split(/\r?\n/);
    const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
    expect(typeof parsed.opsPerSec).toBe("number");
    expect(parsed.opsPerSec ?? 0).toBeGreaterThan(0);
    expect(parsed.iterations ?? 0).toBeGreaterThanOrEqual(10_000);
  });
});
