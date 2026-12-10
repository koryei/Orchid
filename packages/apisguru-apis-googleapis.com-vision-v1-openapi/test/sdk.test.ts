import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VisionClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /v1/images:annotate");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("POST /v1/{parent}/products:purge");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(23);
  });
});

describe("VisionClient", () => {
  test("annotateImages posts the JSON body to /v1/images:annotate", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [{ labelAnnotations: [] }] }));
    const client = new VisionClient({ fetch });
    const payload = { requests: [{ image: { content: "aGk=" }, features: [{ type: "LABEL_DETECTION" }] }] };
    const result = await client.annotateImages(payload);
    expect(result).toEqual({ responses: [{ labelAnnotations: [] }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vision.googleapis.com/v1/images:annotate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("annotateFilesAtParent encodes the parent path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [] }));
    const client = new VisionClient({ fetch });
    await client.annotateFilesAtParent("projects/project-A/locations/eu", { requests: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/project-A/locations/eu/files:annotate");
  });

  test("getOperation forwards paging and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = createClient({ fetch });
    const operation = await client.getOperation("operations/1", { filter: "done=true", pageSize: 5 });
    expect(operation.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/operations/1");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("patchProductSet sends PATCH with updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/productSets/s" }));
    const client = new VisionClient({ fetch });
    await client.patchProductSet(
      "projects/p/locations/l/productSets/s",
      { displayName: "renamed" },
      { updateMask: "display_name" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/productSets/s");
    expect(url.searchParams.get("updateMask")).toBe("display_name");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "renamed" });
  });

  test("deleteProductSet issues a DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VisionClient({ fetch });
    await client.deleteProductSet("projects/p/locations/l/productSets/s");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
  });

  test("listProductSets maps camelCase query names to wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({ productSets: [] }));
    const client = new VisionClient({ fetch });
    await client.listProductSets("projects/p/locations/l", {
      pageSize: 10,
      accessToken: "token-1",
      xgafv: "2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("access_token")).toBe("token-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("rejects path traversal and control characters in path parameters", async () => {
    const client = new VisionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.deleteProductSet("projects/../../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getOperation("operations/\u0000evil")).rejects.toThrow("Control character");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the base path", () => {
    expect(() => new VisionClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/images:annotate")).toThrow(
      "Unsupported protocol"
    );
    const client = new VisionClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/images:annotate").toString()).toBe(
      "https://example.test/api/v1/images:annotate"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ responses: [] })
    );
    const client = new VisionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.annotateImages({ requests: [] })).resolves.toEqual({ responses: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new VisionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProducts("projects/p/locations/l").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new VisionClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VisionClient({ fetch, maxRetries: 0 });
    await expect(client.annotateImages({})).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new VisionClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.annotateImages({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new VisionClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.annotateImages({})).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("annotate_images handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [{ safeSearchAnnotation: {} }] }));
    const tools = createMcpTools(new VisionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "annotate_images");
    if (!tool) {
      throw new Error("annotate_images tool missing");
    }
    const result = await tool.handler({ body: { requests: [] } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"responses\":[{\"safeSearchAnnotation\":{}}]}");
    expect(calls).toHaveLength(1);
  });

  test("create_product_set validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new VisionClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_product_set", { parent: "projects/p/locations/l" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const traversal = await server.callTool("create_product_set", {
      parent: "projects/../secret",
      body: {},
    });
    expect(traversal.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_product_set", {
      parent: "projects/p/locations/l",
      body: { displayName: "set" },
      query: { productSetId: "set-1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new VisionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-vision-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
