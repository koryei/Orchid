import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotCentralClient,
  SDK_ENDPOINTS,
  createClient,
  type App,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "resRg";
const APP_NAME = "myIoTCentralApp";
const APP_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.IoTCentral/IoTApps/${APP_NAME}`;

const sampleApp: App = {
  id: APP_PATH,
  location: "westus",
  name: APP_NAME,
  type: "Microsoft.IoTCentral/IoTApps",
  properties: {
    applicationId: "6ebd8fd3-6e34-419e-908f-9be61ec6f6d6",
    displayName: "My IoT Central App",
    subdomain: "my-iot-central-app",
    template: "iotc-default@1.0.0",
  },
  sku: { name: "F1" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.IoTCentral/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IotCentralClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ name: "Microsoft.IoTCentral/IoTApps/read", display: { provider: "Microsoft IoT Central" } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IotCentralClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.IoTCentral/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-07-01-privatepreview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("lists applications by subscription and by resource group", async () => {
    const listPayload = { value: [sampleApp] };
    const { fetch, calls } = mockFetch(() => json(listPayload));
    const client = createClient({ fetch });

    const bySubscription = await client.listAppsBySubscription(SUBSCRIPTION);
    expect(bySubscription).toEqual(listPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.IoTCentral/IoTApps`
    );

    const byGroup = await client.listAppsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(byGroup).toEqual(listPayload);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.IoTCentral/IoTApps`
    );
  });

  test("checkNameAvailability posts the name payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new IotCentralClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, { name: APP_NAME });
    expect(result).toEqual({ nameAvailable: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: APP_NAME });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.IoTCentral/checkNameAvailability`
    );
  });

  test("getApp, createOrUpdateApp and updateApp use the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleApp));
    const client = new IotCentralClient({ fetch });
    const params = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, resourceName: APP_NAME };

    await expect(client.getApp(params)).resolves.toEqual(sampleApp);
    expect(calls[0]?.method).toBe("GET");

    await client.createOrUpdateApp(params, sampleApp);
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(sampleApp);

    await client.updateApp(params, { properties: { displayName: "Renamed" } });
    expect(calls[2]?.method).toBe("PATCH");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { displayName: "Renamed" } });

    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(APP_PATH);
    }
  });

  test("deleteApp resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IotCentralClient({ fetch });
    await expect(
      client.deleteApp({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, resourceName: APP_NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(APP_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [sampleApp] })
    );
    const client = new IotCentralClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAppsBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [sampleApp] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new IotCentralClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new IotCentralClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getApp({ subscriptionId: SUBSCRIPTION, resourceGroupName: "..", resourceName: APP_NAME })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new IotCentralClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new IotCentralClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new IotCentralClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("apps_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new IotCentralClient({ fetch }));
    const invalid = await server.callTool("apps_get", { subscriptionId: SUBSCRIPTION, resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("apps_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: APP_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("apps_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleApp));
    const server = createMcpServer(new IotCentralClient({ fetch }));
    const result = await server.callTool("apps_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: APP_NAME,
      body: sampleApp,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleApp);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
