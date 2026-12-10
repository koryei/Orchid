import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VirtualNetworkTap,
  type VirtualNetworkTapListResult,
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

const TAP: VirtualNetworkTap = {
  etag: "etag",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkTaps/testvtap",
  location: "centraluseuap",
  name: "testvtap",
  properties: {
    destinationNetworkInterfaceIPConfiguration: {
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/testNetworkInterface/ipConfigurations/testIPConfig1",
    },
    destinationPort: 4789,
    networkInterfaceTapConfigurations: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/testNetworkInterface2/tapConfigurations/testtapConfiguration",
      },
    ],
    provisioningState: "Succeded",
    resourceGuid: "6A7C139D-8B8D-499B-B7CB-4F3F02A8A44F",
  },
  type: "Microsoft.Network/virtualNetworkTaps",
};

const TAP_LIST: VirtualNetworkTapListResult = { value: [TAP] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworkTapsListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TAP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkTapsListAll({ subscriptionId: "subid" });
    expect(result).toEqual(TAP_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/virtualNetworkTaps");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworkTapsListByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(TAP_LIST));
    const client = createClient({ fetch });
    const result = await client.virtualNetworkTapsListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
    });
    expect(result).toEqual(TAP_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/virtualNetworkTaps"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("virtualNetworkTapsGet uses GET on the tap path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TAP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworkTapsGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "testvtap",
    });
    expect(result).toEqual(TAP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkTaps/testvtap"
    );
  });

  test("virtualNetworkTapsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(TAP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkTapsCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", tapName: "test-vtap" },
      { location: "centraluseuap", properties: { destinationPort: 4789 } }
    );
    expect(result).toEqual(TAP);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "centraluseuap",
      properties: { destinationPort: 4789 },
    });
  });

  test("virtualNetworkTapsUpdateTags issues PATCH with the tags object", async () => {
    const tagged: VirtualNetworkTap = { ...TAP, tags: { tag1: "value1", tag2: "value2" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkTapsUpdateTags(
      { subscriptionId: "subid", resourceGroupName: "rg1", tapName: "test-vtap" },
      { tags: { tag1: "value1", tag2: "value2" } }
    );
    expect(result.tags).toEqual({ tag1: "value1", tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1", tag2: "value2" } });
  });

  test("virtualNetworkTapsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkTapsDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "test-vtap",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TAP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.virtualNetworkTapsGet({ subscriptionId: "subid", resourceGroupName: "rg1", tapName: "testvtap" })
    ).resolves.toEqual(TAP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .virtualNetworkTapsListAll({ subscriptionId: "subid" })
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
    await expect(client.virtualNetworkTapsListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworkTapsListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/virtualNetworkTaps")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() =>
      safe.virtualNetworkTapsGet({ subscriptionId: "", resourceGroupName: "rg1", tapName: "t" })
    ).toThrow("Missing required path parameter");
    expect(() => safe.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
  });

  test("refuses CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(TAP_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.virtualNetworkTapsListAll({ subscriptionId: "subid" })).rejects.toThrow(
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
      client.virtualNetworkTapsListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_network_taps_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TAP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_taps_list_all");
    if (!tool) {
      throw new Error("virtual_network_taps_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TAP_LIST));
  });

  test("virtual_network_taps_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_network_taps_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_network_taps_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "testvtap",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler sends the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(TAP, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("virtual_network_taps_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "test-vtap",
      body: { location: "centraluseuap", properties: { destinationPort: 4789 } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(TAP));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("update_tags and delete handlers reach the right verbs", async () => {
    const tagged: VirtualNetworkTap = { ...TAP, tags: { env: "test" } };
    const patch = mockFetch(() => json(tagged));
    const patchTools = createMcpTools(new OrchidClient({ fetch: patch.fetch }));
    const updateTool = patchTools.find((entry) => entry.name === "virtual_network_taps_update_tags");
    if (!updateTool) {
      throw new Error("virtual_network_taps_update_tags tool missing");
    }
    const updated = await updateTool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "test-vtap",
      body: { tags: { env: "test" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const delTools = createMcpTools(new OrchidClient({ fetch: del.fetch }));
    const deleteTool = delTools.find((entry) => entry.name === "virtual_network_taps_delete");
    if (!deleteTool) {
      throw new Error("virtual_network_taps_delete tool missing");
    }
    const deleted = await deleteTool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      tapName: "test-vtap",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(del.calls[0]?.method).toBe("DELETE");
  });
});
