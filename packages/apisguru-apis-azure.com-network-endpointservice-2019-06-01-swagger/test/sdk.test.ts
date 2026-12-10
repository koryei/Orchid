import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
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

const listPath =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices";

const servicesList = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/virtualNetworkEndpointServices/Microsoft.Storage",
      name: "Microsoft.Storage",
      type: "Microsoft.Network/virtualNetworkEndpointServices",
    },
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/virtualNetworkEndpointServices/Microsoft.Sql",
      name: "Microsoft.Sql",
      type: "Microsoft.Network/virtualNetworkEndpointServices",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${listPath}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AvailableEndpointServices_List");
  });
});

describe("OrchidClient", () => {
  test("listAvailableEndpointServices builds the ARM URL and decodes the list result", async () => {
    const { fetch, calls } = mockFetch(() => json(servicesList));
    const client = new OrchidClient({ fetch });
    const result = await client.listAvailableEndpointServices({
      subscriptionId: "subid",
      location: "westus",
    });
    expect(result).toEqual(servicesList);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices"
    );
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards a custom api-version, base URL and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test/arm/",
      accessToken: "secret-token",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.listAvailableEndpointServices({
      subscriptionId: "s1",
      location: "eastus",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/arm/subscriptions/s1/providers/Microsoft.Network/locations/eastus/virtualNetworkAvailableEndpointServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("rejects path parameters that would traverse or inject", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "../evil", location: "westus" })
    ).rejects.toThrow("Invalid characters in path parameter: subscriptionId");
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "subid", location: "" })
    ).rejects.toThrow("Missing required path parameter: location");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(servicesList)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "subid", location: "westus" })
    ).resolves.toEqual(servicesList);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAvailableEndpointServices({ subscriptionId: "subid", location: "westus" })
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
      client.listAvailableEndpointServices({ subscriptionId: "subid", location: "westus" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listAvailableEndpointServices({ subscriptionId: "subid", location: "westus" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.listAvailableEndpointServices(
        { subscriptionId: "subid", location: "westus" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${listPath}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s", location: "westus" }).success).toBe(
        true
      );
    }
  });

  test("available_endpoint_services_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(servicesList));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_endpoint_services_list");
    if (!tool) {
      throw new Error("available_endpoint_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(servicesList));
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("available_endpoint_services_list", { location: "westus" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("available_endpoint_services_list", {
      subscriptionId: "subid",
      location: "westus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
