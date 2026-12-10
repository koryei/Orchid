import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { GettyImagesApiError, GettyImagesClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import * as pkg from "../src/index";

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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): GettyImagesClient {
  return new GettyImagesClient({
    baseUrl: "https://api.gettyimages.com",
    apiKey: "test-key",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("GettyImagesClient", () => {
  test("getCountries sends the API key and bearer token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { countries: [{ iso_alpha_2: "US" }] }));
    const client = makeClient(fetch);
    const result = await client.getCountries();
    expect(result).toEqual({ countries: [{ iso_alpha_2: "US" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/countries");
    expect(calls[0]?.headers.get("Api-Key")).toBe("test-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getImages serialises array query parameters comma separated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { images: [] }));
    const client = makeClient(fetch);
    await client.getImages({ query: { ids: ["1", "2", "3"], fields: ["summary_set", "id"] } });
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/images?ids=1%2C2%2C3&fields=summary_set%2Cid");
  });

  test("downloadImage posts a JSON body and forwards optional headers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { uri: "https://delivery.example/1.jpg" }));
    const client = makeClient(fetch);
    const result = await client.downloadImage({
      path: { id: "12345" },
      query: { auto_download: false, file_type: "jpg", height: "1080" },
      headers: { "Accept-Language": "en-US" },
      body: { project_code: "proj-1" },
    });
    expect(result).toEqual({ uri: "https://delivery.example/1.jpg" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://api.gettyimages.com/v3/downloads/images/12345?auto_download=false&file_type=jpg&height=1080"
    );
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ project_code: "proj-1" });
  });

  test("uploadSearchImage sends raw bytes without a JSON content type", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const bytes = new Uint8Array([0xff, 0xd8, 0xff]);
    await client.uploadSearchImage({
      path: { "file-name": "my-test-image.jpg" },
      headers: { "Content-Type": "image/jpeg" },
      body: bytes,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/search/by-image/uploads/my-test-image.jpg");
    expect(calls[0]?.headers.get("Content-Type")).toBe("image/jpeg");
  });

  test("confirmAssetChanges interpolates the change-set id and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.confirmAssetChanges({ path: { "change-set-id": 987654 } })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/asset-changes/change-sets/987654");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { collections: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2 });
    const result = await client.getCollections();
    expect(result).toEqual({ collections: [] });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { first_name: "Ada" })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    const me = await client.getCurrentCustomer();
    expect(me).toEqual({ first_name: "Ada" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a GettyImagesApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Image not found" }));
    const client = makeClient(fetch);
    const err = await client.getImage({ path: { id: "nope" } }).catch((caught: unknown) => caught);
    expect(err instanceof GettyImagesApiError).toBe(true);
    const apiError = err as GettyImagesApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Image not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new GettyImagesClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getCountries();
    await client.getCountries();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    expect(calls[0]?.headers.get("Api-Key")).toBeNull();
  });

  test("call() dispatches by operation id and rejects unknown ids", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { first_name: "Ada" }));
    const client = makeClient(fetch);
    await client.call("getCurrentCustomer");
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/customers/current");
    expect(() => client.call("nope" as "getCountries")).toThrow("Unknown operation");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.gettyimages.com", "/v3/boards/{board_id}/assets", { board_id: "board 1" }, {
      asset_ids: ["a", "b"],
      missing: undefined,
    });
    expect(url).toBe("https://api.gettyimages.com/v3/boards/board%201/assets?asset_ids=a%2Cb");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.gettyimages.com", "/v3/images/{id}", { id: "../admin" })).toThrow();
    expect(() => buildUrl("https://api.gettyimages.com", "/v3/images/{id}", { id: "a/b" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v3/countries")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.gettyimages.com", "/v3/events/{id}")).toThrow(
      "Missing required path parameter: id"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.gettyimages.com", "/v3/countries", undefined, { q: "a\r\nX-Injected: 1" });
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

  test("getCountries handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { countries: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("getCountries", {}, client);
    expect(result).toEqual({ countries: [] });
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/countries");
  });

  test("createBoard handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "board-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("createBoard", { body: { name: "Heroes", description: "best of" } }, client);
    expect(result).toEqual({ id: "board-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/boards");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "Heroes", description: "best of" });
  });

  test("getSimilarImages handler forwards path, query and headers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { images: [] }));
    const client = makeClient(fetch);
    await callMcpTool(
      "getSimilarImages",
      { id: "123", query: { fields: ["summary_set"], page: 2 }, headers: { acceptLanguage: "de" } },
      client
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/images/123/similar?fields=summary_set&page=2");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("de");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("getCountries");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: { unknown: 1 } }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("reportUsageBatch handler forwards up to 1000 usage records", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "batch-1" }));
    const client = makeClient(fetch);
    const body = [{ asset_id: "520621493", quantity: 2, usage_date: "2024-01-31" }];
    const result = await callMcpTool("reportUsageBatch", { id: "batch-1", body }, client);
    expect(result).toEqual({ id: "batch-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.gettyimages.com/v3/usage-batches/batch-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(ep.method);
    }
  });

  test("index.ts re-exports the client, MCP surface and types", () => {
    expect(pkg.SDK_ENDPOINTS).toHaveLength(SDK_ENDPOINTS.length);
    expect(pkg.MCP_TOOLS).toHaveLength(MCP_TOOLS.length);
    expect(pkg.GettyImagesClient).toBe(GettyImagesClient);
    expect(pkg.GettyImagesApiError).toBe(GettyImagesApiError);
    expect(typeof pkg.callMcpTool).toBe("function");
    expect(typeof pkg.buildUrl).toBe("function");
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-gettyimages.com-3-openapi", "test"))).toBe(true);
  });
});
