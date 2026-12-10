import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Controller,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "myResourceGroup";
const CONTROLLER_NAME = "myControllerResource";

const CONTROLLER: Controller = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DevSpaces/controllers/${CONTROLLER_NAME}`,
  name: CONTROLLER_NAME,
  type: "Microsoft.DevSpaces/controllers",
  location: "eastus",
  tags: {},
  sku: { name: "S1", tier: "Standard" },
  properties: {
    provisioningState: "Succeeded",
    targetContainerHostResourceId:
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/managedClusters/myCluster`,
    targetContainerHostCredentialsBase64: "Y3JlZGVudGlhbHM=",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.DevSpaces/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}/listConnectionDetails",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the operation list", async () => {
    const payload = { value: [{ name: "Microsoft.DevSpaces/controllers/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DevSpaces/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listControllers encodes subscriptionId into the path", async () => {
    const payload = { value: [CONTROLLER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listControllers({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.DevSpaces/controllers`);
  });

  test("listControllersByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listControllersByResourceGroup({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DevSpaces/controllers`
    );
  });

  test("getController returns a single controller", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER));
    const client = new OrchidClient({ fetch });
    const result = await client.getController({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: CONTROLLER_NAME,
    });
    expect(result.name).toBe(CONTROLLER_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DevSpaces/controllers/${CONTROLLER_NAME}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createController sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createController(
      { subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP, name: CONTROLLER_NAME },
      CONTROLLER
    );
    expect(result.location).toBe("eastus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONTROLLER);
  });

  test("updateController patches only the supplied fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CONTROLLER, tags: { key: "value" } }));
    const client = new OrchidClient({ fetch });
    await client.updateController(
      { subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP, name: CONTROLLER_NAME },
      { tags: { key: "value" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key: "value" } });
  });

  test("deleteController resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteController({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: RESOURCE_GROUP,
        name: CONTROLLER_NAME,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listConnectionDetails posts the target container host resource id", async () => {
    const payload = {
      connectionDetailsList: [
        { orchestratorSpecificConnectionDetails: { instanceType: "Kubernetes", kubeConfig: "abc" } },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listConnectionDetails(
      { subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP, name: CONTROLLER_NAME },
      { targetContainerHostResourceId: "/subscriptions/host" }
    );
    expect(result.connectionDetailsList).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/listConnectionDetails")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      targetContainerHostResourceId: "/subscriptions/host",
    });
  });

  test("getContainerHostMapping returns undefined on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getContainerHostMapping(
      { subscriptionId: SUBSCRIPTION_ID, resourceGroupName: RESOURCE_GROUP, location: "eastus" },
      { containerHostResourceId: "/subscriptions/host" }
    );
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DevSpaces/locations/eastus/checkContainerHostMapping`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listControllers({ subscriptionId: SUBSCRIPTION_ID })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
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

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DevSpaces/operations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.listControllers({ subscriptionId: "" })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("controllers_get validates input and forwards path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTROLLER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("controllers_get", { subscriptionId: SUBSCRIPTION_ID });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("controllers_get", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: CONTROLLER_NAME,
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/controllers/${CONTROLLER_NAME}`)).toBe(true);
  });

  test("controllers_get rejects names that violate the Azure pattern", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CONTROLLER)).fetch }));
    const result = await server.callTool("controllers_get", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: "-bad-",
    });
    expect(result.isError).toBe(true);
  });

  test("controllers_list reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("controllers_list", { subscriptionId: SUBSCRIPTION_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
