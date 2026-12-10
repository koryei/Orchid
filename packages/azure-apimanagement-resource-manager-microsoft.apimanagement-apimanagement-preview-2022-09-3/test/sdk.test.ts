import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

const listPayload = {
  value: [
    {
      category: "Azure Storage",
      endpoints: [
        { domainName: "blob.core.windows.net", endpointDetails: [{ port: 443, region: "East US" }] },
      ],
    },
  ],
  nextLink: "https://management.azure.com/next-page?api-version=2022-09-01-preview&page=2",
};

const OUTBOUND_PATHNAME =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/outboundNetworkDependenciesEndpoints";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
        operationId: "OutboundNetworkDependenciesEndpoints_ListByService",
      },
    ]);
    expect(API_VERSION).toBe("2022-09-01-preview");
  });
});

describe("OrchidClient", () => {
  test("lists outbound network dependencies and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: listPayload.value }));
    const client = new OrchidClient({ fetch });
    const result = await client.outboundNetworkDependenciesEndpointsListByService(scope);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OUTBOUND_PATHNAME);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("honours apiVersion override, auth header and custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test/",
      headers: { authorization: "Bearer token" },
    });
    await client.outboundNetworkDependenciesEndpointsListByService(scope, { apiVersion: "2023-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2023-01-01");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token");
  });

  test("encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.outboundNetworkDependenciesEndpointsListByService({
      subscriptionId: "sub/1",
      resourceGroupName: "rg 1",
      serviceName: "apim#1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%201/");
    expect(url.pathname).toContain("/service/apim%231/outboundNetworkDependenciesEndpoints");
  });

  test("listAllOutboundNetworkDependencies follows nextLink", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(listPayload) : json({ value: [{ category: "Key Vault" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllOutboundNetworkDependencies(scope);
    expect(all).toHaveLength(2);
    expect(all[1]?.category).toBe("Key Vault");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.outboundNetworkDependenciesEndpointsListByService(scope)
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.outboundNetworkDependenciesEndpointsListByService(scope).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.outboundNetworkDependenciesEndpointsListByService(scope)).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.outboundNetworkDependenciesEndpointsListByService(scope)).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.outboundNetworkDependenciesEndpointsListByService(scope, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs, empty path parameters and CRLF headers", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch });
    expect(() =>
      client.outboundNetworkDependenciesEndpointsListByService({ ...scope, serviceName: "" })
    ).toThrow("must not be empty");
    const unsafe = new OrchidClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Trace": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(unsafe.outboundNetworkDependenciesEndpointsListByService(scope)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes a tool for every OpenAPI operation with strict Zod schemas", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(scope).success).toBe(true);
    }
  });

  test("tool handlers execute the matching SDK call", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : json({ value: [{ category: "Azure Active Directory" }] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const listTool = byName.get("outbound_network_dependencies_endpoints_list_by_service");
    const allTool = byName.get("outbound_network_dependencies_endpoints_list_all");
    if (!listTool || !allTool) {
      throw new Error("expected MCP tools missing");
    }
    const listed = await listTool.handler(scope);
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({ value: [] });
    const all = await allTool.handler(scope);
    expect(all.isError).toBeUndefined();
    expect(JSON.parse(all.content[0]?.text ?? "[]")).toHaveLength(1);
    expect(calls).toHaveLength(2);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("outbound_network_dependencies_endpoints_list_by_service", {
      subscriptionId: "sub-1",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("outbound_network_dependencies_endpoints_list_by_service", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
