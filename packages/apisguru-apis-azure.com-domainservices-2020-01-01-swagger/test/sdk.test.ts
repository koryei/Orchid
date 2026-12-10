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

function sorted(keys: readonly string[]): string[] {
  return [...keys].sort();
}

const SUBSCRIPTION = "1639790a-76a2-4ac4-98d9-8562f5dfcb4d";
const RESOURCE_GROUP = "TestResourceGroup";
const DOMAIN_SERVICE = "TestDomainService.com";
const SERVICE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AAD/domainServices/${DOMAIN_SERVICE}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(sorted(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))).toEqual([
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`,
      "GET /providers/Microsoft.AAD/operations",
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices`,
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices",
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.AAD/register/action" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.AAD/register/action");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.AAD/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDomainServices substitutes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.listDomainServices(SUBSCRIPTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.AAD/domainServices`);
  });

  test("listDomainServicesByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: DOMAIN_SERVICE }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listDomainServicesByResourceGroup(SUBSCRIPTION, "rg with space");
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.AAD/domainServices`
    );
  });

  test("getDomainService sends the bearer token and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN_SERVICE, location: "West US" }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.getDomainService(SUBSCRIPTION, RESOURCE_GROUP, DOMAIN_SERVICE);
    expect(result.location).toBe("West US");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICE_PATH);
  });

  test("async token providers are awaited per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN_SERVICE }));
    let counter = 0;
    const client = new OrchidClient({
      fetch,
      token: async () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getDomainService(SUBSCRIPTION, RESOURCE_GROUP, DOMAIN_SERVICE);
    await client.getDomainService(SUBSCRIPTION, RESOURCE_GROUP, DOMAIN_SERVICE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("createOrUpdateDomainService PUTs a JSON body", async () => {
    const body = { location: "West US", properties: { domainName: DOMAIN_SERVICE } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: DOMAIN_SERVICE }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateDomainService(SUBSCRIPTION, RESOURCE_GROUP, DOMAIN_SERVICE, body);
    expect(result.name).toBe(DOMAIN_SERVICE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateDomainService PATCHes the supplied resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN_SERVICE }, 202));
    const client = new OrchidClient({ fetch });
    await client.updateDomainService(SUBSCRIPTION, RESOURCE_GROUP, DOMAIN_SERVICE, { tags: { Owner: "jicha" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { Owner: "jicha" } });
  });

  test("deleteDomainService accepts an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteDomainService(SUBSCRIPTION, RESOURCE_GROUP, DOMAIN_SERVICE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICE_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects invalid path parameters and unsupported protocols", async () => {
    const client = new OrchidClient();
    await expect(client.listDomainServices("")).rejects.toThrow("Missing path parameter");
    await expect(client.getDomainService(SUBSCRIPTION, RESOURCE_GROUP, "../../etc")).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.AAD/operations")
    ).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/providers/Microsoft.AAD/operations")).not.toThrow();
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
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(sorted(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      sorted(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("domain_services_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN_SERVICE }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "domain_services_get");
    if (!tool) {
      throw new Error("domain_services_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      domainServiceName: DOMAIN_SERVICE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: DOMAIN_SERVICE });
    expect(calls).toHaveLength(1);
  });

  test("domain_services_delete handler reports deletion", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("domain_services_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      domainServiceName: DOMAIN_SERVICE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("domain_services_list_by_resource_group", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "not a valid name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("domain_services_list", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DOMAIN_SERVICE }, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("domain_services_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      domainServiceName: DOMAIN_SERVICE,
      body: { location: "West US", properties: { domainName: DOMAIN_SERVICE } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { domainName: DOMAIN_SERVICE },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
