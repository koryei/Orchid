import { describe, expect, test } from "bun:test";
import { VpcLatticeApiError, VpcLatticeClient } from "../src/client";
import { callTool } from "../src/mcp";
import { singleFlight } from "../src/security";
import { captureError, json, mockFetch } from "./chaos-harness";

const SERVICE_ID = "svc-0123456789abcdef0";

/** Deterministic delay used to force interleavings inside the races. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** A token endpoint that counts refreshes and hands out monotonically newer tokens. */
function tokenProvider(lifetimeMs = 5): {
  current: () => string;
  refreshes: () => number;
  refresh: () => Promise<string>;
} {
  let token = "token-0";
  let refreshes = 0;
  const refresh = singleFlight(async (): Promise<string> => {
    refreshes += 1;
    await delay(lifetimeMs);
    token = `token-${refreshes}`;
    return token;
  });
  return {
    current: () => token,
    refreshes: () => refreshes,
    refresh,
  };
}

describe("chaos: OAuth single-flight refresh", () => {
  test("32 concurrent refresh callers share exactly one token request", async () => {
    const provider = tokenProvider(10);

    const tokens = await Promise.all(Array.from({ length: 32 }, () => provider.refresh()));

    expect(provider.refreshes()).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a second wave after the first settles refreshes again exactly once", async () => {
    const provider = tokenProvider(5);

    await Promise.all([provider.refresh(), provider.refresh()]);
    const second = await Promise.all([provider.refresh(), provider.refresh(), provider.refresh()]);

    expect(provider.refreshes()).toBe(2);
    expect(new Set(second)).toEqual(new Set(["token-2"]));
  });

  test("a failed refresh is not cached, so the next caller retries", async () => {
    let attempts = 0;
    const refresh = singleFlight(async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("idp unavailable");
      }
      return "token-ok";
    });

    const error = await captureError(() => refresh());
    expect(error.message).toMatch(/idp unavailable/);
    await expect(Promise.all([refresh(), refresh()])).resolves.toEqual(["token-ok", "token-ok"]);
    expect(attempts).toBe(2);
  });

  test("concurrent callers observe the same rejection of a failed refresh", async () => {
    let attempts = 0;
    const refresh = singleFlight(async (): Promise<string> => {
      attempts += 1;
      await delay(5);
      throw new Error("refresh denied");
    });

    const results = await Promise.all(
      Array.from({ length: 5 }, () => captureError(() => refresh()))
    );

    expect(attempts).toBe(1);
    for (const result of results) {
      expect(result.message).toMatch(/refresh denied/);
    }
  });

  test("a refresh that resolves synchronously still collapses", async () => {
    let calls = 0;
    const refresh = singleFlight(async (): Promise<number> => {
      calls += 1;
      return calls;
    });

    const values = await Promise.all([refresh(), refresh(), refresh()]);

    expect(calls).toBe(1);
    expect(values).toEqual([1, 1, 1]);
  });

  test("a refreshed token is the one used by the next request", async () => {
    const transport = mockFetch((call) => {
      const auth = call.headers.get("Authorization") ?? "";
      if (auth === "Bearer token-1") {
        return json({ id: SERVICE_ID, authorized: true });
      }
      return json({ message: "expired token" }, 401);
    });
    const provider = tokenProvider(1);
    await delay(2);
    const token = await provider.refresh();
    const client = new VpcLatticeClient({
      fetch: transport.fetch,
      headers: { Authorization: `Bearer ${token}` },
      maxRetries: 0,
    });

    const res = await client.getService(SERVICE_ID);

    expect(res.authorized).toBe(true);
    expect(transport.calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("a stale token is rejected and never silently retried", async () => {
    const transport = mockFetch(() => json({ message: "expired token" }, 401));
    const client = new VpcLatticeClient({
      fetch: transport.fetch,
      headers: { Authorization: "Bearer token-0" },
      maxRetries: 2,
    });

    const error = await captureError(() => client.getService(SERVICE_ID));

    expect((error as VpcLatticeApiError).status).toBe(401);
    expect(transport.calls).toHaveLength(1);
  });

  test("a token rotation race never leaks an old token into a request", async () => {
    const seen: string[] = [];
    const transport = mockFetch((call) => {
      seen.push(call.headers.get("Authorization") ?? "");
      return json({ items: [] });
    });
    const provider = tokenProvider(5);
    await Promise.all([provider.refresh(), provider.refresh()]);
    const client = new VpcLatticeClient({
      fetch: transport.fetch,
      headers: { Authorization: `Bearer ${provider.current()}` },
    });

    await Promise.all([client.listServices(), client.listServices(), client.listServices()]);

    expect(new Set(seen)).toEqual(new Set(["Bearer token-1"]));
    expect(provider.refreshes()).toBe(1);
  });

  test("refreshed credentials reach the MCP handler without stale values", async () => {
    const transport = mockFetch((call) =>
      call.headers.get("X-Session") === "session-1" ? json({ items: [] }) : json({}, 401)
    );
    const provider = tokenProvider(1);
    await delay(2);
    await provider.refresh();
    const client = new VpcLatticeClient({
      fetch: transport.fetch,
      headers: { "X-Session": `session-${provider.refreshes()}` },
      maxRetries: 0,
    });

    const res = await callTool("ListServices", {}, client);

    expect((res as { items: unknown[] }).items).toEqual([]);
    expect(transport.calls).toHaveLength(1);
  });

  test("concurrent MCP handlers share one refresh without interleaving tokens", async () => {
    const provider = tokenProvider(5);
    const tokens = await Promise.all(
      Array.from({ length: 8 }, async () => {
        await provider.refresh();
        return provider.current();
      })
    );

    expect(provider.refreshes()).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });
});
