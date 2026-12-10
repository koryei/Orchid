import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IpGroupsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IpGroup,
  type TagsObject,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
const RESOURCE_GROUP = "myResourceGroup";
const IP_GROUP_NAME = "ipGroups1";
const IP_GROUP_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ipGroups`;

const sampleIpGroup: IpGroup = {
  etag: "w/00000000-0000-0000-0000-000000000000",
  id: `${IP_GROUP_PATH}/${IP_GROUP_NAME}`,
  location: "westcentralus",
  name: IP_GROUP_NAME,
  properties: {
    firewalls: [{ id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/azureFirewalls/fw" }],
    ipAddresses: ["13.64.39.16/32", "40.74.146.80/31"],
    provisioningState: "Succeeded",
  },
  type: "Microsoft.Network/ipGroups",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ipGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IpGroupsClient", () => {
  test("listIpGroups targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleIpGroup], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IpGroupsClient({ fetch, token: "secret-token" });
    const result = await client.listIpGroups(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ipGroups`);
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listIpGroupsByResourceGroup encodes the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listIpGroupsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(IP_GROUP_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getIpGroup forwards $expand and resolves the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleIpGroup));
    const client = createClient({ fetch });
    const result = await client.getIpGroup(SUBSCRIPTION, RESOURCE_GROUP, IP_GROUP_NAME, { expand: "firewalls" });
    expect(result).toEqual(sampleIpGroup);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${IP_GROUP_PATH}/${IP_GROUP_NAME}`);
    expect(url.searchParams.get("$expand")).toBe("firewalls");
  });

  test("createOrUpdateIpGroup sends a JSON body and returns the created resource", async () => {
    const created: IpGroup = { ...sampleIpGroup, location: "centralus" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateIpGroup(SUBSCRIPTION, RESOURCE_GROUP, IP_GROUP_NAME, sampleIpGroup);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleIpGroup);
  });

  test("updateIpGroup patches tags and deleteIpGroup resolves undefined on 200", async () => {
    const tags: TagsObject = { tags: { key1: "value1" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...sampleIpGroup, tags: { key1: "value1" } }) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    const updated = await client.updateIpGroup(SUBSCRIPTION, RESOURCE_GROUP, IP_GROUP_NAME, tags);
    expect(updated.tags).toEqual({ key1: "value1" });
    await expect(client.deleteIpGroup(SUBSCRIPTION, RESOURCE_GROUP, IP_GROUP_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(tags);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${IP_GROUP_PATH}/${IP_GROUP_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleIpGroup)
    );
    const client = new IpGroupsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIpGroup(SUBSCRIPTION, RESOURCE_GROUP, IP_GROUP_NAME)).resolves.toEqual(sampleIpGroup);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new IpGroupsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listIpGroups(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new IpGroupsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getIpGroup(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new IpGroupsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listIpGroups(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new IpGroupsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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
    }
  });

  test("ip_groups_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleIpGroup] }));
    const tools = createMcpTools(new IpGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ip_groups_list");
    if (!tool) {
      throw new Error("ip_groups_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [sampleIpGroup] });
  });

  test("ip_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new IpGroupsClient({ fetch }));
    const invalid = await server.callTool("ip_groups_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      ipGroupsName: IP_GROUP_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ip_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ipGroupsName: IP_GROUP_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("ip_groups_update_groups forwards the parsed tags body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...sampleIpGroup, tags: { key1: "value1" } }));
    const server = createMcpServer(new IpGroupsClient({ fetch }));
    const result = await server.callTool("ip_groups_update_groups", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ipGroupsName: IP_GROUP_NAME,
      body: { tags: { key1: "value1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
