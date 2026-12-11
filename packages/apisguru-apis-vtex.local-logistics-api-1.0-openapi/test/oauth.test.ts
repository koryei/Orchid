import { describe, expect, it } from "bun:test";
import { LogisticsClient, TokenCache, createClient } from "../src/index";
import { base, failure, jsonResponse, mockFetch } from "./support";

function client(overrides: Parameters<typeof createClient>[0] = {}): ReturnType<typeof createClient> {
  return createClient({ baseUrl: base, baseDelayMs: 1, ...overrides });
}

describe("chaos: OAuth refresh races", () => {
  it("collapses concurrent refreshes into a single-flight refresh", async () => {
    let issued = 0;
    const presented: string[] = [];
    const { fetch, calls } = mockFetch((req) => {
      const token = req.headers.get("X-VTEX-API-AppToken") ?? "";
      presented.push(token);
      return token === "token-1" ? jsonResponse({ ok: true }) : new Response("{}", { status: 401 });
    });
    const sdk = client({
      fetch,
      maxRetries: 0,
      refreshMode: "single-flight",
      appToken: async () => {
        issued += 1;
        const mine = issued;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return `token-${mine}`;
      },
    });

    const results = await Promise.allSettled([
      sdk.byId("all_docks"),
      sdk.byId("all_docks"),
      sdk.byId("all_docks"),
      sdk.byId("all_docks"),
    ]);

    expect(results.every((result) => result.status === "fulfilled")).toBe(true);
    expect(issued).toBe(1);
    expect(calls).toHaveLength(4);
    expect(new Set(presented)).toEqual(new Set(["token-1"]));
  });

  it("issues one refresh per request in per-request mode", async () => {
    let issued = 0;
    const { fetch } = mockFetch(() => jsonResponse({ ok: true }));
    const sdk = client({
      fetch,
      appToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });

    await Promise.all([sdk.byId("all_docks"), sdk.byId("all_docks"), sdk.byId("all_docks")]);

    expect(issued).toBe(3);
  });

  it("never presents a half-refreshed token after a failure", async () => {
    let issued = 0;
    const { fetch } = mockFetch(() => new Response("{}", { status: 401 }));
    const sdk = client({
      fetch,
      maxRetries: 0,
      refreshMode: "single-flight",
      appToken: async () => {
        issued += 1;
        throw new Error("refresh failed");
      },
    });

    const error = await failure(sdk.byId("all_docks"));

    expect(error.message).toBe("refresh failed");
    expect(issued).toBe(1);
  });

  it("retries the refresh after a failed single-flight refresh", async () => {
    let issued = 0;
    const { fetch } = mockFetch(() => jsonResponse({ ok: true }));
    const sdk = client({
      fetch,
      refreshMode: "single-flight",
      appToken: async () => {
        issued += 1;
        if (issued === 1) throw new Error("transient refresh failure");
        return `token-${issued}`;
      },
    });

    await failure(sdk.byId("all_docks"));
    await sdk.byId("all_docks");

    expect(issued).toBe(2);
  });

  it("keeps app key and app token refreshes independent", async () => {
    const seen: string[] = [];
    const { fetch } = mockFetch((req) => {
      seen.push(`${req.headers.get("X-VTEX-API-AppKey")}/${req.headers.get("X-VTEX-API-AppToken")}`);
      return jsonResponse({ ok: true });
    });
    const sdk = client({
      fetch,
      refreshMode: "single-flight",
      appKey: () => "key-1",
      appToken: () => "token-1",
    });

    await Promise.all([sdk.byId("all_docks"), sdk.byId("all_warehouses")]);

    expect(seen).toEqual(["key-1/token-1", "key-1/token-1"]);
  });

  it("skips empty credentials instead of sending blank headers", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const sdk = client({ fetch, appKey: "", appToken: () => "" });

    await sdk.byId("all_docks");

    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBeNull();
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBeNull();
  });

  it("refuses a token containing CRLF before it reaches the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const sdk = new LogisticsClient({ baseUrl: base, fetch, appToken: "token\r\nX-Injected: 1" });

    const error = await failure(sdk.byId("all_docks"));

    expect(error.message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: TokenCache single-flight", () => {
  it("refreshes once for concurrent readers", async () => {
    const cache = new TokenCache();
    let issued = 0;
    const refresh = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      return `token-${issued}`;
    };

    const values = await Promise.all([
      cache.read("oauth", refresh),
      cache.read("oauth", refresh),
      cache.read("oauth", refresh),
    ]);

    expect(values).toEqual(["token-1", "token-1", "token-1"]);
    expect(issued).toBe(1);
    expect(cache.refreshCount("oauth")).toBe(1);
  });

  it("serves the cached value until it is invalidated", async () => {
    const cache = new TokenCache();
    let issued = 0;
    const refresh = async (): Promise<string> => {
      issued += 1;
      return `token-${issued}`;
    };

    expect(await cache.read("oauth", refresh)).toBe("token-1");
    expect(await cache.read("oauth", refresh)).toBe("token-1");
    expect(cache.peek("oauth")).toBe("token-1");

    cache.invalidate("oauth");

    expect(await cache.read("oauth", refresh)).toBe("token-2");
    expect(issued).toBe(2);
  });

  it("retries after a rejected refresh instead of caching the failure", async () => {
    const cache = new TokenCache();
    let attempts = 0;
    const refresh = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) throw new Error("boom");
      return "token-ok";
    };

    const error = await failure(cache.read("oauth", refresh));
    expect(error.message).toBe("boom");
    expect(await cache.read("oauth", refresh)).toBe("token-ok");
    expect(cache.refreshCount("oauth")).toBe(2);
  });

  it("keeps separate slots isolated", async () => {
    const cache = new TokenCache();
    const [key, token] = await Promise.all([
      cache.read("key", async () => "key-1"),
      cache.read("token", async () => "token-1"),
    ]);

    expect(key).toBe("key-1");
    expect(token).toBe("token-1");
    expect(cache.refreshCount("key")).toBe(1);
    expect(cache.refreshCount("token")).toBe(1);
  });
});
