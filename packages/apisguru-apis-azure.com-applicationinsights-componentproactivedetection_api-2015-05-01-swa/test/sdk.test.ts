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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-resource-group";
const COMPONENT = "my-component";
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs";
const BASE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Insights/components/${COMPONENT}/ProactiveDetectionConfigs`;

const sampleConfig = {
  CustomEmails: ["foo@microsoft.com"],
  Enabled: true,
  Name: "slowpageloadtime",
  RuleDefinitions: {
    DisplayName: "Slow page load time",
    IsEnabledByDefault: true,
    IsHidden: false,
    IsInPreview: false,
    Name: "slowpageloadtime",
    SupportsEmailNotifications: true,
  },
  SendEmailsToSubscriptionOwners: true,
};

describe("SDK endpoint manifest", () => {
  test("covers all 3 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`GET ${TEMPLATE_PATH}`);
    expect(keys).toContain(`GET ${TEMPLATE_PATH}/{ConfigurationId}`);
    expect(keys).toContain(`PUT ${TEMPLATE_PATH}/{ConfigurationId}`);
  });
});

describe("OrchidClient", () => {
  test("listConfigurations sends api-version and decodes the payload", async () => {
    const payload = [sampleConfig];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, resourceName: COMPONENT });
    await expect(client.listConfigurations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getConfiguration addresses the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleConfig));
    const client = createClient({ fetch });
    const result = await client.getConfiguration({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
      configurationId: "slowpageloadtime",
    });
    expect(result.Name).toBe("slowpageloadtime");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/slowpageloadtime`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateConfiguration PUTs the JSON body", async () => {
    const body = { Enabled: false, CustomEmails: ["ops@example.test"] };
    const { fetch, calls } = mockFetch(() => json({ ...sampleConfig, ...body }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, resourceName: COMPONENT });
    const result = await client.updateConfiguration({ configurationId: "slowpageloadtime", body });
    expect(result.Enabled).toBe(false);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/slowpageloadtime`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json([sampleConfig])
    );
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 2,
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
    });
    await expect(client.listConfigurations()).resolves.toEqual([sampleConfig]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
    });
    const error = await client.listConfigurations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({
      fetch: unauthorized.fetch,
      maxRetries: 3,
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
    });
    await expect(client.listConfigurations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({
      fetch: malformed.fetch,
      maxRetries: 0,
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
    });
    await expect(broken.listConfigurations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path parameters and missing scope ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(BASE_PATH)).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listConfigurations()).toThrow("subscriptionId");
    expect(() =>
      client.getConfiguration({
        subscriptionId: SUB,
        resourceGroupName: RG,
        resourceName: COMPONENT,
        configurationId: "../../etc/passwd",
      })
    ).toThrow("Unsafe path parameter");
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
    const { fetch, calls } = mockFetch(() => json(sampleConfig));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "proactive_detection_configurations_get");
    if (!tool) {
      throw new Error("proactive_detection_configurations_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
      ConfigurationId: "slowpageloadtime",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleConfig));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/slowpageloadtime`);
  });

  test("update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("proactive_detection_configurations_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("proactive_detection_configurations_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: COMPONENT,
      ConfigurationId: "slowpageloadtime",
      body: { Enabled: true },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
