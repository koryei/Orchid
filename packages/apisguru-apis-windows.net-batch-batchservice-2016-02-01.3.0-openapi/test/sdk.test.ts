import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  BatchClient,
  SDK_ENDPOINTS,
  createClient,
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

interface SpecDoc {
  paths: Record<string, Record<string, unknown>>;
}

const specPath = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-windows.net-batch-batchservice-2016-02-01.3.0-openapi.json"
);

function specEndpoints(): string[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of methods) {
      if (ops[m] && typeof ops[m] === "object") {
        out.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  return out.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const manifest = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(manifest).toEqual(specEndpoints());
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("endpoint() looks up an operation descriptor", () => {
    const client = new BatchClient();
    expect(client.endpoint("Pool_List")?.path).toBe("/pools");
    expect(client.endpoint("Nope_Missing")).toBeUndefined();
  });
});

describe("BatchClient", () => {
  test("poolList sends the api-version and authorization header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ id: "pool-1" }] }, 200, { "request-id": "req-1", ETag: "etag-1" })
    );
    const client = new BatchClient({ fetch, token: "secret-token" });
    const result = await client.poolList({ query: { $filter: "state eq 'active'" } });
    expect(result.status).toBe(200);
    expect(result.requestId).toBe("req-1");
    expect(result.etag).toBe("etag-1");
    expect(result.data).toEqual({ value: [{ id: "pool-1" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://batch.core.windows.net");
    expect(url.pathname).toBe("/pools");
    expect(url.searchParams.get("api-version")).toBe("2016-02-01.3.0");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "job a/b" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/batch/" });
    await client.jobGet("job a/b");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/batch/jobs/job%20a%2Fb");
  });

  test("post actions serialise the JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json(undefined, 201));
    const client = new BatchClient({ fetch });
    await client.poolAdd({ body: { id: "pool-1", vmSize: "small" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json; odata=minimalmetadata");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "pool-1", vmSize: "small" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.jobList()).resolves.toMatchObject({ status: 200, data: { value: [] } });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServerBusy" }, 503));
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.poolGet("pool-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServerBusy" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new BatchClient({ fetch, maxRetries: 3 });
    await expect(client.jobList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("HEAD requests decode to undefined data", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new BatchClient({ fetch });
    const result = await client.poolExists("pool-1");
    expect(result.status).toBe(200);
    expect(result.data).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BatchClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.jobList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP protocols", () => {
    expect(() => new BatchClient({ baseUrl: "ftp://example.test" }).buildUrl("/pools")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new BatchClient({ headers: { "X-Bad": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(client.jobList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("missing path parameter is rejected", () => {
    const client = new BatchClient();
    expect(() => client.buildUrl("/jobs/{jobId}")).toThrow("Missing path parameter: jobId");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(specEndpoints());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pool_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "pool-1" }] }));
    const tools = createMcpTools(new BatchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pool_list");
    if (!tool) {
      throw new Error("pool_list tool missing");
    }
    const result = await tool.handler({ query: { $select: "id" } });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { data: unknown };
    expect(payload.data).toEqual({ value: [{ id: "pool-1" }] });
  });

  test("path parameters are required by the schema", async () => {
    const server = createMcpServer(new BatchClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("job_get", {});
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("job_get", { jobId: "job-1" });
    expect(valid.isError).toBeUndefined();
  });

  test("HTTP failures surface as tool errors with the status code", async () => {
    const server = createMcpServer(new BatchClient({ fetch: mockFetch(() => json({ code: "Bad" }, 400)).fetch }));
    const failure = await server.callTool("pool_get", { poolId: "pool-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new BatchClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
