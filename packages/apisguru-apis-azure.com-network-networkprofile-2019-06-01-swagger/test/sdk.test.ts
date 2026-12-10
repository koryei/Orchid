import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkProfile,
  type NetworkProfileListResult,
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

const PROFILE: NetworkProfile = {
  etag: "W/\"4d705a71\"",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles/networkProfile1",
  location: "centraluseuap",
  name: "networkProfile1",
  properties: {
    containerNetworkInterfaces: [],
    provisioningState: "Succeeded",
    resourceGuid: "1570d8b6-ab8a-4ad2-81d6-d2799b429cbf",
  },
  type: "Microsoft.Network/networkProfiles",
};

const LIST_RESULT: NetworkProfileListResult = {
  nextLink: "https://management.azure.com/next",
  value: [PROFILE],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      ].sort()
    );
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkProfilesListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.networkProfilesListAll({ subscriptionId: "subid" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkProfiles");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkProfilesList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.networkProfilesList({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/networkProfiles"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("networkProfilesGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkProfilesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      expand: "containerNetworkInterfaces",
    });
    expect(result).toEqual(PROFILE);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkProfiles/networkProfile1"
    );
    expect(url.searchParams.get("$expand")).toBe("containerNetworkInterfaces");
  });

  test("networkProfilesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkProfilesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { location: "westus", properties: {} },
    });
    expect(result.name).toBe("networkProfile1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", properties: {} });
  });

  test("networkProfilesUpdateTags issues PATCH with the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...PROFILE, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkProfilesUpdateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "test-np",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("networkProfilesDelete issues DELETE and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkProfilesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkProfilesGet({ subscriptionId: "s", resourceGroupName: "rg", networkProfileName: "np" })
    ).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkProfilesListAll({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkProfilesListAll({ subscriptionId: "s" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkProfilesListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/networkProfiles")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      client.networkProfilesList({ subscriptionId: "", resourceGroupName: "rg1" })
    ).rejects.toThrow("Missing required path parameter");
    const crlfClient = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(crlfClient.networkProfilesListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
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
      client.networkProfilesListAll({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_profiles_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_list_all");
    if (!tool) {
      throw new Error("network_profiles_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(calls[0]?.method).toBe("GET");
  });

  test("network_profiles_list handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_profiles_list", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_profiles_list", {
      subscriptionId: "s",
      resourceGroupName: "rg1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_profiles_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PROFILE)).fetch }));
    const ok = await server.callTool("network_profiles_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PROFILE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("network_profiles_create_or_update and update_tags handlers issue PUT then PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PROFILE, 201) : json({ ...PROFILE, tags: { tag2: "value2" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("network_profiles_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { location: "westus", properties: {} },
    });
    expect(created.isError).toBeUndefined();
    const patched = await server.callTool("network_profiles_update_tags", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
      body: { tags: { tag2: "value2" } },
    });
    expect(patched.isError).toBeUndefined();
    expect(patched.content[0]?.text).toContain("tag2");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
  });

  test("network_profiles_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_delete");
    if (!tool) {
      throw new Error("network_profiles_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkProfileName: "networkProfile1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
