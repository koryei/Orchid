import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ApiError, SDK_ENDPOINTS, SliceboxClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SPEC_URL = new URL("../../../specs/valid/apisguru-apis-slicebox.local-2.0-swagger.json", import.meta.url);

interface SpecDocument {
  paths: Record<string, Record<string, unknown>>;
}

function specEndpoints(): string[] {
  const doc = JSON.parse(readFileSync(SPEC_URL, "utf8")) as SpecDocument;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (operations[method] && typeof operations[method] === "object") {
        out.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return out;
}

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
  test("covers 100% of the OpenAPI operations", () => {
    const expected = specEndpoints();
    expect(expected.length).toBeGreaterThan(100);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(expected.sort());
  });

  test("every endpoint has a unique non-empty operationId", () => {
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SliceboxClient", () => {
  test("builds templated paths and query strings", () => {
    const client = new SliceboxClient({ baseUrl: "http://slicebox.local/api" });
    const url = client.buildUrl("/metadata/series/{id}", { id: 42 }, { count: 5, sources: "box:1" });
    expect(url.toString()).toBe("http://slicebox.local/api/metadata/series/42?count=5&sources=box%3A1");
  });

  test("encodes path parameters and rejects missing ones", () => {
    const client = new SliceboxClient();
    const url = client.buildUrl("/transactions/{token}/outgoing", { token: "a b/c" });
    expect(url.pathname).toBe("/api/transactions/a%20b%2Fc/outgoing");
    expect(() => client.buildUrl("/images/{id}")).toThrow("Missing path parameter: id");
  });

  test("rejects unsupported protocols and keeps path parameters inside the origin", () => {
    const ftp = new SliceboxClient({ baseUrl: "ftp://example.test/api" });
    expect(() => ftp.buildUrl("/users")).toThrow("Unsupported protocol");
    const client = new SliceboxClient({ baseUrl: "http://slicebox.local/api" });
    const url = client.buildUrl("/images/{id}", { id: "//evil.test/steal" });
    expect(url.origin).toBe("http://slicebox.local");
    expect(url.pathname).toBe("/api/images/%2F%2Fevil.test%2Fsteal");
  });

  test("GET request returns parsed JSON and sends Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, patientName: { value: "Jane" } }]));
    const client = createClient({ fetch });
    const result = await client.call("GET", "/metadata/patients", { query: { count: 1 } });
    expect(result).toEqual([{ id: 1, patientName: { value: "Jane" } }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("count")).toBe("1");
  });

  test("POST serialises a JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, path: "/tmp/dicom" }, 201));
    const client = new SliceboxClient({ fetch });
    const created = await client.call("POST", "/directorywatches", { body: { path: "/tmp/dicom" } });
    expect(created).toEqual({ id: 7, path: "/tmp/dicom" });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"path":"/tmp/dicom"}');
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SliceboxClient({ fetch });
    await expect(client.call("DELETE", "/users/{id}", { path: { id: 3 } })).resolves.toBeUndefined();
  });

  test("binary responses are returned as ArrayBuffer", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { "Content-Type": "application/dicom" },
        })
    );
    const client = new SliceboxClient({ fetch });
    const data = await client.call("GET", "/images/{id}", { path: { id: 9 } });
    expect(data instanceof ArrayBuffer).toBe(true);
    expect(new Uint8Array(data as ArrayBuffer)).toEqual(new Uint8Array([1, 2, 3]));
  });

  test("text responses are returned as strings", async () => {
    const { fetch } = mockFetch(() => new Response("a,b,c\n1,2,3", { headers: { "Content-Type": "text/csv" } }));
    const client = new SliceboxClient({ fetch });
    await expect(client.call("GET", "/anonymization/keys/export/csv")).resolves.toBe("a,b,c\n1,2,3");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new SliceboxClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", "/users")).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SliceboxClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/system/health").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new SliceboxClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/users/current")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new SliceboxClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/users")).rejects.toThrow("Malformed JSON response");
  });

  test("honours caller abort signals", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SliceboxClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GET", "/users", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new SliceboxClient({ fetch });
    await expect(client.call("GET", "/users", { headers: { Cookie: "a=b\r\nX-Evil: 1" } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path-parameterised tools require the declared path object", () => {
    const tool = MCP_TOOLS.find(
      (entry) =>
        entry.path === "/metadata/series/{seriesId}/seriestypes/{seriesTypeId}" && entry.method === "PUT"
    );
    if (!tool) {
      throw new Error("series type tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { seriesId: 1 } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { seriesId: 1, seriesTypeId: 2 } }).success).toBe(true);
  });

  test("get_system_health handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new SliceboxClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_system_health");
    if (!tool) {
      throw new Error("get_system_health tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.url).toBe("http://slicebox.local/api/system/health");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new SliceboxClient({ fetch }));
    const failure = await server.callTool("get_users_current", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("handlers validate input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new SliceboxClient({ fetch }));
    const invalid = await server.callTool("delete_users_id", { path: {} });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new SliceboxClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
