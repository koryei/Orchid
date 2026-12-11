import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, fillPath } from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools, pathParamNames } from "../src/mcp";

interface Recorded {
  method: string;
  url: URL;
  headers: Headers;
  body: string;
}

const OPERATION_COUNT = 70;
const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failNext = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      calls.push({ method: request.method, url, headers: request.headers, body });
      if (failNext > 0) {
        failNext -= 1;
        return new Response(JSON.stringify({ code: "ServerBusy" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (url.pathname === "/jobs/missing") {
        return new Response(JSON.stringify({ code: "JobNotFound", message: "job missing" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function newClient(): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_COUNT);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATION_COUNT);
    expect(keys.has("GET /jobs/{jobId}/tasks")).toBe(true);
    expect(keys.has("HEAD /jobs/{jobId}/tasks/{taskId}/files/{fileName}")).toBe(true);
    expect(keys.has("GET /poolusagemetrics")).toBe(true);
    expect(keys.has("POST /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("calls an operation by id against the live mock server", async () => {
    calls.length = 0;
    const client = newClient();
    const result = (await client.call("Job_Get", { params: { jobId: "j-1" } })) as Record<string, unknown>;
    expect(result.ok).toBe(true);
    expect(result.path).toBe("/jobs/j-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-12-01.2.2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends JSON bodies and query parameters for mutations", async () => {
    calls.length = 0;
    const client = newClient();
    await client.call("Job_Add", { query: { timeout: 30 }, body: { id: "j-2", priority: 1 } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/jobs");
    expect(calls[0]?.url.searchParams.get("timeout")).toBe("30");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json; odata=minimalmetadata");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "j-2", priority: 1 });
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    calls.length = 0;
    failNext = 1;
    const client = newClient();
    const result = (await client.call("Pool_List")) as Record<string, unknown>;
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a non-retryable HTTP error as ApiError", async () => {
    calls.length = 0;
    const client = newClient();
    const error = await client.call("Job_Get", { params: { jobId: "missing" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "JobNotFound", message: "job missing" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects path traversal and CRLF injection in path parameters", () => {
    expect(() => fillPath("/jobs/{jobId}", { jobId: ".." })).toThrow("Path traversal blocked");
    expect(() => fillPath("/jobs/{jobId}", { jobId: "a\r\nX-Evil: 1" })).toThrow("Invalid CRLF sequence");
    expect(() => fillPath("/jobs/{jobId}", {})).toThrow("Missing path parameter");
    expect(fillPath("/jobs/{jobId}", { jobId: "a b" })).toBe("/jobs/a%20b");
  });

  test("refuses cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/jobs")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATION_COUNT);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const jobGet = MCP_TOOLS.find((tool) => tool.operationId === "Job_Get");
    expect(jobGet?.inputSchema.safeParse({ jobId: "j-1" }).success).toBe(true);
    expect(jobGet?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("derives Zod schemas from path template placeholders", () => {
    const endpoint = SDK_ENDPOINTS.find((e) => e.operationId === "ComputeNode_UpdateUser");
    expect(endpoint).toBeDefined();
    if (!endpoint) {
      return;
    }
    expect(pathParamNames(endpoint.path)).toEqual(["poolId", "nodeId", "userName"]);
    const schema = buildInputSchema(endpoint);
    expect(schema.safeParse({ poolId: "p", nodeId: "n", userName: "u" }).success).toBe(true);
    expect(schema.safeParse({ poolId: "p", nodeId: "n" }).success).toBe(false);
  });

  test("tool handlers execute the SDK call and report errors", async () => {
    const mcp = createMcpServer(newClient());
    const ok = await mcp.callTool("job_get", { jobId: "j-9" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").path).toBe("/jobs/j-9");

    const invalid = await mcp.callTool("job_get", {});
    expect(invalid.isError).toBe(true);

    const failure = await mcp.callTool("job_get", { jobId: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mcp = createMcpServer(newClient());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(OPERATION_COUNT);
    expect(createMcpTools(newClient())).toHaveLength(OPERATION_COUNT);
  });
});
