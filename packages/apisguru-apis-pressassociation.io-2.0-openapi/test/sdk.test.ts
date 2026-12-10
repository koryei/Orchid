import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { TvApiError, TvClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): TvClient {
  return new TvClient({
    baseUrl: "https://tv.api.pressassociation.io/v2",
    apiKey: "test-key",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 1_000,
  });
}

describe("TvClient", () => {
  test("listAssets issues an apikey-authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { hasNext: false, item: [] }));
    const client = makeClient(fetch);
    const page = await client.listAssets({ limit: 2, aliases: false });
    expect(page).toEqual({ hasNext: false, item: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://tv.api.pressassociation.io/v2/asset?limit=2&aliases=false");
    expect(calls[0]?.headers.get("apikey")).toBe("test-key");
  });

  test("getAsset interpolates the path parameter and forwards aliases", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "asset-1", type: "movie" }));
    const client = makeClient(fetch);
    const asset = await client.getAsset("asset-1", { aliases: true });
    expect(asset).toEqual({ id: "asset-1", type: "movie" });
    expect(calls[0]?.url).toBe("https://tv.api.pressassociation.io/v2/asset/asset-1?aliases=true");
  });

  test("getCatalogueAssetDetail nests two path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "asset-2" }));
    const client = makeClient(fetch);
    await client.getCatalogueAssetDetail("cat-1", "asset-2");
    expect(calls[0]?.url).toBe("https://tv.api.pressassociation.io/v2/catalogue/cat-1/asset/asset-2");
  });

  test("listSchedule serialises the required channel and start parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { hasNext: false, total: 0, item: [] }));
    const client = makeClient(fetch);
    await client.listSchedule({ channelId: "chan-1", start: "2018-09-11T00:00:00Z" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v2/schedule");
    expect(url.searchParams.get("channelId")).toBe("chan-1");
    expect(url.searchParams.get("start")).toBe("2018-09-11T00:00:00Z");
    expect(url.searchParams.has("end")).toBe(false);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { total: 1, item: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listPlatforms();
    expect(page).toEqual({ total: 1, item: [] });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0.001" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listCatalogues();
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a TvApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Asset not found" }));
    const client = makeClient(fetch);
    const err = await client.getAsset("missing").catch((failure: unknown) => failure);
    expect(err instanceof TvApiError).toBe(true);
    const apiError = err as TvApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Asset not found");
  });

  test("aborts the request when the timeout elapses", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = makeClient(hangingFetch as typeof globalThis.fetch, { timeoutMs: 5 });
    await expect(client.listFeatureTypes()).rejects.toThrow("aborted");
  });

  test("resolves a fresh api key through getApiKey for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new TvClient({
      fetch,
      maxRetries: 0,
      getApiKey: () => {
        counter += 1;
        return `key-${counter}`;
      },
    });
    await client.listCatalogues();
    await client.listCatalogues();
    expect(calls[0]?.headers.get("apikey")).toBe("key-1");
    expect(calls[1]?.headers.get("apikey")).toBe("key-2");
  });

  test("tolerates an empty response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.listCatalogues()).resolves.toBeUndefined();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://tv.api.pressassociation.io/v2", "/asset/{assetId}", { assetId: "asset 1" }, {
      limit: 10,
      aliases: undefined,
    });
    expect(url).toBe("https://tv.api.pressassociation.io/v2/asset/asset%201?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://tv.api.pressassociation.io/v2", "/asset/{assetId}", { assetId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/asset")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://tv.api.pressassociation.io/v2", "/asset/{assetId}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("never emits raw CR/LF from query values", () => {
    const url = buildUrl("https://tv.api.pressassociation.io/v2", "/asset", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_assets handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { item: [{ id: "asset-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_assets", { limit: 1 }, client);
    expect(result).toEqual({ item: [{ id: "asset-1" }] });
    expect(calls[0]?.url).toBe("https://tv.api.pressassociation.io/v2/asset?limit=1");
  });

  test("get_asset_contributors handler forwards path and query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { total: 0, item: [] }));
    const client = makeClient(fetch);
    await callMcpTool("get_asset_contributors", { assetId: "asset-1", aliases: false }, client);
    expect(calls[0]?.url).toBe("https://tv.api.pressassociation.io/v2/asset/asset-1/contributor?aliases=false");
  });

  test("list_platform_regions handler interpolates the platform id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { total: 0, item: [] }));
    const client = makeClient(fetch);
    await callMcpTool("list_platform_regions", { platformId: "platform-1" }, client);
    expect(calls[0]?.url).toBe("https://tv.api.pressassociation.io/v2/platform/platform-1/region");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_asset");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ assetId: "a", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ assetId: "../escape" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ assetId: "asset-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("list_feature_types handler is parameterless and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { total: 0, item: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_feature_types", {}, client);
    expect(result).toEqual({ total: 0, item: [] });
    expect(calls[0]?.url).toBe("https://tv.api.pressassociation.io/v2/feature-type");
    expect(calls[0]?.headers.get("apikey")).toBe("test-key");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(ep.method).toBe("GET");
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-pressassociation.io-2.0-openapi", "test"))).toBe(true);
  });
});
