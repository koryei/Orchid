import { describe, expect, test } from "bun:test";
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

describe("SDK endpoint manifest", () => {
  test("covers all 30 Cloud Deploy operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("POST /v1/{parent}/rollouts");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("clouddeploy."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTargets encodes the parent and pagination query parameters", async () => {
    const payload = { targets: [{ name: "projects/p/locations/l/targets/t" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listTargets("projects/p/locations/l", { pageSize: 10, filter: "name:x" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://clouddeploy.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/targets");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("name:x");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createTarget sends the JSON body and the targetId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const operation = await client.createTarget(
      "projects/p/locations/l",
      { description: "prod target" },
      { targetId: "prod" }
    );
    expect(operation.name).toBe("operations/op-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/targets");
    expect(url.searchParams.get("targetId")).toBe("prod");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "prod target" });
  });

  test("getTarget substitutes the path parameter and decodes the resource", async () => {
    const target = { name: "projects/p/locations/l/targets/t", targetId: "t", requireApproval: true };
    const { fetch, calls } = mockFetch(() => json(target));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getTarget("projects/p/locations/l/targets/t");
    expect(result).toEqual(target);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/targets/t");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/p")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTarget("projects/p/locations/l/targets/t").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy("projects/p/locations/l/targets/t")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listReleases("projects/p")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts an in-flight request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listJobRuns("projects/p", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unresolved path templates", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: "x" })).toThrow("Unsupported protocol");
    const https = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => https.buildUrl("/v1/{name}")).toThrow("Unresolved path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strictly-validated tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("list_targets handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ targets: [{ targetId: "prod" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_targets");
    if (!tool) {
      throw new Error("list_targets tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"targets\":[{\"targetId\":\"prod\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("create_target handler forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-2" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_target", {
      parent: "projects/p/locations/l",
      targetId: "prod",
      body: { description: "prod target" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "prod target" });
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_target", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_target", { name: "projects/p/locations/l/targets/t" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
