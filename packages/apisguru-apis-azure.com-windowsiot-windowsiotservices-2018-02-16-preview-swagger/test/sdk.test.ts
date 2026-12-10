import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DeviceService,
  type DeviceServiceDescriptionListResult,
  type FetchLike,
  type OperationListResult,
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

const SUBSCRIPTION_ID = "27de630f-e1ee-42de-8849-90def4986454";
const RESOURCE_GROUP = "res9407";
const DEVICE_NAME = "service8596";

const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.WindowsIoT/Services/read",
      display: {
        provider: "Windows IoT",
        resource: "Windows IoT Services",
        operation: "List/Get Windows IoT Subscription(s)",
        description: "Returns the list of Windows IoT Services.",
      },
    },
  ],
};

const SERVICE: DeviceService = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.WindowsIoT/Services/${DEVICE_NAME}`,
  name: DEVICE_NAME,
  type: "Microsoft.WindowsIoT/Services",
  location: "westus",
  etag: "etag-value",
  properties: {
    adminDomainName: "d.e.f",
    billingDomainName: "a.b.c",
    notes: "blah",
    quantity: 1000000,
    startDate: "2018-01-01T12:00:00Z",
  },
};

const SERVICE_LIST: DeviceServiceDescriptionListResult = {
  value: [SERVICE],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.WindowsIoT/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/deviceServices",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList targets the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.WindowsIoT/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-16-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("servicesCheckDeviceServiceNameAvailability posts the name body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesCheckDeviceServiceNameAvailability({
      subscriptionId: SUBSCRIPTION_ID,
      body: { name: "service1125" },
    });
    expect(result.nameAvailable).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "service1125" });
  });

  test("servicesList and servicesListByResourceGroup build the ARM collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = createClient({ fetch });
    const all = await client.servicesList({ subscriptionId: SUBSCRIPTION_ID });
    const grouped = await client.servicesListByResourceGroup({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(all.nextLink).toBe("https://management.azure.com/next");
    expect(grouped.value?.[0]?.name).toBe(DEVICE_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.WindowsIoT/deviceServices`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.WindowsIoT/deviceServices`
    );
  });

  test("servicesGet encodes path segments and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesGet({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "res group/1",
      deviceName: DEVICE_NAME,
      ifMatch: "etag-1",
    });
    expect(result.etag).toBe("etag-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/res%20group%2F1/providers/Microsoft.WindowsIoT/deviceServices/${DEVICE_NAME}`
    );
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("servicesCreateOrUpdate and servicesUpdate send JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({ fetch });
    const body: DeviceService = { location: "westus", properties: { notes: "blah" } };
    await client.servicesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: DEVICE_NAME,
      body,
    });
    await client.servicesUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: DEVICE_NAME,
      ifMatch: "etag-1",
      body,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("servicesDelete tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesDelete({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: DEVICE_NAME,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(SERVICE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesList({ subscriptionId: SUBSCRIPTION_ID })).resolves.toEqual(SERVICE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.servicesGet({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        deviceName: DEVICE_NAME,
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.WindowsIoT/operations")).toThrow(
      "Unsupported protocol"
    );
    await expect(client.servicesList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "a\r\nX-Evil: 1", maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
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
    expect(keys).toHaveLength(8);
    expect(keys).toContain("GET /providers/Microsoft.WindowsIoT/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("services_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("services_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("services_get", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: DEVICE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("services_check_device_service_name_availability runs and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("services_check_device_service_name_availability", {
      subscriptionId: SUBSCRIPTION_ID,
      body: { name: "service1125" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({
      nameAvailable: false,
      reason: "AlreadyExists",
    });
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("services_delete handler serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "services_delete");
    if (!tool) {
      throw new Error("services_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      deviceName: DEVICE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
