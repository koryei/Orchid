import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { MuxApiError, MuxClient, SDK_ENDPOINTS, buildUrl, getAsset, listAssets, operation } from "../src/client";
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

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { maxRetries?: number; baseDelayMs?: number } = {}): MuxClient {
  return new MuxClient({
    baseUrl: "https://api.mux.com",
    tokenId: "token-id",
    tokenSecret: "token-secret",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("MuxClient", () => {
  test("listAssets issues a basic-authenticated GET on the assets path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [{ id: "asset-1" }] }));
    const client = makeClient(fetch);
    const result = await listAssets(client, { query: { limit: 5 } });
    expect(result).toEqual({ data: [{ id: "asset-1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.mux.com/video/v1/assets?limit=5");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("token-id:token-secret")}`);
  });

  test("getAsset interpolates the asset path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "asset-9", status: "ready" } }));
    const client = makeClient(fetch);
    const asset = await getAsset(client, { pathParams: { ASSET_ID: "asset-9" } });
    expect(asset).toEqual({ data: { id: "asset-9", status: "ready" } });
    expect(calls[0]?.url).toBe("https://api.mux.com/video/v1/assets/asset-9");
  });

  test("operation() builds a reusable helper bound to one route", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [] }));
    const client = makeClient(fetch);
    const listUploads = operation("GET", "/video/v1/uploads");
    await listUploads(client, { query: { page: 2 } });
    await listUploads(client);
    expect(calls[0]?.url).toBe("https://api.mux.com/video/v1/uploads?page=2");
    expect(calls[1]?.url).toBe("https://api.mux.com/video/v1/uploads");
  });

  test("createAsset sends a JSON body with the correct content type", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { data: { id: "asset-2" } }));
    const client = makeClient(fetch);
    await client.request("POST", "/video/v1/assets", { body: { playback_policy: ["public"] } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ playback_policy: ["public"] });
  });

  test("a string body is forwarded verbatim without a JSON content type", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.request("PUT", "/video/v1/uploads/{UPLOAD_ID}/cancel", {
      pathParams: { UPLOAD_ID: "up-1" },
      body: "raw-payload",
    });
    expect(calls[0]?.body).toBe("raw-payload");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("deleteAsset accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      client.request("DELETE", "/video/v1/assets/{ASSET_ID}", { pathParams: { ASSET_ID: "asset-1" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: "rate limited" }, { "Retry-After": "1" }) : jsonResponse(200, { data: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2 });
    const result = await listAssets(client);
    expect(result).toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 with linear backoff and stops after maxRetries", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(503, { error: "unavailable" }));
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    await expect(listAssets(client)).rejects.toBeInstanceOf(MuxApiError);
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 404 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { error: "missing" }));
    const client = makeClient(fetch, { maxRetries: 3 });
    await expect(listAssets(client)).rejects.toBeInstanceOf(MuxApiError);
    expect(calls).toHaveLength(1);
  });

  test("surfaces a MuxApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { messages: ["Asset not found"] } }));
    const client = makeClient(fetch);
    const err = await getAsset(client, { pathParams: { ASSET_ID: "missing" } }).catch((e: unknown) => e);
    expect(err instanceof MuxApiError).toBe(true);
    const apiError = err as MuxApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { messages: string[] } }).error.messages[0]).toBe("Asset not found");
  });

  test("refreshes credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new MuxClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { tokenId: `id-${counter}`, tokenSecret: `secret-${counter}` };
      },
    });
    await client.request("GET", "/video/v1/assets");
    await client.request("GET", "/video/v1/assets");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("id-1:secret-1")}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("id-2:secret-2")}`);
  });

  test("merges default and per-request headers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new MuxClient({ fetch, maxRetries: 0, headers: { "X-Default": "1" } });
    await client.request("GET", "/video/v1/assets", { headers: { "X-Request": "2" } });
    expect(calls[0]?.headers.get("X-Default")).toBe("1");
    expect(calls[0]?.headers.get("X-Request")).toBe("2");
  });

  test("rejects header values containing CR or LF", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new MuxClient({ fetch, maxRetries: 0, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.request("GET", "/video/v1/assets")).rejects.toThrow();
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new MuxClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.request("GET", "/video/v1/assets")).rejects.toThrow();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends repeated query values", () => {
    const url = buildUrl(
      "https://api.mux.com",
      "/data/v1/metrics/{METRIC_ID}/breakdown",
      { METRIC_ID: "views" },
      { "filters[]": ["country:US", "browser:chrome"], group_by: "country", page: undefined }
    );
    expect(url).toBe(
      "https://api.mux.com/data/v1/metrics/views/breakdown?filters%5B%5D=country%3AUS&filters%5B%5D=browser%3Achrome&group_by=country"
    );
  });

  test("keeps a base path prefix and drops null query values", () => {
    const url = buildUrl("https://proxy.example/mux/", "/video/v1/assets", undefined, { page: 1, cursor: null });
    expect(url).toBe("https://proxy.example/mux/video/v1/assets?page=1");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.mux.com", "/video/v1/assets/{ASSET_ID}", { ASSET_ID: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/video/v1/assets")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.mux.com", "/video/v1/assets/{ASSET_ID}")).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(MCP_TOOLS_BY_NAME.size).toBe(MCP_TOOLS.length);
  });

  test("covers every OpenAPI operation in the committed spec", async () => {
    const specPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../../specs/valid/apisguru-apis-mux.com-v1-openapi.json"
    );
    const spec = (await Bun.file(specPath).json()) as { paths: Record<string, Record<string, unknown>> };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(spec.paths)) {
      for (const m of methods) {
        if (ops[m]) expected.push(`${m.toUpperCase()} ${p}`);
      }
    }
    const actual = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(actual.sort()).toEqual(expected.sort());
  });

  test("list_assets handler reaches the SDK client with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [{ id: "asset-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_assets", { query: { limit: 3 } }, client);
    expect(result).toEqual({ data: [{ id: "asset-1" }] });
    expect(calls[0]?.url).toBe("https://api.mux.com/video/v1/assets?limit=3");
  });

  test("create_asset handler validates and forwards the JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { data: { id: "asset-new" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_asset",
      { body: { input: [{ url: "https://example.com/v.mp4" }], playback_policy: ["public"] } },
      client
    );
    expect(result).toEqual({ data: { id: "asset-new" } });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      input: [{ url: "https://example.com/v.mp4" }],
      playback_policy: ["public"],
    });
  });

  test("get_asset handler interpolates the asset id from the path template", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "asset-1" } }));
    const client = makeClient(fetch);
    await callMcpTool("get_asset", { asset_id: "asset-1" }, client);
    expect(calls[0]?.url).toBe("https://api.mux.com/video/v1/assets/asset-1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_asset");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ asset_id: "a", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ asset_id: "a" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("operation ids are deterministic snake_case", () => {
    const asset = SDK_ENDPOINTS.find((ep) => ep.method === "GET" && ep.path === "/video/v1/assets/{ASSET_ID}");
    expect(asset?.operationId).toBe("get_video_v1_assets_asset_id");
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-mux.com-v1-openapi", "test"))).toBe(true);
  });
});
