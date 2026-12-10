import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type WebTest,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUBSCRIPTION_PATH = "/subscriptions/subid/providers/Microsoft.Insights/webtests";
const RESOURCE_GROUP_PATH = "/subscriptions/subid/resourceGroups/my-group/providers/Microsoft.Insights/webtests";
const COMPONENT_PATH =
  "/subscriptions/subid/resourceGroups/my-group/providers/Microsoft.Insights/components/my-component/webtests";
const ITEM_PATH = "/subscriptions/subid/resourceGroups/my-group/providers/Microsoft.Insights/webtests/my-webtest";

const subscriptionScope = { subscriptionId: "subid" };
const resourceGroupScope = { subscriptionId: "subid", resourceGroupName: "my-group" };
const componentScope = { ...resourceGroupScope, componentName: "my-component" };
const webTestScope = { ...resourceGroupScope, webTestName: "my-webtest" };

const webTestSample: WebTest = {
  id: "/subscriptions/subid/resourceGroups/my-group/providers/Microsoft.Insights/webtests/my-webtest",
  name: "my-webtest",
  kind: "ping",
  location: "southcentralus",
  tags: { "hidden-link": "Resource" },
  properties: {
    Name: "my-webtest",
    Kind: "ping",
    Locations: [{ Id: "us-fl-mia-edge" }],
    SyntheticMonitorId: "my-webtest",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/webtests`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{componentName}/webtests`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "WebTests_List",
      "WebTests_ListByComponent",
      "WebTests_ListByResourceGroup",
      "WebTests_Delete",
      "WebTests_Get",
      "WebTests_UpdateTags",
      "WebTests_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listBySubscription hits the subscription path with api-version", async () => {
    const payload = { value: [webTestSample] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listBySubscription(subscriptionScope)).resolves.toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup and listByComponent resolve their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listByResourceGroup(resourceGroupScope)).resolves.toEqual({ value: [] });
    await expect(client.listByComponent(componentScope)).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOURCE_GROUP_PATH);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(COMPONENT_PATH);
  });

  test("get returns the web test definition", async () => {
    const { fetch, calls } = mockFetch(() => json(webTestSample));
    const client = new OrchidClient({ fetch });
    await expect(client.get(webTestScope)).resolves.toEqual(webTestSample);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("createOrUpdate sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(webTestSample));
    const client = new OrchidClient({ fetch });
    const body: WebTest = { location: "southcentralus", kind: "ping", properties: { Name: "my-webtest" } };
    await expect(client.createOrUpdate(webTestScope, body)).resolves.toEqual(webTestSample);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("updateTags sends a PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json(webTestSample));
    const client = new OrchidClient({ fetch });
    await client.updateTags(webTestScope, { tags: { Color: "AzureBlue" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { Color: "AzureBlue" } });
  });

  test("delete issues a DELETE with no body and tolerates 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete(webTestScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription(subscriptionScope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(webTestScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.delete(webTestScope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySubscription(subscriptionScope)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, unsupported protocols and missing params", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x", {})).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listBySubscription(subscriptionScope)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBySubscription(subscriptionScope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/webtests`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{componentName}/webtests`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("web_tests_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "my-webtest" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "web_tests_list");
    if (!tool) {
      throw new Error("web_tests_list tool missing");
    }
    const result = await tool.handler(subscriptionScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"my-webtest"}]}');
  });

  test("web_tests_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalidBody = await server.callTool("web_tests_create_or_update", {
      ...webTestScope,
      body: { properties: { Frequency: "fast" } },
    });
    expect(invalidBody.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missingScope = await server.callTool("web_tests_create_or_update", { body: { location: "westus" } });
    expect(missingScope.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("web_tests_create_or_update", {
      ...webTestScope,
      body: { location: "westus", properties: { Name: "my-webtest" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("web_tests_get, web_tests_delete and web_tests_update_tags run against the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(webTestSample));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("web_tests_get", webTestScope);
    const patched = await server.callTool("web_tests_update_tags", {
      ...webTestScope,
      body: { tags: { Color: "AzureBlue" } },
    });
    const deleted = await server.callTool("web_tests_delete", webTestScope);
    expect(got.isError).toBeUndefined();
    expect(patched.isError).toBeUndefined();
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(ITEM_PATH);
    }
  });

  test("list-by-component and list-by-resource-group tools hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("web_tests_list_by_resource_group", resourceGroupScope);
    await server.callTool("web_tests_list_by_component", componentScope);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOURCE_GROUP_PATH);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(COMPONENT_PATH);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
