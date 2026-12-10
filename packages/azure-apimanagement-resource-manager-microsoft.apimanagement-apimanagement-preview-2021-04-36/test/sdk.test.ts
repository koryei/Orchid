import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  resolvePath,
  type ApiManagementServiceResource,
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE = "apim-orchid";

const developerService: ApiManagementServiceResource = {
  location: "westeurope",
  sku: { name: "Developer", capacity: 1 },
  properties: { publisherEmail: "a@example.com", publisherName: "Orchid" },
};

const premiumService: ApiManagementServiceResource = {
  location: "westeurope",
  sku: { name: "Premium", capacity: 2 },
  properties: { publisherEmail: "a@example.com", publisherName: "Orchid" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(14);
  });

  test("resolvePath fills and encodes placeholders", () => {
    expect(resolvePath("/a/{x}/b/{y}", { x: "one", y: 2 })).toBe("/a/one/b/2");
    expect(() => resolvePath("/a/{x}", {})).toThrow("Missing path parameter: x");
    expect(() => resolvePath("/a/{x}", { x: "../escape" })).toThrow("Unsafe path parameter");
  });
});

describe("OrchidClient", () => {
  test("listOperations performs a GET with the api-version query parameter", async () => {
    const payload = { value: [{ name: "Microsoft.ApiManagement/service/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/providers/Microsoft.ApiManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getService builds the ARM resource path from client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(developerService));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.getService(RESOURCE_GROUP, SERVICE);
    expect(result).toEqual(developerService);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}`
    );
  });

  test("checkNameAvailability posts a JSON body and returns availability", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.checkNameAvailability({ name: "apim-orchid" });
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "apim-orchid" });
  });

  test("createOrUpdateService sends a PUT body and deleteService resolves empty responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(premiumService, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const created = await client.createOrUpdateService(RESOURCE_GROUP, SERVICE, premiumService);
    expect(created.sku.capacity).toBe(2);
    await expect(client.deleteService(RESOURCE_GROUP, SERVICE)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("send dispatches by method and path template", async () => {
    const { fetch, calls } = mockFetch(() => json({ redirectUri: "https://portal.example/token" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.send<{ redirectUri: string }>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
      { pathParams: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE } }
    );
    expect(result.redirectUri).toBe("https://portal.example/token");
    expect(calls[0]?.url).toContain(`/service/${SERVICE}/getssotoken`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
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

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations()).rejects.toThrow("Malformed JSON response");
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

  test("requires a subscription id and rejects unsafe origins", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getService(RESOURCE_GROUP, SERVICE)).rejects.toThrow("subscriptionId is required");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_operations_list");
    if (!tool) {
      throw new Error("api_management_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("service_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("api_management_service_get", { resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_service_get", {
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("service_list_by_resource_group returns the paged payload", async () => {
    const payload = { value: [{ name: SERVICE, location: "westeurope" }] };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("api_management_service_list_by_resource_group", {
      resourceGroupName: RESOURCE_GROUP,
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
