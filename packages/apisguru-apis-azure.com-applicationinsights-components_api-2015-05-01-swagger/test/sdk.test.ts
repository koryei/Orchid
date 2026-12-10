import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationInsightsComponent,
  type ApplicationInsightsComponentListResult,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const COMPONENT: ApplicationInsightsComponent = {
  id: "/subscriptions/subid/resourceGroups/my-resource-group/providers/Microsoft.Insights/components/my-component",
  kind: "web",
  location: "South Central US",
  name: "my-component",
  tags: { environment: "test" },
  type: "Microsoft.Insights/components",
  properties: {
    AppId: "16526d1a-dfba-4362-a9e9-123456789abc",
    ApplicationId: "my-component",
    Application_Type: "web",
    RetentionInDays: 90,
    SamplingPercentage: 75,
    provisioningState: "Succeeded",
  },
};

const COMPONENT_LIST: ApplicationInsightsComponentListResult = {
  value: [COMPONENT],
  nextLink: "https://management.azure.com/next",
};

const COMPONENT_BASE = {
  subscriptionId: "subid",
  resourceGroupName: "my-resource-group",
  resourceName: "my-component",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/components",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/operations/{purgeId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/purge",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("componentsList hits the subscription components path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COMPONENT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.componentsList({ subscriptionId: "subid" });
    expect(result).toEqual(COMPONENT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Insights/components");
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("componentsListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(COMPONENT_LIST));
    const client = createClient({ fetch });
    const result = await client.componentsListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "my resource group",
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/my%20resource%20group/providers/Microsoft.Insights/components"
    );
  });

  test("componentsGet uses GET on the component path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(COMPONENT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.componentsGet(COMPONENT_BASE);
    expect(result).toEqual(COMPONENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/my-resource-group/providers/Microsoft.Insights/components/my-component"
    );
  });

  test("componentsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(COMPONENT));
    const client = new OrchidClient({ fetch });
    const result = await client.componentsCreateOrUpdate(COMPONENT_BASE, COMPONENT);
    expect(result.kind).toBe("web");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(COMPONENT);
  });

  test("componentsUpdateTags issues PATCH with only the tags resource", async () => {
    const { fetch, calls } = mockFetch(() => json(COMPONENT));
    const client = new OrchidClient({ fetch });
    const result = await client.componentsUpdateTags(COMPONENT_BASE, { tags: { color: "AzureBlue" } });
    expect(result.tags).toEqual({ environment: "test" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { color: "AzureBlue" } });
  });

  test("componentsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.componentsDelete(COMPONENT_BASE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("componentsGetPurgeStatus uses the operations sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "completed" }));
    const client = new OrchidClient({ fetch });
    const result = await client.componentsGetPurgeStatus({
      ...COMPONENT_BASE,
      purgeId: "purge-970318e7",
    });
    expect(result.status).toBe("completed");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/my-resource-group/providers/Microsoft.Insights/components/my-component/operations/purge-970318e7"
    );
  });

  test("componentsPurge posts the purge body", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationId: "7d7cf277" }, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.componentsPurge(COMPONENT_BASE, {
      table: "requests",
      filters: [{ column: "duration", operator: ">", value: 100 }],
    });
    expect(result.operationId).toBe("7d7cf277");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      table: "requests",
      filters: [{ column: "duration", operator: ">", value: 100 }],
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COMPONENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.componentsGet(COMPONENT_BASE)).resolves.toEqual(COMPONENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.componentsList({ subscriptionId: "subid" }).catch((err: unknown) => err);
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
    await expect(client.componentsGet(COMPONENT_BASE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.componentsList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/subid/providers/Microsoft.Insights/components")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.componentsGet({ ...COMPONENT_BASE, resourceName: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlfClient = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    return expect(
      crlfClient.componentsList({ subscriptionId: "subid" })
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
      client.componentsList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/components");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/purge"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("components_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COMPONENT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "components_list");
    if (!tool) {
      throw new Error("components_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COMPONENT_LIST));
  });

  test("components_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("components_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("components_get", COMPONENT_BASE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("components_create_or_update sends the body and serializes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(COMPONENT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("components_create_or_update", {
      ...COMPONENT_BASE,
      body: { kind: "web", location: "South Central US", properties: { Application_Type: "web" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(COMPONENT));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      kind: "web",
      location: "South Central US",
      properties: { Application_Type: "web" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("components_update_tags and components_delete handlers run the SDK methods", async () => {
    const updated = mockFetch(() => json(COMPONENT));
    const tools = createMcpTools(new OrchidClient({ fetch: updated.fetch }));
    const updateTool = tools.find((entry) => entry.name === "components_update_tags");
    if (!updateTool) {
      throw new Error("components_update_tags tool missing");
    }
    const updateResult = await updateTool.handler({ ...COMPONENT_BASE, body: { tags: { a: "b" } } });
    expect(updateResult.isError).toBeUndefined();
    expect(updated.calls[0]?.method).toBe("PATCH");

    const deleted = mockFetch(() => new Response(null, { status: 204 }));
    const deleteTool = createMcpTools(new OrchidClient({ fetch: deleted.fetch })).find(
      (entry) => entry.name === "components_delete"
    );
    if (!deleteTool) {
      throw new Error("components_delete tool missing");
    }
    const deleteResult = await deleteTool.handler(COMPONENT_BASE);
    expect(deleteResult.isError).toBeUndefined();
    expect(deleteResult.content[0]?.text).toBe("null");
    expect(deleted.calls[0]?.method).toBe("DELETE");
  });

  test("purge tools validate their bodies and call the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ operationId: "op-1" }, 202) : json({ status: "pending" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("components_purge", {
      ...COMPONENT_BASE,
      body: { table: "requests" },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const purge = await server.callTool("components_purge", {
      ...COMPONENT_BASE,
      body: { table: "requests", filters: [{ column: "client_IP", operator: "==", value: "1.2.3.4" }] },
    });
    expect(purge.isError).toBeUndefined();
    expect(purge.content[0]?.text).toBe(JSON.stringify({ operationId: "op-1" }));

    const status = await server.callTool("components_get_purge_status", {
      ...COMPONENT_BASE,
      purgeId: "op-1",
    });
    expect(status.isError).toBeUndefined();
    expect(status.content[0]?.text).toBe(JSON.stringify({ status: "pending" }));
    expect(calls).toHaveLength(2);
  });
});
