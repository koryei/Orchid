import { describe, expect, test } from "bun:test";
import { ApiError, DisplayVideoClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, ToolInput, createMcpServer, findTool, toolNameFor } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body?: string;
  headers: Headers;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SAMPLE_ADVERTISER = { advertiserId: "42", displayName: "Acme", partnerId: "7" };

describe("endpoint manifest", () => {
  test("every entry has a method, an absolute path and a unique operation id", () => {
    const ids = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      ids.add(endpoint.operationId);
    }
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });

  test("SDK_ENDPOINTS and MCP_TOOLS expose the same (method, path) pairs", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
  });

  test("tool names are unique and derived from the operation id", () => {
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    expect(toolNameFor("displayvideo.advertisers.adGroupAds.list")).toBe("advertisers_adGroupAds_list");
  });
});

describe("DisplayVideoClient", () => {
  test("builds a same-origin URL with encoded path and query parameters", () => {
    const client = createClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl(
      "/v3/advertisers/{advertiserId}/campaigns/{campaignId}",
      { advertiserId: "42", campaignId: "a b/c" },
      { updateMask: "displayName", pageSize: 10, empty: "", missing: undefined }
    );
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v3/advertisers/42/campaigns/a%20b/c");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });

  test("rejects traversal segments in path parameters", () => {
    const client = createClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/v3/{name}", { name: "../../etc/passwd" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v3/{name}", { name: "ok/../escape" })).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter", () => {
    const client = createClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/v3/{advertiserId}")).toThrow("Missing required path parameter");
  });

  test("sends the bearer token and parses a JSON response", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ADVERTISER)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getAdvertiser("42");

    expect(result.displayName).toBe("Acme");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.url).toBe("https://displayvideo.googleapis.com/v3/advertisers/42");
  });

  test("serializes a JSON body for POST operations", async () => {
    const mock = makeFetch([jsonResponse({ campaignId: "9" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.call("displayvideo.advertisers.campaigns.create", {
      path: { advertiserId: "42" },
      body: { displayName: "Q3" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ displayName: "Q3" });
    expect(call?.url).toBe("https://displayvideo.googleapis.com/v3/advertisers/42/campaigns");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_ADVERTISER),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAdvertiser("42");

    expect(result.advertiserId).toBe("42");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_ADVERTISER),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAdvertiser("42");

    expect(result.partnerId).toBe("7");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAdvertiser("42")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = new DisplayVideoClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAdvertiser("42")).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts an in-flight request when the caller signal fires", async () => {
    const controller = new AbortController();
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = createClient({ fetch: hangingFetch as typeof globalThis.fetch, maxRetries: 0 });
    const pending = client.getAdvertiser("42", { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toThrow("aborted");
  });

  test("unknown operation ids are rejected", () => {
    const client = createClient();
    expect(() => client.endpoint("displayvideo.nope.nope")).toThrow("Unknown operation");
  });
});

describe("MCP tool handlers", () => {
  test("each tool exposes a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schema rejects unknown properties", () => {
    expect(ToolInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(ToolInput.safeParse({ query: { pageSize: 5 } }).success).toBe(true);
  });

  test("a path-bearing tool rejects input missing the path parameter", () => {
    const tool = findTool("advertisers_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("callTool validates input and dispatches to the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ADVERTISER)]);
    const server = createMcpServer({ fetch: mock.fetch });
    const result = await server.callTool("advertisers_get", { path: { advertiserId: "42" } });

    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_ADVERTISER);
    expect(mock.calls[0]?.url).toBe("https://displayvideo.googleapis.com/v3/advertisers/42");
  });

  test("callTool rejects an unknown tool name", async () => {
    const server = createMcpServer();
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow("Unknown tool");
  });

  test("tool handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "boom" }, 500)]);
    const tool = findTool("advertisers_get");
    const server = createMcpServer({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 0 });
    const failing = server.callTool("advertisers_get", { path: { advertiserId: "42" } });
    await expect(failing).rejects.toBeInstanceOf(ApiError);
    expect(typeof tool?.handler).toBe("function");
    expect(mock.calls.length).toBe(1);
  });
});
