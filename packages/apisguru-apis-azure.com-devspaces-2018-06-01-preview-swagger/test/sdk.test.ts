import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Controller,
  type ControllerList,
  type FetchLike,
  type ResourceProviderOperationList,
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

const CONTROLLER: Controller = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevSpaces/controllers/myController",
  location: "eastus",
  name: "myController",
  properties: {
    dataPlaneFqdn: "dataplane.azds.io",
    hostSuffix: "suffix",
    provisioningState: "Succeeded",
    targetContainerHostResourceId:
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ContainerService/managedCluster/cluster",
  },
  sku: { name: "S1", tier: "Standard" },
  tags: {},
  type: "Microsoft.DevSpaces/controllers",
};

const CONTROLLER_LIST: ControllerList = { value: [CONTROLLER] };

const OPERATIONS: ResourceProviderOperationList = {
  value: [
    {
      name: "Microsoft.DevSpaces/controllers/read",
      display: {
        description: "Gets a Dev Spaces Controller",
        operation: "Get Controller",
        provider: "Microsoft Dev Spaces",
        resource: "Controller",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping",
      "GET /providers/Microsoft.DevSpaces/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}/listConnectionDetails",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(9);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DevSpaces/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("controllersList encodes the subscription and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER_LIST));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.controllersList({ subscriptionId: "sub id" });
    expect(result).toEqual(CONTROLLER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.DevSpaces/controllers");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("controllersListByResourceGroup uses the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER_LIST));
    const client = new OrchidClient({ fetch, apiVersion: "2018-06-01-preview" });
    await client.controllersListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "my-rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/my-rg/providers/Microsoft.DevSpaces/controllers"
    );
  });

  test("controllersGet reads a single controller", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER));
    const client = new OrchidClient({ fetch });
    const result = await client.controllersGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
    });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevSpaces/controllers/myController"
    );
  });

  test("controllersCreate issues PUT with a JSON body", async () => {
    const creating: Controller = {
      ...CONTROLLER,
      properties: { ...CONTROLLER.properties, provisioningState: "Creating" },
    };
    const { fetch, calls } = mockFetch(() => json(creating, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.controllersCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
      body: { location: "eastus", sku: { name: "S1" } },
    });
    expect(result.properties?.provisioningState).toBe("Creating");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", sku: { name: "S1" } });
  });

  test("controllersUpdate issues PATCH and controllersDelete tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CONTROLLER) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.controllersUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
      body: { tags: { key: "value" } },
    });
    expect(updated.name).toBe("myController");
    const deleted = await client.controllersDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
    });
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("controllersListConnectionDetails posts to the action path", async () => {
    const payload = {
      connectionDetailsList: [
        {
          authKey: "key",
          orchestratorSpecificConnectionDetails: { instanceType: "Kubernetes", kubeConfig: "cfg" },
          workspaceStorageAccountName: "storageAccount",
          workspaceStorageSasToken: "sas",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.controllersListConnectionDetails({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
    });
    expect(result.connectionDetailsList).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevSpaces/controllers/myController/listConnectionDetails"
    );
  });

  test("containerHostMappingsGetContainerHostMapping posts the mapping body", async () => {
    const mapping = { containerHostResourceId: "/host", mappedControllerResourceId: "/controller" };
    const { fetch, calls } = mockFetch(() => json(mapping));
    const client = new OrchidClient({ fetch });
    const result = await client.containerHostMappingsGetContainerHostMapping({
      location: "eastus",
      body: { containerHostResourceId: "/host" },
    });
    expect(result.mappedControllerResourceId).toBe("/controller");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.DevSpaces/locations/eastus/checkContainerHostMapping"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ containerHostResourceId: "/host" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONTROLLER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.controllersList({ subscriptionId: "sub" })).resolves.toEqual(CONTROLLER_LIST);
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
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.controllersGet({ subscriptionId: "sub", resourceGroupName: "rg", name: "nope" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DevSpaces/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.controllersList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    const { fetch } = mockFetch(() => json(OPERATIONS));
    expect(() => crlf.buildUrl("/providers/Microsoft.DevSpaces/operations")).not.toThrow();
    expect(crlf.operationsList({}, { signal: undefined })).rejects.toThrow("Invalid CRLF");
    expect(fetch).toBeDefined();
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
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain("GET /providers/Microsoft.DevSpaces/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}/listConnectionDetails"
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

  test("controllers_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("controllers_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("controllers_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("controllers_list returns serialized data and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(CONTROLLER_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("controllers_list", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CONTROLLER_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("controllers_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "controllers_delete");
    if (!tool) {
      throw new Error("controllers_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("controllers_create rejects an invalid controller name via Zod", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "controllers_create");
    if (!tool) {
      throw new Error("controllers_create tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "-bad",
      body: { location: "eastus" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myController",
      body: { location: "eastus", sku: { name: "S1" } },
    });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
  });
});
