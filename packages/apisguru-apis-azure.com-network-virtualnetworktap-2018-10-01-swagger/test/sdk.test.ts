import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkTapClient,
  createClient,
  type FetchLike,
  type VirtualNetworkTap,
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
const RESOURCE_GROUP = "rg1";
const TAP_NAME = "test-vtap";
const TAPS_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps";
const TAP_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworkTaps`;

const tapFixture: VirtualNetworkTap = {
  id: `${TAP_BASE}/${TAP_NAME}`,
  location: "centraluseuap",
  name: TAP_NAME,
  type: "Microsoft.Network/virtualNetworkTaps",
  etag: "etag",
  properties: {
    destinationPort: 4789,
    provisioningState: "Succeeded",
    resourceGuid: "6A7C139D-8B8D-499B-B7CB-4F3F02A8A44F",
    destinationNetworkInterfaceIPConfiguration: {
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic/ipConfigurations/ip1",
    },
    networkInterfaceTapConfigurations: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic2/tapConfigurations/tc1",
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps",
      `GET ${TAPS_TEMPLATE}`,
      `DELETE ${TAPS_TEMPLATE}/{tapName}`,
      `GET ${TAPS_TEMPLATE}/{tapName}`,
      `PATCH ${TAPS_TEMPLATE}/{tapName}`,
      `PUT ${TAPS_TEMPLATE}/{tapName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VirtualNetworkTapClient", () => {
  test("listAll targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [tapFixture], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VirtualNetworkTapClient({ fetch, token: "secret-token" });
    const result = await client.listAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/virtualNetworkTaps`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TAP_BASE);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
  });

  test("get, createOrUpdate and updateTags hit the same path with distinct verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(tapFixture));
    const client = new VirtualNetworkTapClient({ fetch });
    await client.get(SUBSCRIPTION, RESOURCE_GROUP, TAP_NAME);
    await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, TAP_NAME, tapFixture);
    await client.updateTags(SUBSCRIPTION, RESOURCE_GROUP, TAP_NAME, { tags: { tag1: "value1" } });

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(`${TAP_BASE}/${TAP_NAME}`);
    }
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(tapFixture);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete resolves on 204 and surfaces ApiError on failure", async () => {
    const ok = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch: ok.fetch });
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, TAP_NAME)).resolves.toBeUndefined();
    expect(ok.calls[0]?.method).toBe("DELETE");

    const forbidden = mockFetch(() => json({ message: "forbidden" }, 403));
    const failing = new VirtualNetworkTapClient({ fetch: forbidden.fetch, maxRetries: 0 });
    const error = await failing.delete(SUBSCRIPTION, RESOURCE_GROUP, TAP_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ message: "forbidden" });
    }
  });

  test("retries 429 honouring Retry-After and gives up on persistent 503", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [tapFixture] })
    );
    const client = new VirtualNetworkTapClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAll(SUBSCRIPTION);
    expect(result.value?.length).toBe(1);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new VirtualNetworkTapClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(failing.listAll(SUBSCRIPTION)).rejects.toThrow("HTTP 503");
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => createClient({ headers: { "X-Bad": "a\nb" } }).buildUrl("/providers")).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_network_taps_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(tapFixture));
    const tools = createMcpTools(new VirtualNetworkTapClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_taps_get");
    if (!tool) {
      throw new Error("virtual_network_taps_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      tapName: TAP_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(tapFixture);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TAP_BASE}/${TAP_NAME}`);
  });

  test("virtual_network_taps_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new VirtualNetworkTapClient({ fetch }));
    const invalid = await server.callTool("virtual_network_taps_create_or_update", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      tapName: TAP_NAME,
      body: {},
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("virtual_network_taps_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      tapName: TAP_NAME,
      body: { location: "centraluseuap" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("virtual_network_taps_delete forwards the path parameters and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new VirtualNetworkTapClient({ fetch }));
    const result = await server.callTool("virtual_network_taps_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      tapName: TAP_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TAP_BASE}/${TAP_NAME}`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
