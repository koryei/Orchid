import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EndpointHealthDataListResult,
  type FetchLike,
  type IotHubDescription,
  type IotHubDescriptionListResult,
  type JobResponse,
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

const HUB: IotHubDescription = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub",
  name: "hub",
  type: "Microsoft.Devices/IotHubs",
  location: "centraluseuap",
  etag: "AAAAAAFD6M4=",
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  properties: { hostName: "hub.azure-devices.net", provisioningState: "Succeeded", state: "Active" },
  tags: {},
};

const HUB_LIST: IotHubDescriptionListResult = { value: [HUB], nextLink: "https://next" };

const JOB: JobResponse = {
  jobId: "test",
  status: "unknown",
  type: "unknown",
  startTimeUtc: "Thu, 15 Jun 2017 19:20:58 GMT",
  endTimeUtc: "Thu, 15 Jun 2017 19:20:58 GMT",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(31);
    expect(keys).toContain("GET /providers/Microsoft.Devices/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus"
    );
    expect(new Set(keys).size).toBe(31);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Devices/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("iotHubResourceListBySubscription interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = createClient({ fetch });
    const result = await client.iotHubResourceListBySubscription({ subscriptionId: "sub id" });
    expect(result).toEqual(HUB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Devices/IotHubs");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01-preview");
  });

  test("iotHubResourceGet uses GET on the hub path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.iotHubResourceGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
      apiVersion: "2018-12-01-preview",
    });
    expect(result).toEqual(HUB);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub"
    );
  });

  test("iotHubResourceCreateOrUpdate issues PUT with a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
      ifMatch: "AAAAAAFD6M4=",
      body: HUB,
    });
    expect(result.name).toBe("hub");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("AAAAAAFD6M4=");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(HUB);
  });

  test("iotHubResourceUpdate issues PATCH with tag payload", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new OrchidClient({ fetch });
    await client.iotHubResourceUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
      body: { tags: { foo: "bar" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { foo: "bar" } });
  });

  test("iotHubResourceDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("route testing posts the body to the $testall and $testnew paths", async () => {
    const allRoutes = { routes: [{ properties: { name: "Routeid", source: "DeviceMessages" } }] };
    const { fetch, calls } = mockFetch(() => json(allRoutes));
    const client = new OrchidClient({ fetch });
    const scope = { subscriptionId: "sub", resourceGroupName: "rg", iotHubName: "hub" };
    await client.iotHubResourceTestAllRoutes({ ...scope, body: { routingSource: "DeviceMessages" } });
    await client.iotHubResourceTestRoute({
      ...scope,
      body: {
        route: { name: "r", source: "DeviceMessages", endpointNames: ["events"], isEnabled: true },
      },
    });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/routing/routes/$testall")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/routing/routes/$testnew")).toBe(true);
    expect(calls[1]?.method).toBe("POST");
  });

  test("certificate and consumer group operations build nested paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : json({ name: "cg", properties: {} })
    );
    const client = new OrchidClient({ fetch });
    await client.certificatesListByIotHub({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
    });
    await client.iotHubResourceCreateEventHubConsumerGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
      eventHubEndpointName: "events",
      name: "cg",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub/certificates"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub/eventHubEndpoints/events/ConsumerGroups/cg"
    );
    expect(calls[1]?.method).toBe("PUT");
  });

  test("iotHubResourceGetEndpointHealth parses the list result", async () => {
    const payload: EndpointHealthDataListResult = {
      value: [
        { endpointId: "id1", healthStatus: "healthy" },
        { endpointId: "id2", healthStatus: "unknown" },
      ],
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceGetEndpointHealth({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      iotHubName: "hub",
    });
    expect(result.value).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(JOB)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.iotHubResourceGetJob({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "hub",
        jobId: "test",
      })
    ).resolves.toEqual(JOB);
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
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.iotHubResourceGet({ subscriptionId: "", resourceGroupName: "rg", resourceName: "hub" })
    ).toThrow("Missing required path parameter");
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
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /providers/Microsoft.Devices/operations");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Devices/IotHubs/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("iot_hub_resource_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("iot_hub_resource_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("iot_hub_resource_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      resourceName: "hub",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("check name availability returns serialized data and unknown tools error", async () => {
    const payload = { nameAvailable: true, reason: "Invalid", message: "" };
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch })
    );
    const ok = await server.callTool("iot_hub_resource_check_name_availability", {
      subscriptionId: "sub",
      body: { name: "hub" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });

  test("certificates_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificates_delete");
    if (!tool) {
      throw new Error("certificates_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceName: "hub",
      certificateName: "cert",
      ifMatch: "AAAAAAAADGk=",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("AAAAAAAADGk=");
  });
});
