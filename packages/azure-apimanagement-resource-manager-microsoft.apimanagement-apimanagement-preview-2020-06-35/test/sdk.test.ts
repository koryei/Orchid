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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers all 14 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("GET /providers/Microsoft.ApiManagement/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ApiManagement/service/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ApiManagementClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ApiManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getService expands path params, encodes them and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus", sku: { name: "Developer", capacity: 1 }, properties: {} }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION, accessToken: "token-123" });
    const service = await client.getService({ resourceGroupName: "rg one", serviceName: "apim/demo" });
    expect(service.location).toBe("westus");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/apim%2Fdemo`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus" }, 201));
    const client = new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.createOrUpdate(
      { resourceGroupName: "rg", serviceName: "svc" },
      { location: "westus", sku: { name: "Developer", capacity: 1 } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Developer", capacity: 1 },
    });
  });

  test("update uses PATCH and deleteService tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ location: "westus" }) : new Response(null, { status: 204 })
    );
    const client = new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    const params = { resourceGroupName: "rg", serviceName: "svc" };
    await client.update(params, { tags: { env: "test" } });
    const deleted = await client.deleteService(params);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("listByResourceGroup and listServices target the collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listByResourceGroup({ resourceGroupName: "rg" });
    await client.listServices();
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg/providers/Microsoft.ApiManagement/service`,
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/service`,
    ]);
  });

  test("listAvailableServiceSkus and getSsoToken use their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ sku: { name: "Developer" } }] }) : json({ redirectUri: "https://portal.test" })
    );
    const client = new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    const params = { resourceGroupName: "rg", serviceName: "svc" };
    const skus = await client.listAvailableServiceSkus(params);
    expect(skus.value).toHaveLength(1);
    const sso = await client.getSsoToken(params);
    expect(sso.redirectUri).toBe("https://portal.test");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]?.endsWith("/service/svc/skus")).toBe(true);
    expect(paths[1]?.endsWith("/service/svc/getssotoken")).toBe(true);
    expect(calls[1]?.method).toBe("POST");
  });

  test("checkNameAvailability posts the candidate name and parses the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.checkNameAvailability({ name: "orchid-apim" });
    expect(result.reason).toBe("AlreadyExists");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "orchid-apim" });
  });

  test("getDomainOwnershipIdentifier, backup, restore and applyNetworkConfigurationUpdates are exercised", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("getDomainOwnershipIdentifier")
        ? json({ domainOwnershipIdentifier: "abc" })
        : json({ location: "westus" }, 202)
    );
    const client = new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION });
    const params = { resourceGroupName: "rg", serviceName: "svc" };
    const ownership = await client.getDomainOwnershipIdentifier();
    expect(ownership.domainOwnershipIdentifier).toBe("abc");
    await client.backup(params, { storageAccount: "acct" });
    await client.restore(params, { storageAccount: "acct" });
    await client.applyNetworkConfigurationUpdates(params, { location: "westus" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
  });

  test("retries 429 honouring Retry-After and 503 before failing", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      if (call === 2) {
        return json({ message: "unavailable" }, 503);
      }
      return json({ value: [] });
    });
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 502));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ error: { code: "BadRequest" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("guards against missing path params, missing subscription and cross-origin bases", () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ApiManagement/operations")).toThrow("Unsupported protocol");
    expect(() => client.expandPath("/a/{missing}")).toThrow("Missing path parameter: missing");
    expect(() =>
      new ApiManagementClient().getService({ resourceGroupName: "rg", serviceName: "svc" })
    ).toThrow("Missing subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new ApiManagementClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("get_service handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("get_service", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_service", { resourceGroupName: "rg", serviceName: "svc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutating tool handlers forward bodies to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus" }));
    const server = createMcpServer(new ApiManagementClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("create_or_update_service", {
      resourceGroupName: "rg",
      serviceName: "svc",
      body: { location: "westus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new ApiManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-35"
    );
  });
});
