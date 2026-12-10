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
  body: string | null;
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
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("POST /v1beta2/{instance}:applySoftwareUpdate");
    expect(keys).toContain("GET /v1beta2/{parent}/instances");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("memcache."))).toBe(true);
  });

  test("expandPath encodes placeholders and keeps slashes in resource names", () => {
    expect(expandPath("/v1beta2/{parent}/instances", { parent: "projects/p/locations/us-central1" })).toBe(
      "/v1beta2/projects/p/locations/us-central1/instances"
    );
    expect(expandPath("/v1beta2/{name}:cancel", { name: "projects/p/operations/op 1" })).toBe(
      "/v1beta2/projects/p/operations/op%201:cancel"
    );
    expect(() => expandPath("/v1beta2/{name}", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/v1beta2/{name}", { name: "../admin" })).toThrow("Illegal path segment");
  });
});

describe("OrchidClient", () => {
  test("getOperation issues GET on the expanded resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/operations/op", done: true }));
    const client = new OrchidClient({ fetch });
    const operation = await client.getOperation("projects/p/locations/l/operations/op");
    expect(operation.done).toBe(true);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta2/projects/p/locations/l/operations/op");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listInstances forwards pagination filters and credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ resources: [{ name: "a" }], nextPageToken: "t2" }));
    const client = createClient({ fetch, accessToken: "token-1", apiKey: "key-1" });
    const page = await client.listInstances(
      "projects/p/locations/us-central1",
      { filter: "name != my-instance", orderBy: "name", pageSize: 10, pageToken: "t1" },
      { prettyPrint: true }
    );
    expect(page.nextPageToken).toBe("t2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/projects/p/locations/us-central1/instances");
    expect(url.searchParams.get("filter")).toBe("name != my-instance");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("access_token")).toBe("token-1");
    expect(url.searchParams.get("key")).toBe("key-1");
  });

  test("createInstance sends a JSON body and instanceId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://memcache.googleapis.com/" });
    await client.createInstance("projects/p/locations/us-central1", "my-cache", { nodeCount: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("instanceId")).toBe("my-cache");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ nodeCount: 2 });
  });

  test("patchInstance passes updateMask and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/patch" }, 200));
    const client = new OrchidClient({ fetch });
    await client.patchInstance("projects/p/locations/l/instances/i", { displayName: "cache" }, "displayName");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "cache" });
  });

  test("deleteOperation returns undefined for an empty response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteOperation("projects/p/operations/op");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/p/operations/op")).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.cancelOperation("projects/p/operations/op").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listLocations("projects/p")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("projects/p/operations/op")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getOperation("projects/p/operations/op", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and builds same-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta2/x")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://memcache.googleapis.com" });
    expect(ok.buildUrl("/v1beta2/x", { alt: "json" }).toString()).toBe(
      "https://memcache.googleapis.com/v1beta2/x?alt=json"
    );
  });

  test("sanitizes CRLF in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getOperation("projects/p/operations/op")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_instances handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ resources: [{ name: "projects/p/locations/l/instances/a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "memcache_list_instances");
    if (!tool) {
      throw new Error("memcache_list_instances tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      resources: [{ name: "projects/p/locations/l/instances/a" }],
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("apply_software_update handler validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/update", done: false }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("memcache_apply_software_update", { instance: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("memcache_apply_software_update", {
      instance: "projects/p/locations/l/instances/i",
      body: { applyAll: true },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta2/projects/p/locations/l/instances/i:applySoftwareUpdate"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ applyAll: true });
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("memcache_get_operation", { name: "projects/p/operations/op" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
