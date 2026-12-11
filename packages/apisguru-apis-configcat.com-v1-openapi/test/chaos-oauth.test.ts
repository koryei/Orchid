import { describe, expect, test } from "bun:test";
import { ConfigCatClient } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import { delay, emptyResponse, jsonResponse, makeClient, mockTransport } from "./chaos-support";

interface CredentialSource {
  refreshes: number;
  inFlight: number;
  maxInFlight: number;
}

/** Credential supplier that counts refreshes and tracks concurrency. */
function countingSupplier(source: CredentialSource, latencyMs = 5) {
  return async (): Promise<{ username: string; password: string }> => {
    source.refreshes += 1;
    source.inFlight += 1;
    source.maxInFlight = Math.max(source.maxInFlight, source.inFlight);
    await delay(latencyMs);
    source.inFlight -= 1;
    return { username: `user-${source.refreshes}`, password: "pw" };
  };
}

function raceClient(fetchImpl: typeof globalThis.fetch, source: CredentialSource, latencyMs = 5): ConfigCatClient {
  return new ConfigCatClient({
    fetch: fetchImpl,
    maxRetries: 0,
    getCredentials: countingSupplier(source, latencyMs),
  });
}

describe("OAuth: single-flight credential refresh", () => {
  test("ten concurrent requests trigger exactly one refresh", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const source: CredentialSource = { refreshes: 0, inFlight: 0, maxInFlight: 0 };
    const client = raceClient(fetch, source);
    await Promise.all(Array.from({ length: 10 }, () => client.getMe()));
    expect(source.refreshes).toBe(1);
    expect(source.maxInFlight).toBe(1);
  });

  test("concurrent requests all share the same refreshed credential", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const source: CredentialSource = { refreshes: 0, inFlight: 0, maxInFlight: 0 };
    const client = raceClient(fetch, source);
    await Promise.all([client.getMe(), client.getProducts(), client.getOrganizations()]);
    const auth = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(auth).toEqual(new Set([`Basic ${btoa("user-1:pw")}`]));
  });

  test("a later wave refreshes again once the first refresh settled", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const source: CredentialSource = { refreshes: 0, inFlight: 0, maxInFlight: 0 };
    const client = raceClient(fetch, source);
    await Promise.all([client.getMe(), client.getMe()]);
    await Promise.all([client.getMe(), client.getMe()]);
    expect(source.refreshes).toBe(2);
  });

  test("a rejected refresh is not cached and the next request retries it", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    let attempts = 0;
    const client = new ConfigCatClient({
      fetch,
      maxRetries: 0,
      getCredentials: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("token endpoint unavailable");
        return { username: "user-2", password: "pw" };
      },
    });
    await expect(client.getMe()).rejects.toThrow(/token endpoint unavailable/);
    await expect(client.getMe()).resolves.toEqual({});
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the same refresh rejection", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    let attempts = 0;
    const client = new ConfigCatClient({
      fetch,
      maxRetries: 0,
      getCredentials: async () => {
        attempts += 1;
        await delay(5);
        throw new Error("refresh failed");
      },
    });
    const results = await Promise.allSettled([client.getMe(), client.getMe(), client.getMe()]);
    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("a retry racing with other callers never doubles the refresh", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, {}) : jsonResponse(200, { ok: true })
    );
    const source: CredentialSource = { refreshes: 0, inFlight: 0, maxInFlight: 0 };
    const client = new ConfigCatClient({
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      getCredentials: countingSupplier(source, 5),
    });
    await Promise.all([client.getMe(), client.getMe()]);
    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(source.maxInFlight).toBe(1);
  });

  test("static credentials never invoke the supplier", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new ConfigCatClient({
      fetch,
      username: "static-user",
      password: "static-pw",
      getCredentials: () => {
        refreshes += 1;
        return { username: "dynamic", password: "dynamic" };
      },
    });
    await client.getMe();
    expect(refreshes).toBe(0);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("static-user:static-pw")}`);
  });

  test("an undefined supplier result sends no Authorization header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new ConfigCatClient({ fetch, getCredentials: () => undefined });
    await client.getMe();
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("OAuth: token leakage under chaos", () => {
  test("a 429 error message never leaks the credential", async () => {
    const { fetch } = mockTransport(() => jsonResponse(429, { message: "quota" }, { "Retry-After": "0" }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const error = (await client.getMe().catch((err: unknown) => err)) as Error;
    expect(error.message).not.toContain("api-secret");
    expect(error.message).not.toContain(btoa("api-user:api-secret"));
  });

  test("a 500 error message keeps the status but drops the credential", async () => {
    const { fetch } = mockTransport(() => emptyResponse(500));
    const client = makeClient(fetch, { maxRetries: 0 });
    const error = (await client.getMe().catch((err: unknown) => err)) as Error;
    expect(error.message).toContain("HTTP 500");
    expect(error.message).not.toContain("api-secret");
  });

  test("MCP handlers share the single-flight refresh across concurrent tool calls", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, []));
    const source: CredentialSource = { refreshes: 0, inFlight: 0, maxInFlight: 0 };
    const client = raceClient(fetch, source);
    await Promise.all([
      callMcpTool("get_products", {}, client),
      callMcpTool("get_organizations", {}, client),
      callMcpTool("get_tags", { productId: "p-1" }, client),
    ]);
    expect(source.refreshes).toBe(1);
  });
});

describe("chaos: MCP edge cases", () => {
  test("MCP tool surfaces a retried 503 as a ConfigCatApiError", async () => {
    const { fetch } = mockTransport(() => jsonResponse(503, { message: "down" }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(callMcpTool("get_me", {}, client)).rejects.toThrow(/HTTP 503/);
  });

  test("MCP tool rejects an invalid path parameter before any request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("get_config", { configId: "a\r\nb" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("MCP tool rejects a non-integer id for an integer path parameter", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_setting");
    expect(tool?.inputSchema.safeParse({ settingId: 1.5 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ settingId: 1 }).success).toBe(true);
  });

  test("MCP tool forwards query parameters to the SDK", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await callMcpTool(
      "get_auditlogs",
      { productId: "p-1", configId: "cfg-1", fromUtcDateTime: "2024-01-01T00:00:00Z" },
      client
    );
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/products/p-1/auditlogs");
    expect(url.searchParams.get("configId")).toBe("cfg-1");
    expect(url.searchParams.get("fromUtcDateTime")).toBe("2024-01-01T00:00:00Z");
  });
});
