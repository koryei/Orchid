import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SDK_OPERATIONS,
  createClient,
  fillPath,
  findOperation,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const LAKES_LIST = "dataplex.projects.locations.lakes.list";
const LAKE_CREATE = "dataplex.projects.locations.lakes.create";
const OP_GET = "dataplex.projects.locations.operations.get";
const PARENT = { parent: "projects/demo-project/locations/us-central1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const spec = JSON.parse(
      readFileSync(
        join(import.meta.dir, "../../../specs/valid/apisguru-apis-googleapis.com-dataplex-v1-openapi.json"),
        "utf8"
      )
    ) as { paths: Record<string, Record<string, unknown>> };
    const expected: string[] = [];
    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
        if (operations[method]) {
          expected.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("operation metadata records path and query parameters", () => {
    const list = findOperation(LAKES_LIST);
    expect(list?.pathParams).toEqual(["parent"]);
    expect(list?.queryParams).toEqual(["filter:s", "orderBy:s", "pageSize:i", "pageToken:s"]);
    expect(list?.hasBody).toBe(false);
    expect(findOperation(LAKE_CREATE)?.hasBody).toBe(true);
    expect(findOperation("nope.unknown")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("lists lakes with path substitution and query encoding", async () => {
    const payload = { lakes: [{ name: "projects/p/locations/us/lakes/demo" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.call(LAKES_LIST, {
      path: PARENT,
      query: { pageSize: 5, filter: "displayName=demo", pageToken: undefined },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://dataplex.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo-project/locations/us-central1/lakes");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("displayName=demo");
    expect(url.searchParams.has("pageToken")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("sends JSON bodies and bearer tokens for create operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc" }));
    const client = createClient({ fetch, accessToken: "token-123", apiKey: "api-key" });
    await client.call(LAKE_CREATE, {
      path: PARENT,
      query: { lakeId: "demo" },
      body: { displayName: "Demo lake" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ displayName: "Demo lake" }));
    expect(url.searchParams.get("lakeId")).toBe("demo");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call(OP_GET, { path: { name: "operations/1" } })).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call(OP_GET, { path: { name: "operations/1" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and reports the status", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call(OP_GET, { path: { name: "operations/1" } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call(OP_GET, { path: { name: "operations/1" } })).rejects.toThrow("Malformed JSON response");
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
      client.call(OP_GET, { path: { name: "operations/1" }, options: { signal: controller.signal } })
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal, CRLF headers and unsupported protocols", async () => {
    expect(() => fillPath("/v1/{name}", { name: "../../admin" })).toThrow("traversal blocked");
    expect(() => fillPath("/v1/{name}", { name: "a\r\nb" })).toThrow("Invalid CRLF sequence");
    expect(() => fillPath("/v1/{name}", {})).toThrow("Missing path parameter");
    expect(fillPath("/v1/{name}", { name: "projects/p/locations/us" })).toBe("/v1/projects/p/locations/us");
    const headerClient = new OrchidClient({ baseUrl: "https://example.test", headers: { "X-Bad": "a\r\nb" } });
    await expect(headerClient.call(OP_GET, { path: { name: "operations/1" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/v1/lakes")).toThrow("Unsupported protocol");
  });

  test("rejects unknown operations", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("not.an.operation", { path: {} })).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.slice().sort()).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  test("strict schemas reject unknown query parameters and accept typed ones", () => {
    const list = findOperation(LAKES_LIST);
    if (!list) {
      throw new Error("lakes list operation missing");
    }
    const schema = buildInputSchema(list);
    expect(schema.safeParse({ path: PARENT, query: { pageSize: 10 } }).success).toBe(true);
    expect(schema.safeParse({ path: PARENT, query: { nope: "x" } }).success).toBe(false);
    expect(schema.safeParse({ path: PARENT, query: { pageSize: "ten" } }).success).toBe(false);
    expect(schema.safeParse({ path: PARENT, body: {} }).success).toBe(false);
  });

  test("tool handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ lakes: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === LAKES_LIST);
    if (!tool) {
      throw new Error("lakes list tool missing");
    }
    const result = await tool.handler({ path: PARENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ lakes: [] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo-project/locations/us-central1/lakes");
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool(LAKES_LIST, { path: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(LAKES_LIST, { path: PARENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(SDK_OPERATIONS.length).toBe(SDK_ENDPOINTS.length);
  });
});
