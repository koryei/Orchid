import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  AlerterSystemClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  resolvePath,
  type FetchLike,
} from "../src/client";
import { OPERATIONS } from "../src/operations";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const PKG_ROOT = path.resolve(import.meta.dir, "..");
const WORK_ROOT = path.resolve(PKG_ROOT, "..", "..");
const SPEC_PATH = path.join(WORK_ROOT, "specs", "valid", "apisguru-apis-alertersystem.com-1.7.0-openapi.json");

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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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
  test("covers 100% of the (METHOD, path) pairs of the OpenAPI document", () => {
    const spec = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
      paths: Record<string, Record<string, unknown>>;
    };
    const expected: string[] = [];
    for (const [route, item] of Object.entries(spec.paths)) {
      for (const method of ["get", "post", "put", "patch", "delete"]) {
        if (typeof item[method] === "object" && item[method] !== null) {
          expected.push(`${method.toUpperCase()} ${route}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual).toEqual(expected);
    expect(expected.length).toBe(500);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("AlerterSystemClient", () => {
  test("collection GET forwards declared query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "1" }]));
    const client = createClient({ fetch, baseUrl: "https://api.example.test" });
    const result = await client.call("api_partition_get_collection", {
      query: { page: 2, "dataSegmentCode[]": ["a", "b"] },
    });
    expect(result).toEqual([{ id: "1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/partition");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.getAll("dataSegmentCode[]")).toEqual(["a", "b"]);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("item GET substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc" }));
    const client = new AlerterSystemClient({ fetch });
    await client.call("api_team-member_id_get", { path: { id: "abc" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/team-member/abc");
    expect(resolvePath("/api/ping/{id}", { id: "a b/c" })).toBe("/api/ping/a%20b%2Fc");
  });

  test("POST sends the JSON body with the declared content type and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new" }, 201));
    const client = new AlerterSystemClient({ fetch, token: "secret-token" });
    const created = await client.call("api_transport-slack_post", { body: { label: "ops" } });
    expect(created).toEqual({ id: "new" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"label":"ops"}');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("PATCH uses merge-patch content type and DELETE tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "1" }) : new Response(null, { status: 204 })
    );
    const client = new AlerterSystemClient({ fetch });
    await client.call("api_partition_id_patch", { path: { id: "1" }, body: { label: "x" } });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/merge-patch+json");
    const deleted = await client.call("api_partition_id_delete", { path: { id: "1" } });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("rejects unknown query parameters before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new AlerterSystemClient({ fetch });
    await expect(client.call("api_partition_get_collection", { query: { nope: "1" } })).rejects.toThrow(
      'Unknown query parameter "nope"'
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "1" })
    );
    const client = new AlerterSystemClient({ fetch, baseDelayMs: 1 });
    await expect(client.call("api_monitor_id_get", { path: { id: "1" } })).resolves.toEqual({ id: "1" });
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const broken = new AlerterSystemClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await broken.call("api_monitor_id_get", { path: { id: "1" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON on success", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new AlerterSystemClient({ fetch, maxRetries: 3 });
    await expect(client.call("api_ping_get_collection")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const lenient = new AlerterSystemClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(lenient.call("api_ping_get_collection")).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, CRLF injection and cross-origin base URLs", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new AlerterSystemClient({ fetch });
    await expect(client.call("api_partition_id_get", { path: { id: "../admin" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/api/partition", {})).not.toThrow();
    expect(() => new AlerterSystemClient({ baseUrl: "ftp://example.test" }).buildUrl("/api")).toThrow(
      "Unsupported protocol"
    );
    const headerClient = new AlerterSystemClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(headerClient.call("api_ping_get_collection")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AlerterSystemClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("api_ping_get_collection", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation with an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handler executes the SDK call behind the mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "7", label: "prod" }));
    const tools = createMcpTools(new AlerterSystemClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "api_partition_id_get");
    if (!tool) {
      throw new Error("api_partition_id_get tool missing");
    }
    const result = await tool.handler({ path: { id: "7" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"7","label":"prod"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/partition/7");
  });

  test("tool handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AlerterSystemClient({ fetch }));
    const invalid = await server.callTool("api_partition_id_get", { path: { id: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_partition_id_get", { path: { id: "1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new AlerterSystemClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
