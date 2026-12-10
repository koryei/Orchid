import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceFabricApplicationClient,
  buildPath,
  createClient,
  sanitizePathParam,
  type ApplicationResource,
  type ServiceResource,
} from "../src/client.js";
import {
  ApplicationsCreateInput,
  ApplicationsListInput,
  MCP_TOOLS,
  ServicesCreateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CLUSTER = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "resRg",
  clusterName: "myCluster",
};

const APPLICATION: ApplicationResource = {
  id: "/subscriptions/sub/resourcegroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster/applications/myApp",
  location: "eastus",
  name: "myCluster",
  type: "applications",
  properties: {
    typeName: "myAppType",
    typeVersion: "1.0",
    provisioningState: "Updating",
    metrics: [{ MaximumCapacity: 3, Name: "metric1", ReservationCapacity: 1, TotalApplicationCapacity: 5 }],
  },
};

const SERVICE: ServiceResource = {
  id: "/subscriptions/sub/resourcegroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster/applications/myApp/services/myService",
  location: "eastus",
  name: "myCluster",
  type: "services",
  properties: {
    serviceKind: "Stateless",
    serviceTypeName: "myServiceType",
    provisioningState: "Updating",
    serviceLoadMetrics: [{ Name: "metric1", Weight: "Low" }],
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 19 Service Fabric application operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(19);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.ServiceFabric/operations")).toBe(true);
    expect(keys.size).toBe(19);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("servicefabric_applications_list")).toBeDefined();
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/operations", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.ServiceFabric/operations");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ServiceFabricApplicationClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.ServiceFabric/clusters/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.ServiceFabric/clusters/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-07-01-preview");
  });

  test("listApplicationTypes builds the cluster scoped path", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ location: "eastus" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listApplicationTypes(CLUSTER);

    expect(result?.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster/applicationTypes"
    );
  });

  test("createApplicationType PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse({ location: "eastus" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.createApplicationType({ ...CLUSTER, applicationTypeName: "myAppType", body: { location: "eastus" } });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ location: "eastus" }));
    expect(new URL(call?.url ?? "").pathname).toEndWith("/applicationTypes/myAppType");
  });

  test("deleteApplicationType accepts a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteApplicationType({ ...CLUSTER, applicationTypeName: "myAppType" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getApplicationTypeVersion encodes the version segment", async () => {
    const mock = makeFetch([jsonResponse({ properties: { appPackageUrl: "http://example.test/app" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getApplicationTypeVersion({
      ...CLUSTER,
      applicationTypeName: "myAppType",
      version: "1.0",
    });

    expect(result?.properties?.appPackageUrl).toBe("http://example.test/app");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/applicationTypes/myAppType/versions/1.0");
  });

  test("listApplications returns the application list", async () => {
    const mock = makeFetch([jsonResponse({ value: [APPLICATION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listApplications(CLUSTER);

    expect(result?.value?.[0]?.properties?.typeName).toBe("myAppType");
  });

  test("getApplication returns a single application", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION)]);
    const client = new ServiceFabricApplicationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getApplication({ ...CLUSTER, applicationName: "myApp" });

    expect(result?.name).toBe("myCluster");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/");
  });

  test("updateApplication issues a PATCH with the update body", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION, 202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateApplication({
      ...CLUSTER,
      applicationName: "myApp",
      body: { properties: { removeApplicationCapacity: false } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ properties: { removeApplicationCapacity: false } }));
  });

  test("createApplication PUTs and returns the resource", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION, 202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createApplication({ ...CLUSTER, applicationName: "myApp", body: APPLICATION });

    expect(result?.properties?.typeVersion).toBe("1.0");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("listServices returns the service list", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVICE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listServices({ ...CLUSTER, applicationName: "myApp" });

    expect(result?.value?.[0]?.properties?.serviceKind).toBe("Stateless");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/applications/myApp/services");
  });

  test("getService returns a single service", async () => {
    const mock = makeFetch([jsonResponse(SERVICE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getService({ ...CLUSTER, applicationName: "myApp", serviceName: "myService" });

    expect(result?.properties?.serviceKind).toBe("Stateless");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/applications/myApp/services/myService");
  });

  test("createService PUTs the service body", async () => {
    const mock = makeFetch([jsonResponse(SERVICE, 202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createService({ ...CLUSTER, applicationName: "myApp", serviceName: "myService", body: SERVICE });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("myServiceType");
  });

  test("deleteService accepts 204 No Content", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteService({ ...CLUSTER, applicationName: "myApp", serviceName: "myService" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [APPLICATION] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listApplications(CLUSTER);

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listApplications(CLUSTER)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listApplications({ subscriptionId: "", resourceGroupName: "rg", clusterName: "c" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("servicefabric_applications_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [APPLICATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "servicefabric_applications_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(CLUSTER);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("servicefabric_applications_create handler sends the application body", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION, 202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "servicefabric_applications_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...CLUSTER, applicationName: "myApp", body: APPLICATION });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("myAppType");
  });

  test("servicefabric_services_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "servicefabric_services_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...CLUSTER, applicationName: "myApp", serviceName: "myService" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("servicefabric_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "servicefabric_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });
});

describe("Zod schemas", () => {
  test("ApplicationsListInput rejects unknown properties", () => {
    expect(ApplicationsListInput.safeParse({ ...CLUSTER, unexpected: true }).success).toBe(false);
  });

  test("ApplicationsListInput rejects an empty cluster name", () => {
    expect(ApplicationsListInput.safeParse({ ...CLUSTER, clusterName: "" }).success).toBe(false);
  });

  test("ApplicationsCreateInput requires the body", () => {
    expect(ApplicationsCreateInput.safeParse({ ...CLUSTER, applicationName: "myApp" }).success).toBe(false);
    expect(
      ApplicationsCreateInput.safeParse({ ...CLUSTER, applicationName: "myApp", body: APPLICATION }).success
    ).toBe(true);
  });

  test("ServicesCreateInput requires serviceKind inside the body", () => {
    expect(
      ServicesCreateInput.safeParse({
        ...CLUSTER,
        applicationName: "myApp",
        serviceName: "myService",
        body: { properties: { serviceTypeName: "t" } },
      }).success
    ).toBe(false);
    expect(
      ServicesCreateInput.safeParse({
        ...CLUSTER,
        applicationName: "myApp",
        serviceName: "myService",
        body: SERVICE,
      }).success
    ).toBe(true);
  });
});
