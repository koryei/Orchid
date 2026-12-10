import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "my-rg";
const SERVICE = "my-apim";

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

const target = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE,
  templateName: "applicationApprovedNotificationMessage",
};

const collection = {
  value: [{ id: "template-1", name: "applicationApprovedNotificationMessage", properties: { subject: "Hi" } }],
  count: 1,
  nextLink: "https://management.azure.com/next",
};

const contract = {
  id: "template-1",
  name: "applicationApprovedNotificationMessage",
  properties: { subject: "Approved", body: "<p>Approved</p>", isDefault: false },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(6);
  });
});

describe("OrchidClient", () => {
  test("listByService builds the ARM path with api-version and OData filters", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listByService({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      filter: "name eq 'x'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/templates`
    );
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get returns the template and exposes the ETag", async () => {
    const { fetch, calls } = mockFetch(() => json(contract, 200, { ETag: "\"abc\"" }));
    const client = createClient({ fetch });
    const detailed = await client.requestDetailed<typeof contract>("GET", "/x", {});
    expect(detailed.etag).toBe("\"abc\"");
    const template = await client.get(target);
    expect(template).toEqual(contract);
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname.endsWith(`/templates/${target.templateName}`)).toBe(true);
    expect(calls[1]?.method).toBe("GET");
  });

  test("getEntityTag issues a HEAD request and keeps the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"v1\"" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag(target);
    expect(result.status).toBe(200);
    expect(result.etag).toBe("\"v1\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdate sends a JSON body with If-Match and content type", async () => {
    const { fetch, calls } = mockFetch(() => json(contract, 200, { ETag: "\"v2\"" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.createOrUpdate(
      target,
      { properties: { subject: "Approved" } },
      { ifMatch: "*" }
    );
    expect(updated).toEqual(contract);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { subject: "Approved" } });
  });

  test("update issues PATCH and delete accepts a 204 without a body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(contract) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const patched = await client.update(target, { properties: { body: "<p>x</p>" } }, { ifMatch: "\"v2\"" });
    expect(patched).toEqual(contract);
    const deleted = await client.delete(target, { ifMatch: "\"v2\"" });
    expect(deleted.status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("\"v2\"");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(contract)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(target)).resolves.toEqual(contract);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(target).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(target)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(target)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(target, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/templates")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => httpsClient.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(client.get(target)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "email_template_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(collection);
    expect(calls).toHaveLength(1);
  });

  test("write tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("email_template_update", { ...target });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("email_template_update", {
      ...target,
      body: { properties: { subject: "x" } },
      ifMatch: "*",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get and entity tag tools reach the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: "\"v9\"" } })
        : json(contract, 200, { ETag: "\"v9\"" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("email_template_get", target);
    expect(got.isError).toBeUndefined();
    const tag = await server.callTool("email_template_get_entity_tag", target);
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ status: 200, etag: "\"v9\"" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(contract)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
