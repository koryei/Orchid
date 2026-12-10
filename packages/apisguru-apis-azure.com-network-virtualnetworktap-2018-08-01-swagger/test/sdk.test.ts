import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkTapsClient,
  expandPath,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createCreateOrUpdateTool,
  createDeleteTool,
  createGetTool,
  createListAllTool,
  createUpdateTagsTool,
  findTool,
} from "../src/mcp.js";

interface FetchCall {
  url: string;
  init: RequestInit;
}

interface MockFetch {
  fetch: typeof globalThis.fetch;
  calls: FetchCall[];
}

function mockFetch(responder: (call: FetchCall) => Response): MockFetch {
  const calls: FetchCall[] = [];
  const fetchFn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: FetchCall = { url, init: init ?? {} };
    calls.push(call);
    return responder(call);
  };
  return { fetch: fetchFn as typeof globalThis.fetch, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const TAP_SAMPLE = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkTaps/testvtap",
  location: "centraluseuap",
  name: "testvtap",
  type: "Microsoft.Network/virtualNetworkTaps",
  etag: "etag",
  properties: {
    destinationPort: 4789,
    provisioningState: "Succeeded",
    resourceGuid: "6A7C139D-8B8D-499B-B7CB-4F3F02A8A44F",
  },
};

const LIST_SAMPLE = { value: [TAP_SAMPLE], nextLink: "https://management.azure.com/next" };

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI method/path pair exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}"
    );
  });

  test("expandPath encodes segments and rejects missing parameters", () => {
    expect(expandPath("/a/{first}/b/{second}", { first: "x y", second: "z" })).toBe("/a/x%20y/b/z");
    expect(() => expandPath("/a/{first}", {})).toThrow("Missing path parameter: first");
  });
});

describe("VirtualNetworkTapsClient", () => {
  test("listAll issues a GET with api-version and parses the list result", async () => {
    const mock = mockFetch(() => jsonResponse(LIST_SAMPLE));
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com" });
    const result = await client.listAll({ subscriptionId: "subid" });

    expect(result.value?.length).toBe(1);
    expect(result.value?.[0]?.name).toBe("testvtap");
    expect(result.nextLink).toBe(LIST_SAMPLE.nextLink);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.init.method).toBe("GET");
    expect(call?.url).toBe(
      "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/virtualNetworkTaps?api-version=2018-08-01"
    );
  });

  test("listByResourceGroup encodes the resource group segment", async () => {
    const mock = mockFetch(() => jsonResponse(LIST_SAMPLE));
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch });
    await client.listByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg 1" });

    expect(mock.calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworkTaps?api-version=2018-08-01"
    );
  });

  test("get returns a single tap and honours a custom api version", async () => {
    const mock = mockFetch(() => jsonResponse(TAP_SAMPLE));
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch });
    const tap = await client.get({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "testvtap",
      apiVersion: "2019-01-01",
    });

    expect(tap.name).toBe("testvtap");
    expect(tap.properties?.destinationPort).toBe(4789);
    expect(mock.calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkTaps/testvtap?api-version=2019-01-01"
    );
  });

  test("createOrUpdate sends a PUT with a JSON body and content type", async () => {
    const mock = mockFetch(() => jsonResponse(TAP_SAMPLE, 201));
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch, token: "secret-token" });
    const created = await client.createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "testvtap",
      body: { location: "centraluseuap", properties: { destinationPort: 4789 } },
    });

    expect(created.etag).toBe("etag");
    const call = mock.calls[0];
    expect(call?.init.method).toBe("PUT");
    const headers = new Headers(call?.init.headers);
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(String(call?.init.body))).toEqual({
      location: "centraluseuap",
      properties: { destinationPort: 4789 },
    });
  });

  test("updateTags sends a PATCH with the tags payload", async () => {
    const mock = mockFetch(() => jsonResponse({ ...TAP_SAMPLE, tags: { tag1: "value1" } }));
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch });
    const updated = await client.updateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "test-vtap",
      body: { tags: { tag1: "value1" } },
    });

    expect(updated.tags).toEqual({ tag1: "value1" });
    const call = mock.calls[0];
    expect(call?.init.method).toBe("PATCH");
    expect(JSON.parse(String(call?.init.body))).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete issues a DELETE and resolves on 204 without a body", async () => {
    const mock = mockFetch(() => new Response(null, { status: 204 }));
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "subid", resourceGroupName: "rg1", tapName: "testvtap" });

    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.init.method).toBe("DELETE");
    expect(String(mock.calls[0]?.init.body)).toBe("undefined");
  });

  test("retries a 429 response respecting Retry-After, then succeeds", async () => {
    let attempt = 0;
    const mock = mockFetch(() => {
      attempt++;
      if (attempt === 1) {
        return jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" });
      }
      return jsonResponse(TAP_SAMPLE);
    });
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const tap = await client.get({ subscriptionId: "subid", resourceGroupName: "rg1", tapName: "testvtap" });

    expect(tap.name).toBe("testvtap");
    expect(mock.calls.length).toBe(2);
  });

  test("surfaces a non-retryable error as ApiError", async () => {
    const mock = mockFetch(() => jsonResponse({ message: "missing" }, 404));
    const client = new VirtualNetworkTapsClient({ fetch: mock.fetch });

    await expect(
      client.get({ subscriptionId: "subid", resourceGroupName: "rg1", tapName: "nope" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes one tool per OpenAPI operation with Zod schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("virtual_network_taps_get")?.operationId).toBe("VirtualNetworkTaps_Get");
    expect(findTool("missing")).toBeUndefined();
  });

  test("handlers execute against the transport and validate input", async () => {
    const mock = mockFetch((call) => {
      if (call.init.method === "DELETE") return new Response(null, { status: 200 });
      if (call.init.method === "GET" && call.url.includes("/virtualNetworkTaps?")) {
        return jsonResponse(LIST_SAMPLE);
      }
      return jsonResponse(TAP_SAMPLE);
    });
    const options = { fetch: mock.fetch };

    const listAll = createListAllTool(options);
    const listResult = await listAll.handler({ subscriptionId: "subid" });
    expect(listResult.value?.[0]?.name).toBe("testvtap");

    const getTool = createGetTool(options);
    const tap = await getTool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "testvtap",
    });
    expect(tap.name).toBe("testvtap");

    const createTool = createCreateOrUpdateTool(options);
    await createTool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "testvtap",
      body: { location: "centraluseuap" },
    });

    const tagsTool = createUpdateTagsTool(options);
    await tagsTool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "testvtap",
      body: { tags: { env: "test" } },
    });

    const deleteTool = createDeleteTool(options);
    await deleteTool.handler({ subscriptionId: "subid", resourceGroupName: "rg1", tapName: "testvtap" });

    expect(mock.calls.map((call) => call.init.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(() => getTool.inputSchema.parse({ subscriptionId: "" })).toThrow();
    expect(() =>
      getTool.inputSchema.parse({ subscriptionId: "subid", resourceGroupName: "rg1", tapName: "t", extra: 1 })
    ).toThrow();
  });
});
