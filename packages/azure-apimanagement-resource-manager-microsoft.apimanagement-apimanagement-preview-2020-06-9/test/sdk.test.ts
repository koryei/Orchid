import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const apiPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/templates";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates`,
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("listTemplates expands path params, query filters and the bearer token", async () => {
    const collection = { value: [{ name: "template1", properties: { subject: "Hi" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new ApiManagementClient({ fetch, accessToken: "token-1" });
    const result = await client.listTemplates({ ...scope, filter: "name eq 'template1'", top: 5, skip: 1 });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(apiPath);
    expect(url.searchParams.get("$filter")).toBe("name eq 'template1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTemplate reads a single template and encodes the template name", async () => {
    const contract = { id: "t1", name: "template1", properties: { subject: "Welcome" } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.getTemplate({ ...scope, templateName: "template 1" });
    expect(result).toEqual(contract);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${apiPath}/template%201`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getTemplateEntityTag issues a HEAD request and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"etag-123\"" } })
    );
    const client = new ApiManagementClient({ fetch });
    const etag = await client.getTemplateEntityTag({ ...scope, templateName: "template1" });
    expect(etag).toBe("\"etag-123\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateTemplate sends the JSON body and the optional If-Match header", async () => {
    const contract = { name: "template1", properties: { subject: "Updated" } };
    const { fetch, calls } = mockFetch(() => json(contract, 201));
    const client = new ApiManagementClient({ fetch });
    const body = { properties: { subject: "Updated", title: "Title" } };
    await client.createOrUpdateTemplate({ ...scope, templateName: "template1", body, ifMatch: "\"etag-1\"" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTemplate requires If-Match and deleteTemplate resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "template1" }) : new Response(null, { status: 204 })
    );
    const client = new ApiManagementClient({ fetch });
    await client.updateTemplate({
      ...scope,
      templateName: "template1",
      ifMatch: "\"etag-1\"",
      body: { properties: { subject: "Patched" } },
    });
    await expect(
      client.deleteTemplate({ ...scope, templateName: "template1", ifMatch: "\"etag-1\"" })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTemplates(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTemplate({ ...scope, templateName: "template1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });
    await expect(client.listTemplates(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });
    await expect(client.listTemplates(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTemplates(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/templates")).toThrow("Unsupported protocol");
    const injected = new ApiManagementClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nb" },
    });
    await expect(injected.listTemplates(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "template1" }] }));
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "email_template_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"template1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "forbidden" }, 403));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const invalid = await server.callTool("email_template_update", {
      ...scope,
      templateName: "template1",
      body: { properties: { subject: "x" } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("email_template_get", { ...scope, templateName: "template1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("delete handler returns ok and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const result = await server.callTool("email_template_delete", {
      ...scope,
      templateName: "template1",
      ifMatch: "\"etag-1\"",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
