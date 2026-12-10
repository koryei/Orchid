import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AvailableServiceAliasesResult,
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

const ALIASES: AvailableServiceAliasesResult = {
  value: [
    {
      id: "/subscriptions/subId/providers/Microsoft.Network/AvailableServiceAliases/servicesAzure",
      name: "servicesAzure",
      resourceName: "/services/Azure",
      type: "Microsoft.Network/AvailableServiceAliases",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableServiceAliases",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableServiceAliases",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("availableServiceAliasesList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIASES));
    const client = new OrchidClient({ fetch });
    const result = await client.availableServiceAliasesList({
      subscriptionId: "subId",
      location: "westcentralus",
    });
    expect(result).toEqual(ALIASES);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subId/providers/Microsoft.Network/locations/westcentralus/availableServiceAliases"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("availableServiceAliasesListByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIASES));
    const client = createClient({ fetch });
    const result = await client.availableServiceAliasesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg1",
      location: "east us",
    });
    expect(result).toEqual(ALIASES);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/locations/east%20us/availableServiceAliases"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("sends the bearer token and honours a custom apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIASES));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.availableServiceAliasesList({
      subscriptionId: "sub",
      location: "westcentralus",
      apiVersion: "2019-08-01",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ALIASES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.availableServiceAliasesList({ subscriptionId: "s", location: "westcentralus" })
    ).resolves.toEqual(ALIASES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .availableServiceAliasesList({ subscriptionId: "s", location: "westcentralus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.availableServiceAliasesList({ subscriptionId: "s", location: "westcentralus" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.availableServiceAliasesList({ subscriptionId: "s", location: "westcentralus" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Network")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.availableServiceAliasesList({ subscriptionId: "", location: "x" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.availableServiceAliasesListByResourceGroup({
        subscriptionId: "s",
        resourceGroupName: "",
        location: "x",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ALIASES));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1", maxRetries: 0 });
    await expect(
      client.availableServiceAliasesList({ subscriptionId: "s", location: "westcentralus" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.availableServiceAliasesList({ subscriptionId: "s", location: "westcentralus" }, {
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(2);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableServiceAliases"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableServiceAliases"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("available_service_aliases_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIASES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_service_aliases_list");
    if (!tool) {
      throw new Error("available_service_aliases_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", location: "westcentralus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ALIASES));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/locations/westcentralus/availableServiceAliases"
    );
  });

  test("list_by_resource_group validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("available_service_aliases_list_by_resource_group", {
      subscriptionId: "s",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("available_service_aliases_list_by_resource_group", {
      subscriptionId: "s",
      resourceGroupName: "rg1",
      location: "westcentralus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("returns serialized data and errors on unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ALIASES)).fetch }));
    const ok = await server.callTool("available_service_aliases_list", {
      subscriptionId: "sub",
      location: "westcentralus",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ALIASES));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
