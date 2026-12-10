import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("declares every operation with a method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /apps/");
    expect(keys).toContain("POST /apps/");
    expect(keys).toContain("GET /apps/{appId}/versions/{versionId}/train");
    expect(keys).toContain("GET /package/{appId}/slot/{slotName}/gzip");
  });
});

describe("OrchidClient", () => {
  test("call() substitutes path params, query params and the subscription key", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "app-1", name: "demo" }]));
    const client = new OrchidClient({ fetch, subscriptionKey: "secret-key" });
    const result = await client.call("Versions_List", {
      params: { appId: "app-1" },
      query: { skip: 0, take: 10 },
    });
    expect(result).toEqual([{ id: "app-1", name: "demo" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apps/app-1/versions");
    expect(url.searchParams.get("skip")).toBe("0");
    expect(url.searchParams.get("take")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() serialises a JSON body for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json("created-guid", 201));
    const client = createClient({ fetch });
    const payload = { name: "MyApp", culture: "en-us" };
    const created = await client.call("Apps_Add", { body: payload });
    expect(created).toBe("created-guid");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("call() rejects unknown operation ids and missing path params", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("Nope_NotReal")).rejects.toThrow("Unknown operationId");
    await expect(client.call("Apps_Get")).rejects.toThrow('Missing path parameter "appId"');
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["en-us"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Apps_ListSupportedCultures")).resolves.toEqual(["en-us"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with the parsed body when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Apps_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadArgument" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("Apps_Get", { params: { appId: "abc" } })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("Apps_ListDomains")).rejects.toThrow("Malformed JSON response");
  });

  test("returns raw text for binary package downloads", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("GZIP-BYTES", { status: 200, headers: { "Content-Type": "application/octet-stream" } })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://westus.api.cognitive.microsoft.com/luis/api/v2.0" });
    const data = await client.call("Apps_PackageTrainedApplicationAsGzip", {
      params: { appId: "app-1", versionId: "0.1" },
    });
    expect(data).toBe("GZIP-BYTES");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/luis/api/v2.0/package/app-1/versions/0.1/gzip");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("Apps_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apps/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("Apps_List", { headers: { "X-Test": "a\r\nInjected: 1" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes exactly one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameter schemas are strict about declared placeholders", () => {
    const schema = buildInputSchema("/apps/{appId}/versions/{versionId}/train");
    expect(schema.safeParse({ params: { appId: "a", versionId: "0.1" } }).success).toBe(true);
    expect(schema.safeParse({ params: { appId: "a" } }).success).toBe(false);
    expect(schema.safeParse({ params: { appId: "a", versionId: "0.1", extra: 1 } }).success).toBe(false);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json(["en-us", "fr-fr"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Apps_ListSupportedCultures");
    if (!tool) {
      throw new Error("Apps_ListSupportedCultures tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('["en-us","fr-fr"]');
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/apps/cultures");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("apps_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("apps_get", { params: { appId: "app-1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-cognitiveservices-luis-authoring-2.0-swagger");
  });
});
