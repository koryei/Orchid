import { describe, expect, test } from "bun:test";
import { ApiError, SearchServiceClient, attachTokenProvider } from "../src/client";
import { chaos, delay, empty, json } from "./chaos-harness";

function clientFor(baseUrl: string, extra: Record<string, unknown> = {}): SearchServiceClient {
  return new SearchServiceClient({ baseUrl, apiKey: "chaos-key", baseDelayMs: 1, ...extra });
}

describe("chaos: connection failures", () => {
  test("a refused connection is retried and then reported without leaking the key", async () => {
    const client = clientFor("http://127.0.0.1:1", { maxRetries: 1 });
    const error = await client.listIndexes().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain("chaos-key");
    expect(error instanceof ApiError).toBe(false);
  });
});

describe("chaos: single-flight OAuth refresh", () => {
  test("a 401 burst shares exactly one refresh across concurrent requests", async () => {
    let issued = 0;
    let active = 0;
    let maxActive = 0;
    const server = chaos((_call, recorded) => {
      const bearer = recorded.auth?.replace(/^Bearer\s+/, "") ?? "";
      const accepted = bearer.startsWith("fresh-") && bearer !== "fresh-1";
      return accepted ? json({ value: [] }) : json({ message: "expired token" }, 401);
    });
    const client = clientFor(server.baseUrl, { maxRetries: 4 });
    const coordinator = attachTokenProvider(client, async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await delay(10);
      active -= 1;
      issued += 1;
      return `fresh-${issued}`;
    });
    const results = await Promise.all([
      client.listIndexes(),
      client.listIndexes(),
      client.listIndexes(),
      client.listIndexes(),
    ]);
    expect(results).toHaveLength(4);
    expect(results.every((entry) => entry.value?.length === 0)).toBe(true);
    expect(maxActive).toBe(1);
    expect(issued).toBe(2);
    expect(coordinator.refreshCount).toBe(2);
  });

  test("a slow provider never issues two tokens in parallel", async () => {
    let issued = 0;
    let active = 0;
    let maxActive = 0;
    const server = chaos((_call, recorded) =>
      recorded.auth === null ? json({ message: "missing" }, 401) : empty(204)
    );
    const client = clientFor(server.baseUrl, { maxRetries: 4 });
    const coordinator = attachTokenProvider(client, async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await delay(5);
      active -= 1;
      issued += 1;
      return `token-${issued}`;
    });
    await Promise.all([client.deleteIndex("a"), client.deleteIndex("b"), client.deleteIndex("c")]);
    expect(maxActive).toBe(1);
    expect(coordinator.refreshCount).toBe(1);
    expect(issued).toBe(1);
  });

  test("a failing refresh is retried, then reported, and recovers later", async () => {
    let attempts = 0;
    const server = chaos((_call, recorded) =>
      recorded.auth === "Bearer good" ? json({ value: [] }) : json({ message: "expired" }, 401)
    );
    const client = clientFor(server.baseUrl, { maxRetries: 1 });
    const coordinator = attachTokenProvider(client, async () => {
      attempts += 1;
      if (attempts <= 2) {
        throw new Error("refresh endpoint down");
      }
      return "good";
    });
    const failed = await client.listIndexes().catch((err: unknown) => err);
    expect(failed instanceof Error).toBe(true);
    expect((failed as Error).message).toContain("refresh endpoint down");
    const recovered = await client.listIndexes();
    expect(recovered.value).toEqual([]);
    expect(coordinator.refreshCount).toBe(3);
  });

  test("a stale token refresh reuses a token a peer already refreshed", async () => {
    let issued = 0;
    const server = chaos(() => empty(204));
    const client = clientFor(server.baseUrl, { maxRetries: 2 });
    const coordinator = attachTokenProvider(client, async () => {
      issued += 1;
      return `token-${issued}`;
    });
    await client.deleteIndex("one");
    expect(issued).toBe(1);
    const refreshed = await coordinator.refresh("token-1");
    expect(refreshed).toBe("token-2");
    expect(issued).toBe(2);
    const reused = await coordinator.refresh("token-1");
    expect(reused).toBe("token-2");
    expect(issued).toBe(2);
    expect(coordinator.refreshCount).toBe(2);
  });
});
