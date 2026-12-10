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

const TENANTS_ROOT =
  "/subscriptions/sub-1/resourcegroups/System.local/providers/Microsoft.Subscriptions.Admin/directoryTenants";

const tenantSample = {
  id: `${TENANTS_ROOT}/azurestackci07.onmicrosoft.com`,
  location: "local",
  name: "azurestackci07.onmicrosoft.com",
  properties: { tenantId: "2b3697e6-a7a2-4cdd-a3d4-f4ef6505cd4f" },
  type: "Microsoft.Subscriptions.Admin/directoryTenants",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants`,
      `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`,
      `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDirectoryTenants hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [tenantSample], nextLink: "next" }));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.listDirectoryTenants("sub-1", "System.local");
    expect(result.nextLink).toBe("next");
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TENANTS_ROOT);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getDirectoryTenant encodes the tenant segment", async () => {
    const { fetch, calls } = mockFetch(() => json(tenantSample));
    const client = createClient({ fetch });
    const tenant = await client.getDirectoryTenant({
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
      tenant: "azurestackci07.onmicrosoft.com",
    });
    expect(tenant.properties?.tenantId).toBe("2b3697e6-a7a2-4cdd-a3d4-f4ef6505cd4f");
    expect(calls[0]?.url).toBe(
      `https://adminmanagement.local.azurestack.external${TENANTS_ROOT}/azurestackci07.onmicrosoft.com?api-version=2015-11-01`
    );
  });

  test("createOrUpdateDirectoryTenant sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(tenantSample, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const body = { location: "local", properties: { tenantId: "abc" } };
    const created = await client.createOrUpdateDirectoryTenant(
      { subscriptionId: "s", resourceGroupName: "rg", tenant: "t" },
      body
    );
    expect(created.name).toBe("azurestackci07.onmicrosoft.com");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/s/resourcegroups/rg/providers/Microsoft.Subscriptions.Admin/directoryTenants/t"
    );
  });

  test("deleteDirectoryTenant resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteDirectoryTenant({ subscriptionId: "s", resourceGroupName: "rg", tenant: "t" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(tenantSample)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const tenant = await client.getDirectoryTenant({
      subscriptionId: "s",
      resourceGroupName: "rg",
      tenant: "t",
    });
    expect(tenant.name).toBe("azurestackci07.onmicrosoft.com");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDirectoryTenants("s", "rg").catch((err: unknown) => err);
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
    await expect(client.listDirectoryTenants("s", "rg")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDirectoryTenants("s", "rg")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listDirectoryTenants("s", "rg", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and drops empty query values", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/directoryTenants")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl("/x", { a: "1", b: undefined, c: "", d: null, e: 2 });
    expect(url.searchParams.get("a")).toBe("1");
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.searchParams.has("c")).toBe(false);
    expect(url.searchParams.has("d")).toBe(false);
    expect(url.searchParams.get("e")).toBe("2");
    expect(url.origin).toBe("https://example.test");
  });

  test("rejects CRLF header injection and empty path parameters", async () => {
    const { fetch } = mockFetch(() => json(tenantSample));
    const injecting = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" } });
    await expect(injecting.listDirectoryTenants("s", "rg")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const client = new OrchidClient({ fetch });
    await expect(client.listDirectoryTenants("", "rg")).rejects.toThrow("must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`,
      `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`,
      `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("directory_tenants_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [tenantSample] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "directory_tenants_list");
    if (!tool) {
      throw new Error("directory_tenants_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "s", resourceGroupName: "rg" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("directory_tenants_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("directory_tenants_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("directory_tenants_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      tenant: "t",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("directory_tenants_create_or_update and delete handlers round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(tenantSample)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("directory_tenants_create_or_update", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      tenant: "t",
      body: { location: "local", properties: { tenantId: "abc" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("azurestackci07.onmicrosoft.com");
    const deleted = await server.callTool("directory_tenants_delete", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      tenant: "t",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
