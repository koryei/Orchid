import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const TAG_RESOURCES_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-prod/tagResources";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("TagResource_ListByService");
  });
});

describe("OrchidClient", () => {
  test("listTagResources expands path parameters and sends api-version", async () => {
    const page = {
      value: [{ id: "/tagResources/1", name: "prod", properties: { tag: { name: "prod" } } }],
      count: 1,
    };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.listTagResources({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-apim",
      serviceName: "apim-prod",
    });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(TAG_RESOURCES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listTagResources forwards $filter, $top and $skip query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listTagResources({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-apim",
      serviceName: "apim-prod",
      filter: "name eq 'prod'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'prod'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listTagResources({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-apim",
        serviceName: "apim-prod",
      })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listTagResources({ subscriptionId: "sub-1", resourceGroupName: "rg-apim", serviceName: "apim" })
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
    await expect(
      client.listTagResources({ subscriptionId: "sub-1", resourceGroupName: "rg", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listTagResources({ subscriptionId: "sub-1", resourceGroupName: "rg", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listTagResources({
        subscriptionId: "sub-1",
        resourceGroupName: "../other",
        serviceName: "svc",
      })
    ).rejects.toThrow("Invalid path parameter");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(
      client.listTagResources({ subscriptionId: "sub-1", resourceGroupName: "rg", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listTagResources(
        { subscriptionId: "sub-1", resourceGroupName: "rg", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps protocol-relative paths same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/tagResources")).toThrow(
      "Unsupported protocol"
    );
    const resolved = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x");
    expect(resolved.origin).toBe("https://example.test");
    expect(resolved.host).toBe("example.test");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    }
  });

  test("tag_resource_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "prod" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_resource_list_by_service");
    if (!tool) {
      throw new Error("tag_resource_list_by_service tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-apim",
      serviceName: "apim-prod",
      top: 5,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "prod" }] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_resource_list_by_service", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serviceName: "svc",
      top: -1,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_resource_list_by_service", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
