import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudAssetClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  encodePathValue,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares 20 unique operations with operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(20);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(20);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("cloudasset."))).toBe(true);
  });
});

describe("CloudAssetClient", () => {
  test("reads a saved query and parses the JSON response", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/1/savedQueries/q", description: "d" }) }]);
    const client = createClient({ baseUrl: "https://cloudasset.test", fetch });
    const saved = await client.getSavedQuery("projects/1/savedQueries/q");
    expect(saved.description).toBe("d");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/1/savedQueries/q");
  });

  test("lists assets with repeated array query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ assets: [], readTime: "2024-01-01T00:00:00Z" }) }]);
    const client = new CloudAssetClient({ baseUrl: "https://cloudasset.test", fetch });
    const page = await client.listAssets("projects/demo", {
      query: { assetTypes: ["compute.googleapis.com/Disk", "storage.googleapis.com/Bucket"], pageSize: 5 },
    });
    expect(page.readTime).toBe("2024-01-01T00:00:00Z");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("assetTypes")).toEqual([
      "compute.googleapis.com/Disk",
      "storage.googleapis.com/Bucket",
    ]);
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("creates a feed with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/1/feeds/f" }) }]);
    const client = createClient({ baseUrl: "https://cloudasset.test", fetch });
    const feed = await client.createFeed("projects/demo", { feedId: "f" });
    expect(feed.name).toBe("projects/1/feeds/f");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ feedId: "f" });
  });

  test("encodes nested resource names but rejects traversal segments", () => {
    expect(encodePathValue("projects/123/zones/us east1")).toBe("projects/123/zones/us%20east1");
    expect(() => encodePathValue("projects/../admin")).toThrow();
    expect(() => encodePathValue("projects/a\\b")).toThrow();
    expect(() => buildUrl("https://cloudasset.test", "/v1/{name}", {})).toThrow("Missing path parameter");
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ ok: true }) }]);
    const client = createClient({ baseUrl: "https://cloudasset.test", fetch, baseDelayMs: 1 });
    const result = await client.searchAllResources("projects/demo");
    expect(result.ok).toBe(true);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: "https://cloudasset.test", fetch, baseDelayMs: 1 });
    const failure = client.getSavedQuery("projects/1/savedQueries/missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends bearer auth and api key headers", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://cloudasset.test", fetch, token: "t0ken", apiKey: "k3y" });
    await client.searchAllIamPolicies("organizations/123");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer t0ken");
    expect(calls[0]?.headers.get("x-goog-api-key")).toBe("k3y");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: "https://cloudasset.test", fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.searchAllResources("projects/demo")).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per endpoint with handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/1/savedQueries/q" }) }]);
    const context = createToolContext({ baseUrl: "https://cloudasset.test", fetch });
    const result = await callTool("cloudasset_savedQueries_get", { name: "projects/1/savedQueries/q" }, context);
    expect(result).toEqual({ name: "projects/1/savedQueries/q" });
    expect(calls[0]?.url.endsWith("/v1/projects/1/savedQueries/q")).toBe(true);
  });

  test("maps camelCase tool input onto Google wire query names", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const context = createToolContext({ baseUrl: "https://cloudasset.test", fetch });
    await callTool(
      "cloudasset_assets_list",
      { parent: "projects/demo", assetTypes: ["compute.googleapis.com/Disk"], pageSize: 3 },
      context
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/assets");
    expect(url.searchParams.get("assetTypes")).toBe("compute.googleapis.com/Disk");
    expect(url.searchParams.get("pageSize")).toBe("3");
  });

  test("sends the export request body through the operation tool", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "operations/1", done: false }) }]);
    const context = createToolContext({ baseUrl: "https://cloudasset.test", fetch });
    const operation = await callTool(
      "cloudasset_exportAssets",
      { parent: "projects/demo", exportAssetsRequest: { contentType: "RESOURCE" } },
      context
    );
    expect(operation).toEqual({ name: "operations/1", done: false });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contentType: "RESOURCE" });
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://cloudasset.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("cloudasset_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("cloudasset_savedQueries_get", { name: "" }, context)).rejects.toThrow();
    await expect(callTool("cloudasset_savedQueries_get", { name: "x", extra: 1 }, context)).rejects.toThrow();
  });
});
