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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const TENANCY_UNIT = "services/svc.example.com/projects/12345/tenancyUnits/unit-a";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "POST /v1/{name}:applyProjectConfig",
      "POST /v1/{name}:attachProject",
      "POST /v1/{name}:cancel",
      "POST /v1/{name}:deleteProject",
      "POST /v1/{name}:removeProject",
      "POST /v1/{name}:undeleteProject",
      "GET /v1/{parent}/tenancyUnits",
      "POST /v1/{parent}/tenancyUnits",
      "POST /v1/{parent}:addProject",
      "GET /v1/{parent}:search",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("serviceconsumermanagement."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTenancyUnits expands the parent path and forwards paging query params", async () => {
    const payload = { tenancyUnits: [{ name: TENANCY_UNIT, consumer: "projects/12345" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listTenancyUnits({
      parent: "services/svc.example.com/projects/12345",
      pageSize: 50,
      pageToken: "tok",
      filter: "tenant_resources.tag=xyz",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/services/svc.example.com/projects/12345/tenancyUnits");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("filter")).toBe("tenant_resources.tag=xyz");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createTenancyUnit posts a JSON body to the collection path", async () => {
    const unit = { name: TENANCY_UNIT, service: "svc.example.com" };
    const { fetch, calls } = mockFetch(() => json(unit));
    const client = createClient({ fetch });
    const created = await client.createTenancyUnit({
      parent: "services/svc.example.com/projects/12345",
      body: { tenancyUnitId: "unit-a" },
    });
    expect(created).toEqual(unit);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/services/svc.example.com/projects/12345/tenancyUnits");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tenancyUnitId: "unit-a" });
  });

  test("custom verb paths keep the colon suffix and send the operation body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = new OrchidClient({ fetch });
    const op = await client.addProject({
      parent: TENANCY_UNIT,
      body: { tag: "tag-a", projectConfig: { services: ["compute.googleapis.com"] } },
    });
    expect(op.name).toBe("operations/op-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${TENANCY_UNIT}:addProject`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      tag: "tag-a",
      projectConfig: { services: ["compute.googleapis.com"] },
    });
  });

  test("search sends the query expression and access token header", async () => {
    const { fetch, calls } = mockFetch(() => json({ tenancyUnits: [] }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    await client.search({ parent: "services/svc.example.com", query: "tenant_resources.tag=xyz", pageSize: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/services/svc.example.com:search");
    expect(url.searchParams.get("query")).toBe("tenant_resources.tag=xyz");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("api key is injected as the key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new OrchidClient({ fetch, apiKey: "api-key-1" });
    await client.listOperations({ name: "operations", filter: "done=true" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/operations");
    expect(url.searchParams.get("key")).toBe("api-key-1");
    expect(url.searchParams.get("filter")).toBe("done=true");
  });

  test("deleteTenancyUnit uses the DELETE verb and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-2" }));
    const client = new OrchidClient({ fetch });
    await client.deleteTenancyUnit({ name: TENANCY_UNIT, prettyPrint: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${TENANCY_UNIT}`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "operations/op-3" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelOperation({ name: "operations/op-3" })).resolves.toEqual({ name: "operations/op-3" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "backend down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.removeProject({ name: TENANCY_UNIT, body: { tag: "t" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "backend down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.undeleteProject({ name: TENANCY_UNIT })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON from a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.attachProject({ name: TENANCY_UNIT })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts in-flight requests through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.deleteProject({ name: TENANCY_UNIT }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks cross-origin and traversal path parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/" });
    expect(() => client.buildUrl("/v1/{name}", { name: "../../etc/passwd" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow("Unsupported protocol");
    expect(client.buildUrl("/v1/{name}", { name: TENANCY_UNIT }).toString()).toBe(`https://example.test/v1/${TENANCY_UNIT}`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenancy_units_list handler executes the SDK call", async () => {
    const payload = { tenancyUnits: [{ name: TENANCY_UNIT }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenancy_units_list");
    if (!tool) {
      throw new Error("tenancy_units_list tool missing");
    }
    const result = await tool.handler({ parent: "services/svc.example.com/projects/1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("services_search validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("services_search", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_search", { parent: "services/svc.example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
