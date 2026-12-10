import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "1639790a-76a2-4ac4-98d9-8562f5dfcb4d";
const RG = "sva-tt-WUS";
const NAME = "zdomain.zforest.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.AAD/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with the api-version", async () => {
    const payload = { value: [{ name: "Microsoft.AAD/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.AAD/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listDomainServices encodes the subscription path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listDomainServices({ subscriptionId: SUB, apiVersion: "2017-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AAD/domainServices`);
    expect(url.searchParams.get("api-version")).toBe("2017-01-01");
  });

  test("listDomainServicesByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NAME }], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listDomainServicesByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AAD/domainServices`
    );
  });

  test("getDomainService returns the resource JSON", async () => {
    const resource = { name: NAME, location: "westus", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(resource));
    const client = new OrchidClient({ fetch });
    const result = await client.getDomainService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainServiceName: NAME,
    });
    expect(result).toEqual(resource);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AAD/domainServices/${encodeURIComponent(NAME)}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("deleteDomainService resolves on a 202 and sends no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteDomainService({
        subscriptionId: SUB,
        resourceGroupName: RG,
        domainServiceName: NAME,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("updateDomainService PATCHes the JSON body", async () => {
    const body = { properties: { filteredSync: "Enabled" as const } };
    const { fetch, calls } = mockFetch(() => json({ name: NAME, properties: { filteredSync: "Enabled" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateDomainService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainServiceName: NAME,
      body,
    });
    expect(result.name).toBe(NAME);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdateDomainService PUTs the body and accepts 201", async () => {
    const body = { location: "westus", properties: { domainName: NAME } };
    const { fetch, calls } = mockFetch(() => json({ name: NAME, location: "westus" }, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.createOrUpdateDomainService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainServiceName: NAME,
      body,
    });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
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
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.AAD/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(httpClient.buildUrl("/x").origin).toBe("https://management.azure.com");
  });

  test("rejects empty path parameters before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listDomainServices({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    await expect(
      client.getDomainService({ subscriptionId: SUB, resourceGroupName: "", domainServiceName: NAME })
    ).rejects.toThrow("Missing required path parameter: resourceGroupName");
    await expect(
      client.deleteDomainService({ subscriptionId: SUB, resourceGroupName: RG, domainServiceName: "" })
    ).rejects.toThrow("Missing required path parameter: domainServiceName");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.AAD/register/action" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.AAD/register/action"}]}');
  });

  test("get_domain_service handler validates input and forwards path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NAME }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_domain_service", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_domain_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainServiceName: NAME,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(`{"name":"${NAME}"}`);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain(encodeURIComponent(NAME));
  });

  test("create_or_update_domain_service reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("create_or_update_domain_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainServiceName: NAME,
      body: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete_domain_service returns a confirmation and rejects invalid resource groups", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("delete_domain_service", {
      subscriptionId: SUB,
      resourceGroupName: "bad/group",
      domainServiceName: NAME,
    });
    expect(bad.isError).toBe(true);
    const ok = await server.callTool("delete_domain_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainServiceName: NAME,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(`Deleted ${NAME}`);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("update_domain_service sends the PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NAME }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_domain_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainServiceName: NAME,
      body: { properties: { notificationSettings: { notifyGlobalAdmins: "Enabled" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { notificationSettings: { notifyGlobalAdmins: "Enabled" } },
    });
  });

  test("list_domain_services_by_resource_group handler returns the list payload", async () => {
    const payload = { value: [{ name: NAME }], nextLink: "https://next" };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_domain_services_by_resource_group", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
