import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotSecuritySolutionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IoTSecuritySolutionModel,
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
const RESOURCE_GROUP = "MyGroup";
const SOLUTION_NAME = "default";

const solution: IoTSecuritySolutionModel = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/iotSecuritySolutions/${SOLUTION_NAME}`,
  name: SOLUTION_NAME,
  type: "Microsoft.Security/IoTSecuritySolutions",
  location: "East Us",
  tags: {},
  properties: {
    displayName: "Solution Default",
    iotHubs: [
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/myRg/providers/Microsoft.Devices/IotHubs/FirstIotHub`,
    ],
    workspace:
      "/subscriptions/22222222-3333-4444-5555-666666666666/resourceGroups/myRg/providers/Microsoft.OperationalInsights/workspaces/myWorkspace1",
    status: "Enabled",
    export: [],
    disabledDataSources: [],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IotSecuritySolutionsClient", () => {
  test("listBySubscription targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [solution], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IotSecuritySolutionsClient({ fetch, token: "secret-token" });
    const result = await client.listBySubscription(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/iotSecuritySolutions`);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup forwards the OData $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const filter = 'properties.iotHubs/any(i eq "/subscriptions/hub")';
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, { filter });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/iotSecuritySolutions`
    );
    expect(url.searchParams.get("$filter")).toBe(filter);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
  });

  test("get resolves one solution by name", async () => {
    const { fetch, calls } = mockFetch(() => json(solution));
    const client = new IotSecuritySolutionsClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, SOLUTION_NAME);
    expect(result).toEqual(solution);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/iotSecuritySolutions/${SOLUTION_NAME}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body and update patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json(solution));
    const client = createClient({ fetch });
    const created = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, SOLUTION_NAME, solution);
    expect(created).toEqual(solution);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(solution);

    const patched = await client.update(SUBSCRIPTION, RESOURCE_GROUP, SOLUTION_NAME, { tags: { foo: "bar" } });
    expect(patched).toEqual(solution);
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { foo: "bar" } });
  });

  test("remove resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.remove(SUBSCRIPTION, RESOURCE_GROUP, SOLUTION_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [solution] })
    );
    const client = new IotSecuritySolutionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [solution] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new IotSecuritySolutionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, RESOURCE_GROUP, SOLUTION_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new IotSecuritySolutionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "../secrets", SOLUTION_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new IotSecuritySolutionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBySubscription(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new IotSecuritySolutionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect([...MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)].sort()).toEqual(
      [...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()
    );
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [solution] }));
    const tools = createMcpTools(new IotSecuritySolutionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iot_security_solutions_list");
    if (!tool) {
      throw new Error("iot_security_solutions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [solution] });
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new IotSecuritySolutionsClient({ fetch }));
    const invalid = await server.callTool("iot_security_solution_get", {
      subscriptionId: "not-a-guid",
      resourceGroupName: RESOURCE_GROUP,
      solutionName: SOLUTION_NAME,
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("iot_security_solution_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      solutionName: SOLUTION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(solution));
    const server = createMcpServer(new IotSecuritySolutionsClient({ fetch }));
    const result = await server.callTool("iot_security_solution_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      solutionName: SOLUTION_NAME,
      body: {
        location: "East Us",
        properties: {
          displayName: "Solution Default",
          iotHubs: ["/subscriptions/hub"],
          workspace: "/subscriptions/ws",
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.displayName).toBe("Solution Default");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
