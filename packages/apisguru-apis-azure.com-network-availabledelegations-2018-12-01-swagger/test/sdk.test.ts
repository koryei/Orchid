import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SUB = "00000000-0000-0000-0000-000000000000";
const DELEGATIONS = {
  value: [
    {
      id: `/subscriptions/${SUB}/providers/Microsoft.Network/availableDelegations/Microsoft.Provider.resourceType`,
      name: "Microsoft.Provider.resourceType",
      serviceName: "Microsoft.Provider/resourceType",
      type: "Microsoft.Network/availableDelegations",
      actions: ["Microsoft.Network/resource/action"],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "AvailableDelegations_List",
      "AvailableResourceGroupDelegations_List",
    ]);
  });
});

describe("OrchidClient", () => {
  test("availableDelegationsList sends api-version and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.availableDelegationsList({ location: "westus" });
    expect(result).toEqual(DELEGATIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/locations/westus/availableDelegations`);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("availableResourceGroupDelegationsList addresses the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.availableResourceGroupDelegationsList({ resourceGroupName: "rg1", location: "eastus" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.Network/locations/eastus/availableDelegations`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
  });

  test("follows nextLink pages within the configured origin", async () => {
    const nextLink = `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.Network/locations/westus/availableDelegations?page=2&api-version=2018-12-01`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "first" }], nextLink }) : json({ value: [{ name: "second" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const all = await client.availableDelegationsListAll({ location: "westus" });
    expect(all.map((entry) => entry.name)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("rejects cross-origin nextLink values (SSRF)", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://attacker.test/subscriptions/x/availableDelegations" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const error = await client.availableDelegationsListAll({ location: "westus" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("SSRF blocked");
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.availableDelegationsList({ location: "westus" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.availableDelegationsList({ location: "westus" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.availableDelegationsList({ location: "westus" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(broken.availableDelegationsList({ location: "westus" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing subscription ids", () => {
    const { fetch } = mockFetch(() => json({}));
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/x/providers/Microsoft.Network/locations/westus/availableDelegations"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch });
    expect(() => client.availableDelegationsList({ location: "westus" })).toThrow("subscriptionId");
    expect(() => client.availableDelegationsList({ location: "../secrets", subscriptionId: SUB })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("available_delegations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "available_delegations_list");
    if (!tool) {
      throw new Error("available_delegations_list tool missing");
    }
    const result = await tool.handler({ location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DELEGATIONS));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/locations/westus/availableDelegations`
    );
  });

  test("resource group tool validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("available_resource_group_delegations_list", { location: "westus" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("available_resource_group_delegations_list", {
      resourceGroupName: "rg1",
      location: "westus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
