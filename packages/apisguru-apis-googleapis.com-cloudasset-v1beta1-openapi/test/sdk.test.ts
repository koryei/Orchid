import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1beta1/{name}",
      "GET /v1beta1/{parent}:batchGetAssetsHistory",
      "POST /v1beta1/{parent}:exportAssets",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("expandPath encodes resource names and rejects traversal", () => {
    expect(expandPath("/v1beta1/{name}", { name: "projects/123/operations/abc" })).toBe(
      "/v1beta1/projects/123/operations/abc"
    );
    expect(() => expandPath("/v1beta1/{name}", { name: "projects/../secret" })).toThrow(
      "Invalid resource name segment"
    );
    expect(() => expandPath("/v1beta1/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("OrchidClient", () => {
  test("getOperation hits /v1beta1/{name} and decodes the Operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/operations/o", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.getOperation("projects/p/operations/o");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://cloudasset.googleapis.com/v1beta1/projects/p/operations/o");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token header and API key query param", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, accessToken: "tok", apiKey: "k-123" });
    await client.getOperation("projects/p/operations/o", { prettyPrint: true });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("batchGetAssetsHistory forwards asset names and the time window", async () => {
    const assets = [{ asset: { name: "//compute.googleapis.com/x" }, deleted: false }];
    const { fetch, calls } = mockFetch(() => json({ assets }));
    const client = new OrchidClient({ fetch });
    const res = await client.batchGetAssetsHistory("projects/my-project", {
      assetNames: ["//compute.googleapis.com/a", "//compute.googleapis.com/b"],
      contentType: "RESOURCE",
      readTimeWindowStartTime: "2024-01-01T00:00:00Z",
      readTimeWindowEndTime: "2024-01-02T00:00:00Z",
    });
    expect(res.assets).toEqual(assets);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/my-project:batchGetAssetsHistory");
    expect(url.searchParams.get("assetNames")).toBe(
      "//compute.googleapis.com/a,//compute.googleapis.com/b"
    );
    expect(url.searchParams.get("contentType")).toBe("RESOURCE");
    expect(url.searchParams.get("readTimeWindow.startTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("readTimeWindow.endTime")).toBe("2024-01-02T00:00:00Z");
  });

  test("exportAssets posts a JSON body to the export endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/operations/export" }));
    const client = new OrchidClient({ fetch });
    const op = await client.exportAssets("projects/my-project", {
      assetTypes: ["google.compute.Disk"],
      contentType: "RESOURCE",
      outputConfig: { gcsDestination: { uriPrefix: "gs://bucket/prefix" } },
    });
    expect(op.name).toBe("projects/p/operations/export");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      assetTypes: ["google.compute.Disk"],
      contentType: "RESOURCE",
      outputConfig: { gcsDestination: { uriPrefix: "gs://bucket/prefix" } },
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ name: "projects/p/operations/o" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/p/operations/o")).resolves.toEqual({
      name: "projects/p/operations/o",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.batchGetAssetsHistory("projects/p").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.exportAssets("projects/p")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("projects/p/operations/o")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getOperation("projects/p/operations/o", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every URL same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl("//evil.test/v1beta1");
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
    expect(() => client.buildUrl("/v1beta1/x", { key: "a b" })).not.toThrow();
    expect(client.buildUrl("/v1beta1/x", { key: "a b" }).searchParams.get("key")).toBe("a b");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getOperation("projects/p/operations/o")).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1beta1/{name}",
      "GET /v1beta1/{parent}:batchGetAssetsHistory",
      "POST /v1beta1/{parent}:exportAssets",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_operation handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "projects/p/operations/o", done: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_operation");
    if (!tool) {
      throw new Error("get_operation tool missing");
    }
    const result = await tool.handler({ name: "projects/p/operations/o" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"projects/p/operations/o","done":true}');
  });

  test("batch_get_assets_history validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad parent" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("batch_get_assets_history", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("batch_get_assets_history", { parent: "projects/p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("export_assets handler passes the body through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/operations/export" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("export_assets", {
      parent: "folders/123",
      assetTypes: ["google.compute.Instance"],
      outputConfig: { gcsDestination: { uri: "gs://bucket/object" } },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/folders/123:exportAssets");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      assetTypes: ["google.compute.Instance"],
      outputConfig: { gcsDestination: { uri: "gs://bucket/object" } },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
