import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { redactSecrets } from "../src/mcp";
import { SingleFlightToken, refreshingFetch, withChaos } from "./chaos-harness";

function delayedToken(ms: number): () => Promise<string> {
  let issued = 0;
  return async () => {
    issued += 1;
    await new Promise((resolve) => setTimeout(resolve, ms));
    return `fresh-${issued}`;
  };
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent refreshes collapse into one single-flight call", async () => {
    const tokens = new SingleFlightToken("stale");
    const produce = delayedToken(10);
    const results = await Promise.all([
      tokens.refresh(produce),
      tokens.refresh(produce),
      tokens.refresh(produce),
      tokens.refresh(produce),
    ]);
    expect(tokens.refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(tokens.token).toBe(results[0]);
  });

  test("a failed refresh releases the lock for the next caller", async () => {
    const tokens = new SingleFlightToken("stale");
    const failing = async (): Promise<string> => {
      throw new Error("refresh denied");
    };
    await expect(tokens.refresh(failing)).rejects.toThrow("refresh denied");
    const next = await tokens.refresh(async () => "recovered");
    expect(next).toBe("recovered");
    expect(tokens.token).toBe("recovered");
  });

  test("a 401 storm rotates the token exactly once", async () => {
    const tokens = new SingleFlightToken("stale-token");
    await withChaos([{ kind: "json", status: 401, body: { error: "unauthorized" } }], async (chaos) => {
      const base: FetchLike = async (input, init) => globalThis.fetch(input, init);
      const fetchImpl = refreshingFetch(tokens, delayedToken(5));
      const client = new OrchidClient({ baseUrl: chaos.baseUrl, fetch: fetchImpl, maxRetries: 0 });
      const results = await Promise.allSettled([
        client.appsGet({ appsId: "a" }),
        client.appsGet({ appsId: "b" }),
        client.appsGet({ appsId: "c" }),
      ]);
      expect(results.every((entry) => entry.status === "rejected")).toBe(true);
      expect(tokens.refreshes).toBe(1);
      expect(chaos.hits.length).toBe(6);
      for (const hit of chaos.hits.slice(3)) {
        expect(hit.headers.get("Authorization")).toBe(`Bearer ${tokens.token}`);
      }
      void base;
    });
  });

  test("a rotated token is used by every later request", async () => {
    const tokens = new SingleFlightToken("first");
    await withChaos([{ kind: "json", body: { ok: true } }], async (chaos) => {
      const client = new OrchidClient({
        baseUrl: chaos.baseUrl,
        fetch: refreshingFetch(tokens, delayedToken(1)),
        maxRetries: 0,
      });
      await client.appsGet({ appsId: "a" });
      await tokens.refresh(delayedToken(1));
      await client.appsGet({ appsId: "b" });
      expect(chaos.hits[0]?.headers.get("Authorization")).toBe("Bearer first");
      expect(chaos.hits[1]?.headers.get("Authorization")).toBe(`Bearer ${tokens.token}`);
      expect(tokens.token).not.toBe("first");
    });
  });

  test("refresh failures never leak the token into a message", async () => {
    const secret = "super-secret-refresh-token-value";
    const message = redactSecrets(`refresh failed for bearer ${secret} and access_token=${secret}`);
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
  });

  test("a stale token is never sent after rotation completes", async () => {
    const tokens = new SingleFlightToken("stale");
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response("{}", { status: 200 });
    };
    await tokens.refresh(delayedToken(2));
    await new OrchidClient({ fetch: fetchImpl, token: tokens.token, maxRetries: 0 }).appsGet({ appsId: "a" });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBe(`Bearer ${tokens.token}`);
    expect(seen[0]).not.toContain("stale");
  });
});
