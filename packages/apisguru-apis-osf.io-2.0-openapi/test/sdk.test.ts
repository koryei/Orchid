import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.api+json", ...headers },
  });
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function specEndpoints(): string[] {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-osf.io-2.0-openapi.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const keys: string[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const op = item[method];
      if (op && typeof op === "object") {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const fromSpec = specEndpoints();
    const fromSdk = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(fromSdk).toEqual(fromSpec);
    expect(new Set(fromSdk).size).toBe(fromSdk.length);
  });

  test("every operation id is unique and non-empty", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(ids.every((id) => id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient", () => {
  test("exposes one typed method per operation", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({ data: {} })).fetch });
    expect(Object.keys(client.ops)).toHaveLength(SDK_ENDPOINTS.length);
    expect(typeof client.ops.nodes_list).toBe("function");
    expect(typeof client.ops.wiki_content).toBe("function");
  });

  test("nodes_list issues GET to the documented path", async () => {
    const payload = { data: [{ id: "ezcuj", type: "nodes" }], links: { next: null } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.ops.nodes_list();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.test.osf.io/v2/nodes/");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.api+json");
  });

  test("path placeholders are encoded and forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = createClient({ fetch });
    await client.ops.nodes_read({ path: { node_id: "ab c&d" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/nodes/ab%20c%26d/");
  });

  test("missing or hostile path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch });
    await expect(client.ops.files_detail()).rejects.toThrow("Missing path parameter: file_id");
    await expect(
      client.ops.nodes_files_read({ path: { node_id: "a", provider: ".." } })
    ).rejects.toThrow("Invalid path parameter: provider");
    await expect(
      client.ops.nodes_files_read({ path: { node_id: "a", provider: "osf/../x" } })
    ).rejects.toThrow("Invalid path parameter: provider");
    expect(calls).toHaveLength(0);
  });

  test("query parameters including repeated list values are serialized", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.ops.nodes_list({
      query: { "filter[title]": "repro", page: 2, embed: ["contributors", "comments"], empty: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter[title]")).toBe("repro");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.getAll("embed")).toEqual(["contributors", "comments"]);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("JSON body is sent for POST with the JSON-API content type", async () => {
    const body = { data: { type: "nodes", attributes: { title: "T", category: "project" } } };
    const { fetch, calls } = mockFetch(() => json({ data: { id: "new" } }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.ops.nodes_create({ body });
    expect(result).toEqual({ data: { id: "new" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.api+json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("PUT and PATCH and DELETE methods are preserved", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.ops.comments_put({ path: { comment_id: "c1" }, body: { data: {} } });
    await client.ops.users_partial_update({ path: { user_id: "me" }, body: { data: {} } });
    await client.ops.nodes_delete({ path: { node_id: "n1" } });
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls[2]?.body).toBeNull();
  });

  test("custom baseUrl is honoured and trailing slash normalised", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch, baseUrl: "https://osf.test/api/v2/" });
    await client.ops.licenses_read({ path: { license_id: "5fd" } });
    expect(calls[0]?.url).toBe("https://osf.test/api/v2/license/5fd/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ops.users_list()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ detail: "down" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ops.nodes_list().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ detail: "down" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ detail: "bad" }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.ops.nodes_list()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.ops.nodes_list()).rejects.toThrow("Malformed JSON response");
  });

  test("returns the raw text body for non-JSON error responses", async () => {
    const { fetch } = mockFetch(() => new Response("oops", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.ops.nodes_list().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("oops");
    }
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.ops.nodes_list({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out slow requests through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.ops.nodes_list()).rejects.toThrow("timed out");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/nodes/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.ops.nodes_list()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
  });

  test("tool names are unique lowercase identifiers", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  test("nodes_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ id: "a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "nodes_list");
    if (!tool) {
      throw new Error("nodes_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":[{\"id\":\"a\"}]}");
    expect(calls[0]?.url).toBe("https://api.test.osf.io/v2/nodes/");
  });

  test("handler validates input and forwards path and query", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("files_version_detail", { path: { file_id: 5 } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("files_version_detail", {
      path: { file_id: "f1", version_id: "2" },
      query: { page: 1 },
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/files/f1/versions/2/");
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("missing path params surface as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ data: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("collections_detail", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Missing path parameter: collection_id");
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ detail: "boom" }] }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("users_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
