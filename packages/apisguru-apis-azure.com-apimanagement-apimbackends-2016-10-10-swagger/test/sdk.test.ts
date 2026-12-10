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

const SERVICE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const BACKEND_BODY = {
  url: "https://backend.example.test",
  protocol: "http" as const,
  title: "sample backend",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/backends`,
      `DELETE ${SERVICE_TEMPLATE}/backends/{backendid}`,
      `GET ${SERVICE_TEMPLATE}/backends/{backendid}`,
      `PATCH ${SERVICE_TEMPLATE}/backends/{backendid}`,
      `PUT ${SERVICE_TEMPLATE}/backends/{backendid}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backendsList forwards OData paging and sends api-version", async () => {
    const payload = { count: 1, nextLink: "", value: [{ id: "/backends/b1", ...BACKEND_BODY }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.backendsList({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "id eq 'b1'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/backends`);
    expect(url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(url.searchParams.get("$filter")).toBe("id eq 'b1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backendGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/backends/b1", ...BACKEND_BODY }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.backendGet({ ...SERVICE, backendid: "b 1/2" });
    expect(result.protocol).toBe("http");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/backends/b%201%2F2`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("backendDelete resolves for 204 responses and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.backendDelete({ ...SERVICE, backendid: "b1", ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("backendUpdate sends a PATCH with the JSON body and If-Match header", async () => {
    const body = { title: "renamed" };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.backendUpdate({ ...SERVICE, backendid: "b1", ifMatch: "etag-1", body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("backendCreateOrUpdate sends a PUT and decodes the entity", async () => {
    const payload = { id: "/backends/b1", ...BACKEND_BODY };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.backendCreateOrUpdate({
      ...SERVICE,
      backendid: "b1",
      body: BACKEND_BODY,
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(BACKEND_BODY));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backendsList(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .backendGet({ ...SERVICE, backendid: "b1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backendsList(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backendsList(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backends")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/backends", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF injected header values", async () => {
    const crlfClient = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(crlfClient.backendsList(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backendsList(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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

  test("backends_list_by_service handler executes the SDK call", async () => {
    const payload = { value: [{ id: "/backends/b1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backends_list_by_service");
    if (!tool) {
      throw new Error("backends_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE, top: 1 });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("backends_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backends_get", { backendid: "b1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backends_get", { ...SERVICE, backendid: "b1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("backends_delete and backends_update handlers return acknowledgements", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("backends_delete", {
      ...SERVICE,
      backendid: "b1",
      ifMatch: "*",
    });
    expect(deleted.isError, deleted.content[0]?.text).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("backends_update", {
      ...SERVICE,
      backendid: "b1",
      ifMatch: "*",
      body: { title: "renamed" },
    });
    expect(updated.isError, updated.content[0]?.text).toBeUndefined();
    expect(updated.content[0]?.text).toBe("updated");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("backends_create_or_update handler returns the created entity", async () => {
    const payload = { id: "/backends/b1", ...BACKEND_BODY };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backends_create_or_update", {
      ...SERVICE,
      backendid: "b1",
      body: BACKEND_BODY,
    });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
