import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BatchApiError,
  BatchClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { OPERATIONS } from "../src/operations";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(String(input));
    calls.push({
      url,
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

const BASE = "https://account.region.batch.azure.com";
const SPEC = join(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-windows.net-batch-batchservice-2017-06-01.5.1-swagger.json"
);

describe("endpoint manifest", () => {
  test("covers every (METHOD, path) pair of the OpenAPI document", () => {
    const spec = JSON.parse(readFileSync(SPEC, "utf8")) as { paths: Record<string, Record<string, unknown>> };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected = new Set<string>();
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const method of methods) {
        if (ops[method] !== undefined) {
          expected.add(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    const actual = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(actual.size).toBe(SDK_ENDPOINTS.length);
    expect([...actual].sort()).toEqual([...expected].sort());
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("MCP tools mirror the SDK endpoint manifest one-to-one", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcp = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcp.size).toBe(SDK_ENDPOINTS.length);
    expect([...mcp].sort()).toEqual([...sdk].sort());
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("BatchClient", () => {
  test("GET /pools sends api-version, OData query params and Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "pool1" }] }));
    const client = new BatchClient({ baseUrl: BASE, fetch });
    const result = await client.ops.Pool_List({ query: { $select: "id,state", maxresults: 5 } });
    expect(result).toEqual({ value: [{ id: "pool1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe(BASE);
    expect(calls[0]?.url.pathname).toBe("/pools");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-06-01.5.1");
    expect(calls[0]?.url.searchParams.get("$select")).toBe("id,state");
    expect(calls[0]?.url.searchParams.get("maxresults")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST /jobs/{jobId}/tasks interpolates path params and serializes the body", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const client = createClient({ baseUrl: BASE, fetch });
    await client.ops.Task_Add({
      pathParams: { jobId: "job 1" },
      body: { id: "task1", commandLine: "cmd /c hostname" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/jobs/job%201/tasks");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json; odata=minimalmetadata");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "task1", commandLine: "cmd /c hostname" });
  });

  test("HEAD /pools/{poolId} issues a HEAD request and honours operation headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new BatchClient({ baseUrl: BASE, fetch });
    const result = await client.ops.Pool_Exists({
      pathParams: { poolId: "pool1" },
      headers: { "If-Match": "0x8D" },
    });
    expect(result).toBeNull();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe("/pools/pool1");
    expect(calls[0]?.headers.get("If-Match")).toBe("0x8D");
  });

  test("DELETE /certificates(...) keeps OData path syntax intact", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new BatchClient({ baseUrl: BASE, fetch });
    await client.ops.Certificate_Delete({
      pathParams: { thumbprintAlgorithm: "sha1", thumbprint: "0123456789abcdef" },
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(
      "/certificates(thumbprintAlgorithm=sha1,thumbprint=0123456789abcdef)"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "Throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new BatchClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    await expect(client.ops.Job_List()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces BatchApiError with status and body for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "PoolNotFound" }, 404));
    const client = new BatchClient({ baseUrl: BASE, fetch, maxRetries: 2 });
    const error = await client.ops
      .Pool_Get({ pathParams: { poolId: "nope" } })
      .catch((err: unknown) => err);
    expect(error instanceof BatchApiError).toBe(true);
    if (error instanceof BatchApiError) {
      expect(error.status).toBe(404);
      expect(error.operationId).toBe("Pool_Get");
      expect(error.body).toEqual({ code: "PoolNotFound" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 until the retry budget is exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Busy" }, 503));
    const client = new BatchClient({ baseUrl: BASE, fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.ops.Job_List()).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(2);
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new BatchClient({ baseUrl: BASE });
    expect(() => client.buildUrl("Pool_Get", {})).toThrow("Missing required path parameter: poolId");
    expect(() => new BatchClient({ baseUrl: "ftp://example.test" }).buildUrl("Pool_List")).toThrow(
      "Unsupported protocol"
    );
  });

  test("blocks path traversal and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ baseUrl: BASE, fetch });
    expect(() => client.buildUrl("Job_Get", { pathParams: { jobId: "../pools" } })).toThrow(
      "Unsafe path parameter"
    );
    await expect(client.ops.Job_List({ headers: { "X-Test": "a\r\nInjected: 1" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BatchClient({ baseUrl: BASE, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.ops.Job_List({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("every tool has a strict Zod schema rejecting unknown keys", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pool_list handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "pool1" }] }));
    const tools = createMcpTools(new BatchClient({ baseUrl: BASE, fetch }));
    const tool = tools.find((entry) => entry.name === "pool_list");
    if (tool === undefined) {
      throw new Error("pool_list tool missing");
    }
    const result = await tool.handler({ query: { $select: "id" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"id":"pool1"}]}');
  });

  test("task_add validates required path params and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "InvalidInput" }, 400));
    const server = createMcpServer(new BatchClient({ baseUrl: BASE, fetch }));
    const invalid = await server.callTool("task_add", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Required");
    const failure = await server.callTool("task_add", { jobId: "job1", body: { id: "t1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all operations", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new BatchClient({ baseUrl: BASE, fetch }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
    expect(MCP_SERVER.name).toContain("batchservice");
  });
});
