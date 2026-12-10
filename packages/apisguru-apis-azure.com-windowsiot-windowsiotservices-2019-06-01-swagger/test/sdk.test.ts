import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DeviceService,
  type DeviceServiceNameAvailabilityInfo,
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
    const headers = new Headers(init?.headers);
    const body =
      typeof init?.body === "string"
        ? init.body
        : init?.body instanceof Uint8Array
          ? new TextDecoder().decode(init.body)
          : undefined;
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

const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.WindowsIoT/Services/write",
      display: { provider: "Windows IoT", resource: "Windows IoT Services", operation: "Create" },
    },
  ],
};

const DEVICE_SERVICE: DeviceService = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.WindowsIoT/Services/service8596",
  location: "westus",
  name: "service8596",
  type: "Microsoft.WindowsIoT/Services",
  properties: {
    adminDomainName: "d.e.f",
    billingDomainName: "a.b.c",
    notes: "blah",
    quantity: 1_000_000,
    startDate: "2018-01-01T12:00:00000Z",
  },
};

const NAME_INFO: DeviceServiceNameAvailabilityInfo = { nameAvailable: true };

const DEVICE_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.WindowsIoT/deviceServices/service8596";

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
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.WindowsIoT/Services/write");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.WindowsIoT/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkDeviceServiceNameAvailability posts the body and encodes the subscription", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_INFO));
    const client = createClient({ fetch });
    const result = await client.checkDeviceServiceNameAvailability({
      subscriptionId: "sub id",
      body: { name: "service1125" },
    });
    expect(result).toEqual(NAME_INFO);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "service1125" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability"
    );
  });

  test("servicesList and servicesListByResourceGroup build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [DEVICE_SERVICE] }));
    const client = new OrchidClient({ fetch });
    await client.servicesList({ subscriptionId: "sub" });
    await client.servicesListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.WindowsIoT/deviceServices"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.WindowsIoT/deviceServices"
    );
  });

  test("servicesGet sends the bearer token and interpolates path params", async () => {
    const { fetch, calls } = mockFetch(() => json(DEVICE_SERVICE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.servicesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
    });
    expect(result.name).toBe("service8596");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEVICE_PATH);
  });

  test("servicesCreateOrUpdate issues PUT with If-Match and the properties body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEVICE_SERVICE));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
      ifMatch: 'W/"etag"',
      body: { notes: "blah", quantity: 10 },
    });
    expect(result.properties?.notes).toBe("blah");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('W/"etag"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ notes: "blah", quantity: 10 });
  });

  test("servicesUpdate issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(DEVICE_SERVICE));
    const client = new OrchidClient({ fetch });
    await client.servicesUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
      body: { adminDomainName: "d.e.f" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEVICE_PATH);
  });

  test("servicesDelete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DEVICE_SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.servicesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
    });
    expect(result.name).toBe("service8596");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.servicesGet({ subscriptionId: "", resourceGroupName: "rg", deviceName: "d" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", accessToken: "a\r\nb" });
    expect(() => client.buildUrl("/providers/Microsoft.WindowsIoT/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient({ baseUrl: "https://example.test", accessToken: "a\r\nb" });
    expect(httpClient.buildUrl("/providers/Microsoft.WindowsIoT/operations").origin).toBe(
      "https://example.test"
    );
    return expect(
      httpClient.operationsList({}, { signal: undefined })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(keys).toContain("GET /providers/Microsoft.WindowsIoT/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability"
    );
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
    const invalid = await server.callTool("services_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("services_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("check name availability returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(NAME_INFO)).fetch }));
    const ok = await server.callTool("services_check_device_service_name_availability", {
      subscriptionId: "sub",
      body: { name: "service1125" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(NAME_INFO));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("services_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "services_delete");
    if (!tool) {
      throw new Error("services_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("services_create_or_update handler rejects an invalid properties body", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(DEVICE_SERVICE)).fetch }));
    const tool = tools.find((entry) => entry.name === "services_create_or_update");
    if (!tool) {
      throw new Error("services_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      deviceName: "service8596",
      body: { quantity: "many" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
