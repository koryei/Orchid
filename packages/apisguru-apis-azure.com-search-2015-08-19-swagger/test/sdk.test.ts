import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SearchService,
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

const service: SearchService = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearchservice",
  location: "westus",
  name: "mysearchservice",
  properties: { partitionCount: 1, replicaCount: 3, status: "running" },
  sku: { name: "standard" },
  tags: { "app-name": "My e-commerce app" },
  type: "Microsoft.Search/searchServices",
};

const pathBase =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearchservice";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain("GET /providers/Microsoft.Search/operations");
    expect(keys).toContain("PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/regenerateAdminKey/{keyKind}");
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Search/services/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Search/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-08-19");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("servicesCheckNameAvailability posts the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.servicesCheckNameAvailability(
      { subscriptionId: "subid" },
      { name: "mysearchservice", type: "searchServices" },
      { clientRequestId: "11111111-1111-1111-1111-111111111111" }
    );
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("11111111-1111-1111-1111-111111111111");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "mysearchservice", type: "searchServices" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Search/checkNameAvailability"
    );
  });

  test("servicesGet and servicesListByResourceGroup build the documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/searchServices") ? json({ value: [service] }) : json(service)
    );
    const client = new OrchidClient({ fetch });
    const got = await client.servicesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      searchServiceName: "mysearchservice",
    });
    expect(got.name).toBe("mysearchservice");
    const list = await client.servicesListByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(list.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(pathBase);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Search/searchServices"
    );
  });

  test("servicesCreateOrUpdate puts the service definition", async () => {
    const { fetch, calls } = mockFetch(() => json(service, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.servicesCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", searchServiceName: "mysearchservice" },
      service
    );
    expect(created.sku?.name).toBe("standard");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(service);
  });

  test("servicesDelete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.servicesDelete({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        searchServiceName: "mysearchservice",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("admin key and query key operations hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listAdminKeys")) return json({ primaryKey: "p", secondaryKey: "s" });
      if (url.pathname.endsWith("/listQueryKeys")) return json({ value: [{ key: "k", name: "n" }] });
      if (url.pathname.includes("/regenerateAdminKey/")) return json({ primaryKey: "p2", secondaryKey: "s" });
      if (url.pathname.includes("/createQueryKey/")) return json({ key: "new", name: "browser" });
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch });
    const scope = { subscriptionId: "subid", resourceGroupName: "rg1", searchServiceName: "mysearchservice" };
    expect((await client.adminKeysGet(scope)).primaryKey).toBe("p");
    expect((await client.queryKeysListBySearchService(scope)).value?.[0]?.key).toBe("k");
    expect((await client.adminKeysRegenerate({ ...scope, keyKind: "secondary" })).primaryKey).toBe("p2");
    expect((await client.queryKeysCreate({ ...scope, name: "browser" })).key).toBe("new");
    await client.queryKeysDelete({ ...scope, key: "k" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `${pathBase}/listAdminKeys`,
      `${pathBase}/listQueryKeys`,
      `${pathBase}/regenerateAdminKey/secondary`,
      `${pathBase}/createQueryKey/browser`,
      `${pathBase}/deleteQueryKey/k`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesListBySubscription({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON on success", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "AuthenticationFailed" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and encodes path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Search/operations")).toThrow("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => json(service));
    const safe = new OrchidClient({ fetch });
    await safe.servicesGet({ subscriptionId: "sub/../id", resourceGroupName: "rg 1", searchServiceName: "svc" });
    const path = new URL(calls[0]?.url ?? "").pathname;
    expect(path).toBe(
      "/subscriptions/sub%2F..%2Fid/resourceGroups/rg%201/providers/Microsoft.Search/searchServices/svc"
    );
    expect(() =>
      safe.buildUrl("/providers/Microsoft.Search/operations", {})
    ).not.toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-trace": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("services_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(service));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "services_get");
    if (!tool) {
      throw new Error("services_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      searchServiceName: "mysearchservice",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("mysearchservice");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthenticationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("admin_keys_regenerate", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      searchServiceName: "svc",
      keyKind: "tertiary",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("admin_keys_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      searchServiceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handlers report a success envelope and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("query_keys_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      searchServiceName: "svc",
      key: "abc",
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    expect(calls[0]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
