import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(queue: readonly MockResponse[]): {
  fetch: FetchLike;
  calls: Captured[];
} {
  const calls: Captured[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = queue[index] ?? { status: 500, body: "{}" };
    index += 1;
    const status = next.status ?? 200;
    return new Response(next.body ?? "", {
      status,
      headers: next.headers ?? { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const RG = "testrg123";
const PLAN = "testsf6141";

describe("SDK endpoints", () => {
  test("exposes every (METHOD, path) pair of the OpenAPI document", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(SDK_ENDPOINTS.length).toBe(29);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms")
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms/{name}/workers/{workerName}/reboot"
      )
    ).toBe(true);
  });

  test("createClient returns an OrchidClient configured for Azure Resource Manager", () => {
    const client = createClient();
    expect(client).toBeInstanceOf(OrchidClient);
    expect(client.baseUrl).toBe("https://management.azure.com");
  });
});

describe("OrchidClient", () => {
  test("listAppServicePlans issues GET with api-version and detailed query", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.listAppServicePlans({ subscriptionId: SUB, detailed: true });
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.authorization).toBe("Bearer secret-token");
    expect(call?.headers.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/serverfarms`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(url.searchParams.get("detailed")).toBe("true");
  });

  test("getAppServicePlan encodes path parameters and parses the plan", async () => {
    const payload = { id: "/plan", name: PLAN, location: "East US", sku: { name: "P1" } };
    const { fetch, calls } = mockFetch([{ body: JSON.stringify(payload) }]);
    const client = new OrchidClient({ fetch });
    const plan = await client.getAppServicePlan({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: PLAN,
    });
    expect(plan.name).toBe(PLAN);
    expect(calls[0]?.url).toContain(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/serverfarms/${PLAN}`
    );
  });

  test("createOrUpdateAppServicePlan sends a PUT body with JSON content type", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ name: PLAN }) }]);
    const client = new OrchidClient({ fetch });
    const plan = await client.createOrUpdateAppServicePlan({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: PLAN,
      body: { location: "East US", sku: { name: "P1", tier: "Premium" } },
    });
    expect(plan.name).toBe(PLAN);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US",
      sku: { name: "P1", tier: "Premium" },
    });
  });

  test("deleteAppServicePlan resolves without a body on 204", async () => {
    const { fetch, calls } = mockFetch([{ status: 204 }]);
    const client = new OrchidClient({ fetch });
    const result = await client.deleteAppServicePlan({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: PLAN,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rebootWorker posts to the worker reboot path", async () => {
    const { fetch, calls } = mockFetch([{ status: 204 }]);
    const client = new OrchidClient({ fetch });
    await client.rebootWorker({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: PLAN,
      workerName: "RD0003FF",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(`/serverfarms/${PLAN}/workers/RD0003FF/reboot`);
  });

  test("retries on 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "Retry-After": "0" }, body: "{}" },
      { status: 200, body: JSON.stringify({ value: [] }) },
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const result = await client.listAppServicePlans({ subscriptionId: SUB });
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError with status and parsed body for a 404", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound" } }) },
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.getAppServicePlan({
        subscriptionId: SUB,
        resourceGroupName: RG,
        name: PLAN,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ error: { code: "NotFound" } });
  });

  test("rejects malformed JSON payloads with an ApiError", async () => {
    const { fetch } = mockFetch([{ status: 200, body: "not-json" }]);
    const client = new OrchidClient({ fetch });
    let caught: unknown;
    try {
      await client.listCapabilities({ subscriptionId: SUB, resourceGroupName: RG, name: PLAN });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).message).toBe("Malformed JSON response");
  });

  test("buildUrl keeps every derived URL on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const traversal = client.buildUrl("/../../evil.example/steal");
    expect(traversal.origin).toBe("https://management.azure.com");
    const absolute = client.buildUrl("/https://evil.example/steal");
    expect(absolute.origin).toBe("https://management.azure.com");
    expect(absolute.pathname).toBe("/https://evil.example/steal");
  });

  test("buildUrl rejects non-HTTP protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/serverfarms")).toThrow("Unsupported protocol: ftp:");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    let caught: unknown;
    try {
      await client.listAppServicePlans({ subscriptionId: SUB });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("Invalid CRLF sequence in header value");
  });

  test("throws when a required path parameter is missing", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const client = new OrchidClient({ fetch });
    let caught: unknown;
    try {
      await client.listCapabilities({ subscriptionId: SUB, resourceGroupName: RG, name: "" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("Missing required path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas and handlers", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("get_app_service_plan handler calls the SDK and returns text content", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: PLAN }) }]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_app_service_plan", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: PLAN,
    });
    expect(result.isError).toBeFalsy();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: PLAN }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("list_hybrid_connection_keys handler issues a POST to listKeys", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ properties: { sendKeyName: "k", sendKeyValue: "v" } }) },
    ]);
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_hybrid_connection_keys");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: PLAN,
      namespaceName: "ns",
      relayName: "relay",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/relays/relay/listKeys");
    expect(result?.isError).toBeFalsy();
  });

  test("rejects unknown input fields through the strict schema", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_vnets", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: PLAN,
      unexpected: true,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });

  test("returns an error result for an unknown tool name", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch([]).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("listTools reports name, description and schema for every tool", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch([]).fetch }));
    const listed = server.listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});
