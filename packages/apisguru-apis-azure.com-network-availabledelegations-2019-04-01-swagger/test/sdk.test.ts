import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkAvailableDelegationsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, MCP_SERVER, createMcpServer, createMcpTools, createPagedMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const LOCATION = "westus";

const DELEGATION = {
  actions: ["Microsoft.Network/resource/action"],
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/availableDelegations/Microsoft.Provider.resourceType`,
  name: "Microsoft.Provider.resourceType",
  serviceName: "Microsoft.Provider/resourceType",
  type: "Microsoft.Network/availableDelegations",
};

const SUBSCRIPTION_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/availableDelegations`;
const RESOURCE_GROUP_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/locations/${LOCATION}/availableDelegations`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkAvailableDelegationsClient", () => {
  test("listAvailableDelegations targets the management host with api-version and auth", async () => {
    const payload = { value: [DELEGATION], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkAvailableDelegationsClient({ fetch, token: "secret-token" });
    const result = await client.listAvailableDelegations(SUBSCRIPTION, LOCATION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAvailableResourceGroupDelegations embeds the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAvailableResourceGroupDelegations(SUBSCRIPTION, RESOURCE_GROUP, LOCATION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RESOURCE_GROUP_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("paged helpers accumulate values across followed nextLink pages", async () => {
    const next = `https://management.azure.com${SUBSCRIPTION_PATH}?api-version=2019-04-01&$skipToken=page2`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [DELEGATION], nextLink: next })
        : json({ value: [{ ...DELEGATION, name: "second" }] })
    );
    const client = new NetworkAvailableDelegationsClient({ fetch });
    const collected = await client.listAvailableDelegationsPaged(SUBSCRIPTION, LOCATION, { maxPages: 2 });
    expect(collected.map((entry) => entry.name)).toEqual(["Microsoft.Provider.resourceType", "second"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [DELEGATION] })
    );
    const client = new NetworkAvailableDelegationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAvailableDelegations(SUBSCRIPTION, LOCATION)).resolves.toEqual({
      value: [DELEGATION],
    });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkAvailableDelegationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listAvailableResourceGroupDelegations(SUBSCRIPTION, RESOURCE_GROUP, LOCATION)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, cross-origin nextLink and bad protocols", async () => {
    const traversal = new NetworkAvailableDelegationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listAvailableDelegations(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.listAvailableDelegations("", LOCATION)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new NetworkAvailableDelegationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAvailableDelegations(SUBSCRIPTION, LOCATION)).rejects.toThrow(
      "Malformed JSON response"
    );

    const hostile = new NetworkAvailableDelegationsClient({
      fetch: mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" })).fetch,
    });
    await expect(
      hostile.listAvailableDelegationsPaged(SUBSCRIPTION, LOCATION, { maxPages: 3 })
    ).rejects.toThrow("nextLink origin mismatch (SSRF blocked)");

    expect(() => new NetworkAvailableDelegationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new NetworkAvailableDelegationsClient({ token: "bad\r\nInjected: 1", fetch: mockFetch(() => json({})).fetch })
        .listAvailableDelegations(SUBSCRIPTION, LOCATION)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      const needsResourceGroup = tool.path.includes("{resourceGroupName}");
      const validInput = needsResourceGroup
        ? { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION }
        : { subscriptionId: SUBSCRIPTION, location: LOCATION };
      expect(tool.inputSchema.safeParse(validInput).success).toBe(true);
    }
  });

  test("available_delegations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [DELEGATION] }));
    const tools = createMcpTools(new NetworkAvailableDelegationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "available_delegations_list");
    if (!tool) {
      throw new Error("available_delegations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[${JSON.stringify(DELEGATION)}]}`);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SUBSCRIPTION_PATH);
  });

  test("resource group tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkAvailableDelegationsClient({ fetch }));
    const invalid = await server.callTool("available_resource_group_delegations_list", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("available_resource_group_delegations_list", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("paged tools collect values and unknown tools fail", async () => {
    const next = `https://management.azure.com${RESOURCE_GROUP_PATH}?api-version=2019-04-01&$skipToken=p2`;
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [DELEGATION], nextLink: next }) : json({ value: [{ ...DELEGATION, name: "b" }] })
    );
    const server = createMcpServer(new NetworkAvailableDelegationsClient({ fetch }));
    const result = await server.callTool("available_resource_group_delegations_collect", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      maxPages: 2,
    });
    expect(result.isError).toBeUndefined();
    const names = (JSON.parse(result.content[0]?.text ?? "[]") as { name?: string }[]).map((entry) => entry.name);
    expect(names).toEqual(["Microsoft.Provider.resourceType", "b"]);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(MCP_SERVER.name).toBe("apisguru-apis-azure.com-network-availabledelegations-2019-04-01-swagger");
    expect(createPagedMcpTools(new NetworkAvailableDelegationsClient({ fetch }))).toHaveLength(2);
  });
});
