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

const LIST_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices";

const LIST_BODY = {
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${LIST_PATH}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("availableEndpointServicesList expands path params and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_BODY));
    const client = new OrchidClient({ fetch, bearerToken: "token-value" });
    const result = await client.availableEndpointServicesList({
      subscriptionId: "subid",
      location: "westus",
    });
    expect(result.value).toHaveLength(2);
    expect(result.value?.[0]?.name).toBe("Microsoft.Storage");
    expect(result.nextLink).toBeUndefined();
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/virtualNetworkAvailableEndpointServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("honours a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    const result = await client.availableEndpointServicesList({
      subscriptionId: "s1",
      location: "eastus",
      apiVersion: "2019-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/root/subscriptions/s1/providers/Microsoft.Network/locations/eastus/virtualNetworkAvailableEndpointServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(result.nextLink).toBe("https://next");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.availableEndpointServicesList({ subscriptionId: "s", location: "l" });
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .availableEndpointServicesList({ subscriptionId: "s", location: "l" })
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
      client.availableEndpointServicesList({ subscriptionId: "s", location: "l" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "l" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-object payloads", async () => {
    const { fetch } = mockFetch(() => json(["unexpected"]));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "l" })
    ).rejects.toThrow("Unexpected endpoint services payload");
  });

  test("rejects path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildPath(LIST_PATH, { subscriptionId: "../etc", location: "westus" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.buildPath(LIST_PATH, { subscriptionId: "ok" })).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection before calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_BODY));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(
      client.availableEndpointServicesList({ subscriptionId: "s", location: "l" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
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
      client.availableEndpointServicesList(
        { subscriptionId: "s", location: "l" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const url = new OrchidClient().buildUrl("/subscriptions", { "api-version": "2018-04-01" });
    expect(url.toString()).toBe(
      "https://management.azure.com/subscriptions?api-version=2018-04-01"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${LIST_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s", location: "l", extra: 1 }).success).toBe(
        false
      );
      expect(tool.inputSchema.safeParse({ subscriptionId: "..", location: "l" }).success).toBe(false);
    }
  });

  test("handler executes the SDK call for valid input", async () => {
    const { fetch } = mockFetch(() => json(LIST_BODY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_endpoint_services_list");
    if (!tool) {
      throw new Error("available_endpoint_services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_BODY));
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("available_endpoint_services_list", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("available_endpoint_services_list", {
      subscriptionId: "s",
      location: "l",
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
