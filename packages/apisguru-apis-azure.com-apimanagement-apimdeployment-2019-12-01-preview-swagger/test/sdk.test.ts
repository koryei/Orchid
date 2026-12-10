import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiManagementServiceResource,
  type FetchLike,
  type ResourceSkuResults,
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

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

const SAMPLE_SERVICE: ApiManagementServiceResource = {
  id: SERVICE_PATH,
  name: "apimService1",
  type: "Microsoft.ApiManagement/service",
  location: "West US",
  sku: { name: "Developer", capacity: 1 },
  properties: { publisherEmail: "pub@contoso.com", publisherName: "contoso" },
};

const SAMPLE_SKU_RESULTS: ResourceSkuResults = {
  value: [
    {
      resourceType: "Microsoft.ApiManagement/service",
      sku: { name: "Developer" },
      capacity: { default: 1, maximum: 1, minimum: 1, scaleType: "none" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers all 13 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /providers/Microsoft.ApiManagement/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service"
    );
    expect(keys).toContain(`DELETE ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`PUT ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/applynetworkconfigurationupdates`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/backup`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/getssotoken`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/restore`);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}/skus`);
    expect(new Set(keys).size).toBe(13);
  });
});

describe("OrchidClient", () => {
  test("serviceGet builds the template path and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const service = await client.serviceGet({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(service).toEqual(SAMPLE_SERVICE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("serviceSkusListAvailable returns the SKU page", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SKU_RESULTS));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.serviceSkusListAvailable({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(result).toEqual(SAMPLE_SKU_RESULTS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/skus`);
  });

  test("serviceCreateOrUpdate sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.serviceCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      body: SAMPLE_SERVICE,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SAMPLE_SERVICE);
  });

  test("serviceUpdate uses PATCH and forwards the update body", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.serviceUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      body: { properties: { publisherName: "Contoso Vnext" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { publisherName: "Contoso Vnext" },
    });
  });

  test("serviceCheckNameAvailability posts to the subscription-scoped path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nameAvailable: true, reason: "Valid", message: "" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.serviceCheckNameAvailability({ body: { name: "apimService1" } });
    expect(result.nameAvailable).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ApiManagement/checkNameAvailability"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "apimService1" });
  });

  test("operationsList and serviceList hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json({ value: [] }) : json({ value: [SAMPLE_SERVICE] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const operations = await client.operationsList();
    const services = await client.serviceList();
    expect(operations.value).toEqual([]);
    expect(services.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ApiManagement/operations");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ApiManagement/service"
    );
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/", subscriptionId: "s/1" });
    await client.serviceGet({ resourceGroupName: "rg one", serviceName: "svc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/service/svc")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_SERVICE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const service = await client.serviceGet({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(service).toEqual(SAMPLE_SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .serviceGet({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.serviceGet({ resourceGroupName: "rg1", serviceName: "svc" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.serviceGet({ resourceGroupName: "rg1", serviceName: "svc" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.serviceGet({ resourceGroupName: "rg1", serviceName: "svc" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/providers/Microsoft.ApiManagement/operations")).toThrow(
      "Unsupported protocol"
    );

    const { fetch } = mockFetch(() => json(SAMPLE_SERVICE));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.serviceGet({ resourceGroupName: "rg1", serviceName: "svc" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("service_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "api_management_service_get");
    if (!tool) {
      throw new Error("api_management_service_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_SERVICE);
  });

  test("skus handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("api_management_service_skus_list_available", {
      resourceGroupName: "",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_service_skus_list_available", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("operations_list handler returns the operation page", async () => {
    const page = { value: [{ name: "Microsoft.ApiManagement/service/read", origin: "user" }] };
    const { fetch, calls } = mockFetch(() => json(page));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("api_management_operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(page);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ApiManagement/operations");
  });

  test("backup handler rejects a body that violates the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "api_management_service_backup");
    if (!tool) {
      throw new Error("api_management_service_backup tool missing");
    }
    const rejected = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      body: { storageAccount: "sa" },
    });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      body: { storageAccount: "sa", accessKey: "k", containerName: "c", backupName: "b" },
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/backup`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
