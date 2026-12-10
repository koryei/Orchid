import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, pathParameterNames, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaFor } from "../src/mcp";
import { ENDPOINTS } from "../src/endpoints";
import { MCP_SERVER } from "../src/index";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetcher: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetcher: FetchLike = async (input, init) => {
    const url = new URL(input);
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetcher, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("endpoint manifest", () => {
  test("is exposed through SDK_ENDPOINTS with unique (METHOD, path) keys", () => {
    expect(SDK_ENDPOINTS).toBe(ENDPOINTS);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("first operation of the document is the allergies collection", () => {
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/api/allergies");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("allergies_list");
    expect(SDK_ENDPOINTS[0]?.query).toContain("patient");
  });

  test("path parameter names are extracted from templates", () => {
    expect(pathParameterNames("/api/patients/{id}/onpatient_access")).toEqual(["id"]);
    expect(pathParameterNames("/api/allergies")).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("call() resolves the operation and performs the OpenAPI request", async () => {
    const { fetcher, calls } = mockFetch(() => json({ data: [{ id: 1 }] }));
    const client = new OrchidClient({ fetcher, accessToken: "token-123" });
    const result = await client.call("allergies_list", { query: { page_size: 5 } });
    expect(result).toEqual({ data: [{ id: 1 }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://app.drchrono.com");
    expect(url.pathname).toBe("/api/allergies");
    expect(url.searchParams.get("page_size")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path placeholders are substituted and URL-encoded", async () => {
    const { fetcher, calls } = mockFetch(() => json({ id: "42" }));
    const client = createClient({ fetcher });
    await client.call("patients_read", { pathParams: { id: "42/../admin" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/patients/42%2F..%2Fadmin");
  });

  test("missing path parameter is rejected before any request", () => {
    const client = new OrchidClient({ fetcher: mockFetch(() => json({})).fetcher });
    expect(() => client.buildUrl("/api/patients/{id}", {})).toThrow('Missing path parameter "id"');
  });

  test("POST sends a JSON body and content type", async () => {
    const { fetcher, calls } = mockFetch(() => json({ id: 7 }, 201));
    const client = new OrchidClient({ fetcher });
    const created = await client.call("patients_create", { body: { first_name: "Ada" } });
    expect(created).toEqual({ id: 7 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"first_name":"Ada"}');
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetcher, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetcher, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("patients_list")).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetcher, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetcher, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("patients_list").catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetcher, calls } = mockFetch(() => json({ detail: "bad token" }, 401));
    const client = new OrchidClient({ fetcher, maxRetries: 3 });
    await expect(client.call("offices_list")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns non-JSON payloads as raw text", async () => {
    const { fetcher } = mockFetch(() => new Response("<ccda/>", { status: 200 }));
    const client = new OrchidClient({ fetcher });
    await expect(client.call("patients_ccda", { pathParams: { id: 1 } })).resolves.toBe("<ccda/>");
  });

  test("unknown operation ids are rejected", async () => {
    const client = new OrchidClient({ fetcher: mockFetch(() => json({})).fetcher });
    await expect(client.call("does_not_exist")).rejects.toThrow("Unknown operation: does_not_exist");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/offices")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences injected through headers", async () => {
    const client = new OrchidClient({
      fetcher: mockFetch(() => json({})).fetcher,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.call("offices_list")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetcher: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetcher, maxRetries: 0 });
    await expect(client.call("offices_list", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required by the tool schema", () => {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.path === "/api/patients/{id}");
    if (endpoint === undefined) {
      throw new Error("patients detail endpoint missing");
    }
    const schema = schemaFor(endpoint);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ pathParams: { id: 1 } }).success).toBe(true);
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetcher } = mockFetch(() => json({ id: 1, first_name: "Ada" }));
    const tools = createMcpTools(new OrchidClient({ fetcher }));
    const tool = tools.find((entry) => entry.operationId === "patients_read");
    if (tool === undefined) {
      throw new Error("patients_read tool missing");
    }
    const result = await tool.handler({ pathParams: { id: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":1,"first_name":"Ada"}');
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetcher } = mockFetch(() => json({ detail: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetcher }));
    const invalid = await server.callTool("patients_read", { pathParams: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("patients_read", { pathParams: { id: 1 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("default server instance lists every tool and rejects unknown names", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
