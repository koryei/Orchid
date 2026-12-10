import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HealthcareApisClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationResultsDescription,
  type ServicesDescription,
  type ServicesNameAvailabilityInfo,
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
const RESOURCE_GROUP = "rg1";
const SERVICE_NAME = "service1";
const SERVICE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HealthcareApis/services/${SERVICE_NAME}`;

const SERVICE: ServicesDescription = {
  id: SERVICE_PATH,
  name: SERVICE_NAME,
  kind: "fhir-R4",
  location: "westus2",
  properties: {
    accessPolicies: [{ objectId: "c487e7d1-3210-41a3-8ccc-e9372b78da47" }],
    provisioningState: "Creating",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.HealthcareApis/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/locations/{locationName}/operationresults/{operationResultId}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/services",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("HealthcareApisClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.HealthcareApis/services/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HealthcareApisClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.HealthcareApis/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-09-16");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("checkNameAvailability posts the JSON body to the subscription route", async () => {
    const info: ServicesNameAvailabilityInfo = {
      nameAvailable: false,
      reason: "AlreadyExists",
      message: "taken",
    };
    const { fetch, calls } = mockFetch(() => json(info));
    const client = createClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, {
      name: SERVICE_NAME,
      type: "Microsoft.HealthcareApis/services",
    });
    expect(result).toEqual(info);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.HealthcareApis/checkNameAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: SERVICE_NAME,
      type: "Microsoft.HealthcareApis/services",
    });
  });

  test("getOperationResult encodes location and operation result id", async () => {
    const payload: OperationResultsDescription = {
      id: "op-1",
      status: "Succeeded",
      startTime: "2019-09-16T00:00:00Z",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HealthcareApisClient({ fetch });
    const result = await client.getOperationResult(SUBSCRIPTION, "westus", "exampleid");
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.HealthcareApis/locations/westus/operationresults/exampleid`
    );
  });

  test("listServices and listServicesByResourceGroup hit distinct collection routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SERVICE] }));
    const client = new HealthcareApisClient({ fetch });
    const all = await client.listServices(SUBSCRIPTION);
    const scoped = await client.listServicesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(all.value).toHaveLength(1);
    expect(scoped.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.HealthcareApis/services`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HealthcareApis/services`
    );
  });

  test("getService, createOrUpdateService and updateService use the item route", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new HealthcareApisClient({ fetch });
    const fetched = await client.getService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME);
    expect(fetched).toEqual(SERVICE);
    await client.createOrUpdateService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, SERVICE);
    await client.updateService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, {
      tags: { tag1: "value1" },
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(SERVICE_PATH);
    }
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(SERVICE);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteService resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(
      client.deleteService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICE_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new HealthcareApisClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new HealthcareApisClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listServices(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new HealthcareApisClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getService(SUBSCRIPTION, "..", SERVICE_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new HealthcareApisClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new HealthcareApisClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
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
    const tools = createMcpTools(new HealthcareApisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new HealthcareApisClient({ fetch }));
    const invalid = await server.callTool("services_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: SERVICE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("services_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const server = createMcpServer(new HealthcareApisClient({ fetch }));
    const result = await server.callTool("services_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: SERVICE_NAME,
      body: SERVICE,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVICE);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
