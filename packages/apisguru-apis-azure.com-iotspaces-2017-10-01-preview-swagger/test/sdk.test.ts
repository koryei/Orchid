import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IoTSpacesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IoTSpacesDescription,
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
const RESOURCE_NAME = "myIoTSpacesService";
const GRAPH_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.IoTSpaces/Graph/${RESOURCE_NAME}`;

const instance: IoTSpacesDescription = {
  id: `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.IoTSpaces/IoTSpacesService/${RESOURCE_NAME}`,
  location: "westus",
  name: RESOURCE_NAME,
  sku: { name: "F1" },
  properties: { provisioningState: "Provisioning" },
  type: "Microsoft.IoTSpaces/IoTSpacesService",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.IoTSpaces/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.IoTSpaces/Graph",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTSpaces/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTSpaces/Graph/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IoTSpacesClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.IoTSpaces/Graph/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IoTSpacesClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.IoTSpaces/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("list and listByResourceGroup hit the collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [instance] }));
    const client = createClient({ fetch });
    await client.list(SUBSCRIPTION);
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.IoTSpaces/Graph`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.IoTSpaces/Graph`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("checkNameAvailability posts the OperationInputs body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new IoTSpacesClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, { name: RESOURCE_NAME });
    expect(result).toEqual({ nameAvailable: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: RESOURCE_NAME });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.IoTSpaces/checkNameAvailability`
    );
  });

  test("get, createOrUpdate, update and delete address the instance path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(instance)
    );
    const client = createClient({ fetch });
    expect(await client.get(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME)).toEqual(instance);
    await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, instance);
    await client.update(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, { tags: { env: "test" } });
    const deleted = await client.delete(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(GRAPH_PATH);
    }
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(instance);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(instance)
    );
    const client = new IoTSpacesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME)).resolves.toEqual(instance);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new IoTSpacesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new IoTSpacesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", RESOURCE_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.get("", RESOURCE_GROUP, RESOURCE_NAME)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new IoTSpacesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new IoTSpacesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    const tools = createMcpTools(new IoTSpacesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("iotspaces_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new IoTSpacesClient({ fetch }));
    const invalid = await server.callTool("iotspaces_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
      resourceName: RESOURCE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iotspaces_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("iotspaces_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(instance));
    const server = createMcpServer(new IoTSpacesClient({ fetch }));
    const result = await server.callTool("iotspaces_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      body: instance,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(instance);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("iotspaces_check_name_availability and iotspaces_delete run through the server", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ nameAvailable: false, reason: "AlreadyExists" }) : json(instance)
    );
    const server = createMcpServer(new IoTSpacesClient({ fetch }));
    const checked = await server.callTool("iotspaces_check_name_availability", {
      subscriptionId: SUBSCRIPTION,
      body: { name: RESOURCE_NAME },
    });
    expect(checked.isError).toBeUndefined();
    expect(checked.content[0]?.text).toBe('{"nameAvailable":false,"reason":"AlreadyExists"}');
    const removed = await server.callTool("iotspaces_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });
});
