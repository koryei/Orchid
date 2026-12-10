import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedNetwork,
  type ManagedNetworkGroup,
  type ScopeAssignment,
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

const NETWORK: ManagedNetwork = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn",
  location: "eastus",
  name: "mn",
  type: "Microsoft.ManagedNetwork/managedNetworks",
  properties: { provisioningState: "Succeeded", scope: { subscriptions: [{ id: "sub" }] } },
};

const GROUP: ManagedNetworkGroup = {
  id: `${NETWORK.id}/managedNetworkGroups/g1`,
  name: "g1",
  type: "Microsoft.ManagedNetwork/managedNetworkGroups",
  kind: "Connectivity",
  properties: { provisioningState: "Succeeded", virtualNetworks: [{ id: "vnetA" }] },
};

const ASSIGNMENT: ScopeAssignment = {
  id: "/subscriptions/sub/providers/Microsoft.ManagedNetwork/scopeAssignments/a1",
  name: "a1",
  type: "Microsoft.ManagedNetwork/scopeAssignment",
  properties: { assignedManagedNetwork: NETWORK.id },
};

const NETWORK_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  managedNetworkName: "mn",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.ManagedNetwork/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ManagedNetwork/managedNetworks"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkPeeringPolicies/{managedNetworkPeeringPolicyName}"
    );
    expect(keys).toContain("GET /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments");
    expect(keys).toContain(
      "DELETE /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments/{scopeAssignmentName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ManagedNetwork/managedNetworks/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ManagedNetwork/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managedNetworksListBySubscription forwards paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [NETWORK], nextLink: "next" }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.managedNetworksListBySubscription({
      subscriptionId: "sub id",
      top: 5,
      skiptoken: "token-1",
    });
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ManagedNetwork/managedNetworks"
    );
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(() =>
      client.managedNetworksListBySubscription({ subscriptionId: "sub", top: 21 })
    ).toThrow("$top must be an integer between 1 and 20");
  });

  test("managedNetworksListByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [NETWORK] }));
    const client = new OrchidClient({ fetch });
    await client.managedNetworksListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks"
    );
  });

  test("managedNetworksGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK));
    const client = new OrchidClient({ fetch });
    const result = await client.managedNetworksGet({
      ...NETWORK_PARAMS,
      resourceGroupName: "my rg",
    });
    expect(result).toEqual(NETWORK);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/my%20rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn"
    );
  });

  test("managedNetworksCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.managedNetworksCreateOrUpdate(NETWORK_PARAMS, NETWORK);
    expect(result).toEqual(NETWORK);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(NETWORK);
  });

  test("managedNetworksUpdate issues PATCH with tags only", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK));
    const client = new OrchidClient({ fetch });
    await client.managedNetworksUpdate(NETWORK_PARAMS, { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { env: "test" } });
  });

  test("delete operations tolerate an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.managedNetworksDelete(NETWORK_PARAMS)).toBeUndefined();
    expect(
      await client.managedNetworkGroupsDelete({ ...NETWORK_PARAMS, managedNetworkGroupName: "g1" })
    ).toBeUndefined();
    expect(
      await client.managedNetworkPeeringPoliciesDelete({
        ...NETWORK_PARAMS,
        managedNetworkPeeringPolicyName: "p1",
      })
    ).toBeUndefined();
    expect(await client.scopeAssignmentsDelete({ scope: "subscriptions/sub", scopeAssignmentName: "a1" })).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE", "DELETE", "DELETE"]);
  });

  test("group and peering policy operations hit their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("Peering") || url.pathname.includes("peer")
        ? json({ id: "peer", properties: { type: "HubAndSpokeTopology" } })
        : json(GROUP)
    );
    const client = new OrchidClient({ fetch });
    const group = await client.managedNetworkGroupsGet({ ...NETWORK_PARAMS, managedNetworkGroupName: "g1" });
    expect(group).toEqual(GROUP);
    await client.managedNetworkGroupsCreateOrUpdate(
      { ...NETWORK_PARAMS, managedNetworkGroupName: "g1" },
      GROUP
    );
    await client.managedNetworkPeeringPoliciesListByManagedNetwork(NETWORK_PARAMS);
    await client.managedNetworkPeeringPoliciesGet({
      ...NETWORK_PARAMS,
      managedNetworkPeeringPolicyName: "p1",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn/managedNetworkGroups/g1"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn/managedNetworkGroups/g1"
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn/managedNetworkPeeringPolicies"
    );
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/managedNetworks/mn/managedNetworkPeeringPolicies/p1"
    );
    expect(calls[1]?.method).toBe("PUT");
  });

  test("scope assignments keep the scope verbatim and reject traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new OrchidClient({ fetch });
    const result = await client.scopeAssignmentsGet({
      scope: "subscriptions/sub/resourceGroups/rg",
      scopeAssignmentName: "a1",
    });
    expect(result).toEqual(ASSIGNMENT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ManagedNetwork/scopeAssignments/a1"
    );
    await client.scopeAssignmentsList({ scope: "/subscriptions/sub/" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ManagedNetwork/scopeAssignments"
    );
    expect(() => client.scopeAssignmentsList({ scope: "subscriptions/../../etc" })).toThrow(
      "Invalid path traversal segment in scope"
    );
  });

  test("followNextLink follows a same-origin nextLink and blocks SSRF", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [NETWORK] }));
    const client = new OrchidClient({ fetch });
    await client.followNextLink(
      "https://management.azure.com/subscriptions/sub/providers/Microsoft.ManagedNetwork/managedNetworks?$skiptoken=10"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skiptoken")).toBe("10");
    await expect(client.followNextLink("https://evil.example/steal")).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NETWORK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.managedNetworksGet(NETWORK_PARAMS)).resolves.toEqual(NETWORK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, bad protocols and CRLF headers", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/x")
    ).toThrow("Unsupported protocol");
    await expect(
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch }).managedNetworksGet({
        ...NETWORK_PARAMS,
        subscriptionId: "",
      })
    ).rejects.toThrow("Missing required path parameter");
    const crlf = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(crlf.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.ManagedNetwork/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedNetwork/managedNetworks/{managedNetworkName}/managedNetworkGroups/{managedNetworkGroupName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ManagedNetwork/operations/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("managed_networks_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_networks_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_networks_get", NETWORK_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });

  test("managed_networks_create_or_update forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(NETWORK, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("managed_networks_create_or_update", {
      ...NETWORK_PARAMS,
      body: { location: "eastus", tags: { env: "test" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(NETWORK);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ location: "eastus", tags: { env: "test" } });
  });

  test("scope_assignments_list serializes data and unknown tools error", async () => {
    const payload = { value: [ASSIGNMENT] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("scope_assignments_list", { scope: "subscriptions/sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("managed_network_groups_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_network_groups_delete");
    if (!tool) {
      throw new Error("managed_network_groups_delete tool missing");
    }
    const result = await tool.handler({ ...NETWORK_PARAMS, managedNetworkGroupName: "g1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
