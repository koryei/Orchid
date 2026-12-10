import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  findEndpoint,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const CONNECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}";
const SHARED_KEY_RESET_PATH = `${CONNECTION_PATH}/sharedkey/reset`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(findEndpoint("VirtualNetworkGatewayConnections_List").method).toBe("GET");
    expect(() => findEndpoint("Nope_Missing")).toThrow("Unknown operationId");
  });

  test("fillPath substitutes and encodes every placeholder", () => {
    expect(
      fillPath(CONNECTION_PATH, {
        subscriptionId: "sub id",
        resourceGroupName: "rg1",
        virtualNetworkGatewayConnectionName: "conn/1",
      })
    ).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/connections/conn%2F1"
    );
    expect(() => fillPath(CONNECTION_PATH, { subscriptionId: "sub" })).toThrow(
      "Missing path parameter: resourceGroupName"
    );
  });
});

describe("OrchidClient", () => {
  test("lists gateway connections with path substitution, api-version and bearer auth", async () => {
    const payload = { value: [{ name: "conn1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.call("VirtualNetworkGatewayConnections_List", {
      path: { subscriptionId: "sub", resourceGroupName: "rg1" },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/connections"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("creates a gateway connection with a JSON body and explicit api-version", async () => {
    const created = { name: "connS2S" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/", apiVersion: "2020-01-01" });
    const result = await client.invoke(
      { method: "PUT", path: CONNECTION_PATH, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
      {
        path: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "connS2S" },
        query: { apiVersion: undefined, "api-version": "2018-04-01" },
        body: { location: "centralus", properties: { connectionType: "IPsec" } },
      }
    );
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "centralus",
      properties: { connectionType: "IPsec" },
    });
  });

  test("deletes a gateway connection tolerating an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("VirtualNetworkGatewayConnections_Delete", {
      path: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "conn1" },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("resets the shared key with a POST body", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyLength: 128 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("VirtualNetworkGatewayConnections_ResetSharedKey", {
      path: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "conn1" },
      body: { keyLength: 128 },
    });
    expect(result).toEqual({ keyLength: 128 });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/sharedkey/reset")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyLength: 128 });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("LocalNetworkGateways_List", { path: { subscriptionId: "sub", resourceGroupName: "rg1" } })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("VirtualNetworkGateways_List", { path: { subscriptionId: "sub", resourceGroupName: "rg1" } })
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
      client.call("VirtualNetworkGateways_Get", {
        path: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" },
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("VirtualNetworkGateways_SupportedVpnDevices", {
        path: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" },
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call(
        "VirtualNetworkGateways_List",
        { path: { subscriptionId: "sub", resourceGroupName: "rg1" } },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const unsafe = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(
      unsafe.call("VirtualNetworkGateways_List", { path: { subscriptionId: "sub", resourceGroupName: "rg1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(
      MCP_TOOLS.find((tool) => tool.path === SHARED_KEY_RESET_PATH)?.operationId
    ).toBe("VirtualNetworkGatewayConnections_ResetSharedKey");
  });

  test("resets a shared key through the tool handler", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyLength: 128 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualNetworkGatewayConnections_ResetSharedKey");
    if (!tool) {
      throw new Error("reset shared key tool missing");
    }
    const result = await tool.handler({
      path: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "conn1" },
      body: { keyLength: 128 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"keyLength\":128}");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("reports invalid input and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tools = server.listTools();
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "VirtualNetworkGatewayConnections_List");
    if (!listTool) {
      throw new Error("list connections tool missing");
    }
    const invalid = await server.callTool(listTool.name, { path: { subscriptionId: "sub" }, extra: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(listTool.name, {
      path: { subscriptionId: "sub", resourceGroupName: "rg1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
