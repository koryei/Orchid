import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RG = "MyGroup";
const SOLUTION = "default";
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions";
const RESOLVED_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Security/iotSecuritySolutions`;

const solutionModel = {
  id: `${RESOLVED_PATH}/${SOLUTION}`,
  name: SOLUTION,
  type: "Microsoft.Security/IoTSecuritySolutions",
  location: "East Us",
  tags: {},
  properties: {
    displayName: "Solution Default",
    iotHubs: ["/subscriptions/sub/providers/Microsoft.Devices/IotHubs/hub"],
    workspace: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.OperationalInsights/workspaces/ws",
    status: "Enabled" as const,
    export: ["RawEvents" as const],
    disabledDataSources: ["TwinData" as const],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions"
    );
    expect(keys).toContain(`GET ${TEMPLATE_PATH}`);
    expect(keys).toContain(`DELETE ${TEMPLATE_PATH}/{solutionName}`);
    expect(keys).toContain(`GET ${TEMPLATE_PATH}/{solutionName}`);
    expect(keys).toContain(`PATCH ${TEMPLATE_PATH}/{solutionName}`);
    expect(keys).toContain(`PUT ${TEMPLATE_PATH}/{solutionName}`);
  });

  test("every operation id is unique and non-empty", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("listBySubscription sends api-version and decodes the payload", async () => {
    const payload = { value: [solutionModel] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listBySubscription();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Security/iotSecuritySolutions`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup forwards the OData $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
      filter: "properties.iotHubs/any(i eq 'hub')",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RESOLVED_PATH);
    expect(url.searchParams.get("$filter")).toBe("properties.iotHubs/any(i eq 'hub')");
  });

  test("get and delete address the solution-scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(solutionModel) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const fetched = await client.get({ solutionName: SOLUTION });
    expect(fetched.properties?.displayName).toBe("Solution Default");
    await expect(client.delete({ solutionName: SOLUTION })).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_PATH}/${SOLUTION}`);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${RESOLVED_PATH}/${SOLUTION}`);
  });

  test("update PATCHes and createOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(solutionModel));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const patchBody = { tags: { foo: "bar" }, properties: { recommendationsConfiguration: [] } };
    await client.update({ resourceGroupName: RG, solutionName: SOLUTION }, patchBody);
    await client.createOrUpdate({ resourceGroupName: RG, solutionName: SOLUTION }, solutionModel);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(patchBody);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(solutionModel);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listBySubscription()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(broken.listBySubscription()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing path parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/sub/providers/Microsoft.Security/iotSecuritySolutions"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listBySubscription()).toThrow("subscriptionId");
    expect(() => client.listByResourceGroup({ subscriptionId: SUB })).toThrow("resourceGroupName");
    expect(() => client.get({ subscriptionId: SUB, resourceGroupName: RG, solutionName: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(solutionModel));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const tool = tools.find((entry) => entry.name === "iot_security_solution_get");
    if (!tool) {
      throw new Error("iot_security_solution_get tool missing");
    }
    const result = await tool.handler({ solutionName: SOLUTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(solutionModel));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_PATH}/${SOLUTION}`);
  });

  test("createOrUpdate handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const invalid = await server.callTool("iot_security_solution_create_or_update", { solutionName: SOLUTION });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("iot_security_solution_create_or_update", {
      solutionName: SOLUTION,
      body: solutionModel,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler returns an ok marker for an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const result = await server.callTool("iot_security_solution_delete", { solutionName: SOLUTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-security-iotsecuritysolutions-2019-08-01-swagger");
    expect(server.version).toBe("2019-08-01");
  });
});
