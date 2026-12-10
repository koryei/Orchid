import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Controller,
  type ControllerConnectionDetailsList,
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
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevSpaces/controllers/myControllerResource",
  name: "myControllerResource",
  type: "Microsoft.DevSpaces/controllers",
  location: "eastus",
  tags: {},
  properties: {
    dataPlaneFqdn: "dataplane.azds.io",
    hostSuffix: "suffix.azds.io",
    provisioningState: "Succeeded",
    targetContainerHostResourceId:
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ContainerService/managedClusters/myCluster",
  },
  sku: { name: "S1", tier: "Standard" },
};

const CONTROLLER_LIST: ControllerList = { value: [CONTROLLER] };

const CONNECTION_DETAILS: ControllerConnectionDetailsList = {
  connectionDetailsList: [
    {
      authKey: "auth",
      orchestratorSpecificConnectionDetails: { instanceType: "Kubernetes", kubeConfig: "config" },
    },
  ],
};

const TEMPLATE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers";
const RESOLVED_BASE = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevSpaces/controllers";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.DevSpaces/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers",
      `GET ${TEMPLATE_BASE}`,
      `DELETE ${TEMPLATE_BASE}/{name}`,
      `GET ${TEMPLATE_BASE}/{name}`,
      `PATCH ${TEMPLATE_BASE}/{name}`,
      `PUT ${TEMPLATE_BASE}/{name}`,
      `POST ${TEMPLATE_BASE}/{name}/listConnectionDetails`,
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping",
    ]);
    expect(keys).toHaveLength(9);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload: ResourceProviderOperationList = {
      value: [{ name: "Microsoft.DevSpaces/register/action", display: { provider: "Microsoft Dev Spaces" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DevSpaces/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("controllersList interpolates and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER_LIST));
    const client = createClient({ fetch });
    const result = await client.controllersList({ subscriptionId: "sub id" });
    expect(result).toEqual(CONTROLLER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.DevSpaces/controllers");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("controllersListByResourceGroup targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER_LIST));
    const client = new OrchidClient({ fetch });
    await client.controllersListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_BASE);
  });

  test("controllersGet sends the bearer token and resolves the controller", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.controllersGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myControllerResource",
    });
    expect(result).toEqual(CONTROLLER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_BASE}/myControllerResource`);
  });

  test("controllersCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.controllersCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myControllerResource",
      body: CONTROLLER,
    });
    expect(result.name).toBe("myControllerResource");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONTROLLER);
  });

  test("controllersUpdate issues PATCH with update parameters", async () => {
    const updated: Controller = { ...CONTROLLER, tags: { key: "value" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch });
    const result = await client.controllersUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myControllerResource",
      body: { tags: { key: "value" } },
    });
    expect(result.tags).toEqual({ key: "value" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key: "value" } });
  });

  test("controllersDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.controllersDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myControllerResource",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("controllersListConnectionDetails posts to the listConnectionDetails path", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION_DETAILS));
    const client = new OrchidClient({ fetch });
    const result = await client.controllersListConnectionDetails({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myControllerResource",
    });
    expect(result).toEqual(CONNECTION_DETAILS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${RESOLVED_BASE}/myControllerResource/listConnectionDetails`
    );
  });

  test("containerHostMappingsGetContainerHostMapping posts the mapping body", async () => {
    const mapping = { containerHostResourceId: "host-id", mappedControllerResourceId: "controller-id" };
    const { fetch, calls } = mockFetch(() => json(mapping));
    const client = new OrchidClient({ fetch });
    const result = await client.containerHostMappingsGetContainerHostMapping({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      location: "eastus",
      body: { containerHostResourceId: "host-id" },
    });
    expect(result).toEqual(mapping);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevSpaces/locations/eastus/checkContainerHostMapping"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ containerHostResourceId: "host-id" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONTROLLER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.controllersGet({ subscriptionId: "sub", resourceGroupName: "rg", name: "myControllerResource" })
    ).resolves.toEqual(CONTROLLER);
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

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.DevSpaces/operations")).toThrow("Unsupported protocol");
    const crlfClient = new OrchidClient({
      headers: { "X-Bad": "value\r\nInjected: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(crlfClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const emptyClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(emptyClient.controllersList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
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
    expect(keys).toContain("GET /providers/Microsoft.DevSpaces/operations");
    expect(keys).toContain(`PUT ${TEMPLATE_BASE}/{name}`);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = [{ name: "Microsoft.DevSpaces/controllers/read" }];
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

  test("controllers_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("controllers_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("controllers_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myControllerResource",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("controllers_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CONTROLLER_LIST)).fetch }));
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
      name: "myControllerResource",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("controllers_create handler rejects an invalid controller body", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(CONTROLLER)).fetch }));
    const tool = tools.find((entry) => entry.name === "controllers_create");
    if (!tool) {
      throw new Error("controllers_create tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      name: "myControllerResource",
      body: { location: "eastus", sku: { name: "S9" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
