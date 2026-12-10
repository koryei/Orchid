import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface MockOptions {
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response;
}

function mockFetch(options: MockOptions): { fetch: FetchLike; calls: Recorded[] } {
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
    return options.handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "sub-0001";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE = "apim-orchid";
const NAMED_VALUE = "kv-secret";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain("HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/refreshSecret");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("NamedValue_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("namedValueListByService builds the resource path with api-version and filters", async () => {
    const { fetch, calls } = mockFetch({
      handler: () => json({ value: [{ name: NAMED_VALUE }], count: 1 }),
    });
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const page = await client.namedValueListByService({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      $filter: "displayName eq 'kv-secret'",
      $top: 10,
    });
    expect(page.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/namedValues`
    );
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'kv-secret'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("namedValueGet forwards the bearer token and returns the entity", async () => {
    const entity = { name: NAMED_VALUE, properties: { displayName: "kv-secret", secret: true } };
    const { fetch, calls } = mockFetch({ handler: () => json(entity) });
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      auth: async () => "Bearer token-value",
    });
    const result = await client.namedValueGet({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
    });
    expect(result.name).toBe(NAMED_VALUE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("namedValueGetEntityTag issues a HEAD request and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch({
      handler: () => new Response(null, { status: 200, headers: { ETag: '"abc123"' } }),
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const headers = await client.namedValueGetEntityTag({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
    });
    expect(headers.get("ETag")).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("namedValueCreateOrUpdate sends the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ name: NAMED_VALUE }, 201) });
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const created = await client.namedValueCreateOrUpdate({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
      ifMatch: '"etag-1"',
      body: { properties: { displayName: "kv-secret", value: "s3cr3t", secret: true } },
    });
    expect(created.name).toBe(NAMED_VALUE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "kv-secret", value: "s3cr3t", secret: true },
    });
  });

  test("namedValueUpdate uses PATCH and namedValueDelete resolves on 204", async () => {
    const { fetch, calls } = mockFetch({
      handler: (_url, init) =>
        init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: NAMED_VALUE }),
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const updated = await client.namedValueUpdate({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
      ifMatch: '"etag-2"',
      body: { properties: { tags: ["prod"] } },
    });
    expect(updated.name).toBe(NAMED_VALUE);
    await client.namedValueDelete({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
      ifMatch: '"etag-3"',
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("namedValueListValue and namedValueRefreshSecret hit the POST sub-resources", async () => {
    const { fetch, calls } = mockFetch({
      handler: (url) =>
        url.pathname.endsWith("/listValue")
          ? json({ value: "s3cr3t" })
          : json({ name: NAMED_VALUE }, 202),
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const secret = await client.namedValueListValue({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
    });
    expect(secret.value).toBe("s3cr3t");
    await client.namedValueRefreshSecret({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
    });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listValue")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/refreshSecret")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch({
      handler: (_url, _init, call) =>
        call === 1
          ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
          : json({ value: [] }),
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });
    await expect(
      client.namedValueListByService({ resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ message: "down" }, 503) });
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client
      .namedValueGet({
        resourceGroupName: RESOURCE_GROUP,
        serviceName: SERVICE,
        namedValueId: NAMED_VALUE,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch({ handler: () => json({ message: "forbidden" }, 403) });
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(
      client.namedValueGet({
        resourceGroupName: RESOURCE_GROUP,
        serviceName: SERVICE,
        namedValueId: NAMED_VALUE,
      })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects path traversal and cross-origin base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/namedValues", {
        subscriptionId: "../../etc/passwd",
      })
    ).toThrow("Unsafe path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() =>
      insecure.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUBSCRIPTION })
    ).toThrow("Unsupported protocol");
  });

  test("requires a subscription id before building a request", async () => {
    const client = new OrchidClient({ fetch: mockFetch({ handler: () => json({}) }).fetch });
    await expect(
      client.namedValueListByService({ resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE })
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("named_value_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch({ handler: () => json({ name: NAMED_VALUE }) });
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "named_value_get");
    if (!tool) {
      throw new Error("named_value_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: NAMED_VALUE });
  });

  test("named_value_get_entity_tag handler renders response headers", async () => {
    const { fetch } = mockFetch({
      handler: () => new Response(null, { status: 200, headers: { ETag: '"tag-9"' } }),
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("named_value_get_entity_tag", {
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").etag).toBe('"tag-9"');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch({ handler: () => json({ message: "forbidden" }, 403) });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("named_value_get", { resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("named_value_get", {
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("named_value_delete handler returns a confirmation and unknown tools fail", async () => {
    const { fetch } = mockFetch({ handler: () => new Response(null, { status: 204 }) });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const deleted = await server.callTool("named_value_delete", {
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      namedValueId: NAMED_VALUE,
      ifMatch: '"etag-4"',
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
