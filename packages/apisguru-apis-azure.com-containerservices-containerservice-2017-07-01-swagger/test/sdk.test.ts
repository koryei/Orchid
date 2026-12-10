import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerServiceClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  ContainerServicesCreateOrUpdateInput,
  ContainerServicesGetInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CONTAINER_SERVICE = {
  id: "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices/acs1",
  location: "location1",
  name: "acs1",
  type: "Microsoft.ContainerService/ContainerServices",
  properties: {
    orchestratorProfile: { orchestratorType: "DCOS" },
    masterProfile: { count: 1, dnsPrefix: "acs1-rg1-e240e5mgmt", vmSize: "Standard_D2_v2" },
    agentPoolProfiles: [{ count: 3, dnsPrefix: "acs1-rg1-e240e5agent", name: "agentpool0", vmSize: "Standard_D2_v2" }],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3NzaC1yc2E" }] },
    },
    provisioningState: "Succeeded",
  },
};

const CREATE_BODY = {
  location: "location1",
  properties: {
    orchestratorProfile: { orchestratorType: "DCOS" as const },
    masterProfile: { dnsPrefix: "acs1-rg1-e240e5mgmt", vmSize: "Standard_D2_v2" },
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAAB3NzaC1yc2E" }] },
    },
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
  test("SDK_ENDPOINTS covers all 5 Container Service operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices")).toBe(
      true
    );
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}"
      )
    ).toBe(true);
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
    expect(findTool("containerservice_container_services_get")?.operationId).toBe("ContainerServices_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
        { subscriptionId: "sub-1", resourceGroupName: "rg1", containerServiceName: "acs1" }
      )
    ).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices/acs1"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and injection", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ContainerServiceClient", () => {
  test("list calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONTAINER_SERVICE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("acs1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ContainerService/containerServices");
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
  });

  test("listByResourceGroup scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONTAINER_SERVICE] })]);
    const client = new ContainerServiceClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices"
    );
  });

  test("get returns a single container service", async () => {
    const mock = makeFetch([jsonResponse(CONTAINER_SERVICE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", containerServiceName: "acs1" });

    expect(result?.properties?.provisioningState).toBe("Succeeded");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices/acs1"
    );
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(CONTAINER_SERVICE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
      body: CREATE_BODY,
    });

    expect(result?.name).toBe("acs1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(CREATE_BODY));
  });

  test("delete accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", containerServiceName: "acs1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("delete accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", containerServiceName: "acs1" });

    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    await client.list({ subscriptionId: "sub-1" });

    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", containerServiceName: "acs1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("container_services_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONTAINER_SERVICE] })]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "containerservice_container_services_list"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("container_services_list_by_resource_group handler reaches the group path", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "containerservice_container_services_list_by_resource_group"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg1" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/containerServices"
    );
  });

  test("container_services_get handler returns the container service", async () => {
    const mock = makeFetch([jsonResponse(CONTAINER_SERVICE)]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "containerservice_container_services_get"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result).toEqual(CONTAINER_SERVICE);
  });

  test("container_services_create_or_update handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(CONTAINER_SERVICE, 200)]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "containerservice_container_services_create_or_update"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
      body: CREATE_BODY,
    });
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Standard_D2_v2");
  });

  test("container_services_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const entry = createTools({ fetch: mock.fetch }).find(
      (tool) => tool.name === "containerservice_container_services_delete"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      containerServiceName: "acs1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });
});

describe("Zod schemas", () => {
  test("ContainerServicesGetInput rejects unknown properties", () => {
    expect(
      ContainerServicesGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", containerServiceName: "a", extra: 1 })
        .success
    ).toBe(false);
  });

  test("ContainerServicesGetInput rejects an empty name", () => {
    expect(
      ContainerServicesGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", containerServiceName: "" })
        .success
    ).toBe(false);
  });

  test("ContainerServicesCreateOrUpdateInput requires the body", () => {
    expect(
      ContainerServicesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        containerServiceName: "acs1",
      }).success
    ).toBe(false);
    expect(
      ContainerServicesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        containerServiceName: "acs1",
        body: CREATE_BODY,
      }).success
    ).toBe(true);
  });

  test("ContainerServicesCreateOrUpdateInput rejects a body without location", () => {
    expect(
      ContainerServicesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        containerServiceName: "acs1",
        body: { properties: CREATE_BODY.properties },
      }).success
    ).toBe(false);
  });
});
