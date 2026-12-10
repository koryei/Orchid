import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers all 14 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${SERVICE_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${SERVICE_TEMPLATE}`)).toBe(true);
    expect(keys.has("GET /providers/Microsoft.ApiManagement/operations")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("get builds the ARM URL with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "svc-1", location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "token-1" });
    const resource = await client.get("rg-1", "svc-1");
    expect(resource.name).toBe("svc-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdate sends a JSON body and supports the PATCH update", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "svc-1" }, 201));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    await client.createOrUpdate("rg-1", "svc-1", { location: "westus", sku: { name: "Developer", capacity: 1 } });
    await client.update("rg-1", "svc-1", { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Developer", capacity: 1 },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("list, checkNameAvailability and getDomainOwnershipIdentifier hit subscription-scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/checkNameAvailability")) {
        return json({ nameAvailable: true, reason: "Valid" });
      }
      if (url.pathname.endsWith("/getDomainOwnershipIdentifier")) {
        return json({ domainOwnershipIdentifier: "ident" });
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.list()).resolves.toEqual({ value: [] });
    const availability = await client.checkNameAvailability("svc-1");
    expect(availability.nameAvailable).toBe(true);
    const ownership = await client.getDomainOwnershipIdentifier();
    expect(ownership.domainOwnershipIdentifier).toBe("ident");
    expect(calls).toHaveLength(3);
    expect(calls[0]?.url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ApiManagement/service");
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "svc-1" });
  });

  test("backup, restore, skus, sso token, apply network updates and delete reach their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const backupParams = { storageAccount: "sa", containerName: "c", backupName: "b" };
    await client.backup("rg-1", "svc-1", backupParams);
    await client.restore("rg-1", "svc-1", backupParams);
    await client.listAvailableServiceSkus("rg-1", "svc-1");
    await client.getSsoToken("rg-1", "svc-1");
    await client.applyNetworkConfigurationUpdates("rg-1", "svc-1", { location: "westus" });
    await client.remove("rg-1", "svc-1");
    await client.listByResourceGroup("rg-1");
    await client.listOperations();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${SERVICE_PATH}/backup`,
      `POST ${SERVICE_PATH}/restore`,
      `GET ${SERVICE_PATH}/skus`,
      `POST ${SERVICE_PATH}/getssotoken`,
      `POST ${SERVICE_PATH}/applynetworkconfigurationupdates`,
      `DELETE ${SERVICE_PATH}`,
      "GET /subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service",
      "GET /providers/Microsoft.ApiManagement/operations",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(backupParams);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("rg-1", "svc-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "no auth" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.list()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(broken.list()).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id and blocks non-http protocols", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/providers/Microsoft.ApiManagement/operations")).not.toThrow();
    expect(client.buildUrl("/providers/Microsoft.ApiManagement/operations").protocol).toBe("https:");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.list()).toThrow("subscriptionId is required");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "svc-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "api_management_service_get");
    if (!tool) {
      throw new Error("api_management_service_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg-1", serviceName: "svc-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"svc-1"}');
  });

  test("check name availability handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "no auth" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("api_management_service_check_name_availability", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_service_check_name_availability", { name: "svc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});
