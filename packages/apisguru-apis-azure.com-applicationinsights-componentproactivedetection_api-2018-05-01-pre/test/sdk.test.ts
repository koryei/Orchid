import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationInsightsProactiveDetectionClient,
  SDK_ENDPOINTS,
  createClient,
  type ProactiveDetectionConfiguration,
} from "../src/client.js";
import {
  GetConfigurationInput,
  ListConfigurationsInput,
  MCP_TOOLS,
  UpdateConfigurationInput,
  createGetConfigurationTool,
  createListConfigurationsTool,
  createUpdateConfigurationTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  accept: string | null;
  contentType: string | null;
  body: string | null;
}

const SCOPE = {
  subscriptionId: "subid",
  resourceGroupName: "my-resource-group",
  resourceName: "my-component",
};

const CONFIG_ID = "slowpageloadtime";
const CONFIGS_PATH =
  "/subscriptions/subid/resourceGroups/my-resource-group/providers/Microsoft.Insights/components/my-component/ProactiveDetectionConfigs";

const CONFIG_SAMPLE: ProactiveDetectionConfiguration = {
  id: `${CONFIGS_PATH}/${CONFIG_ID}`,
  location: "South Central US",
  name: CONFIG_ID,
  properties: {
    CustomEmails: ["foo@microsoft.com", "foo2@microsoft.com"],
    Enabled: true,
    Name: CONFIG_ID,
    RuleDefinitions: {
      Description: "Smart Detection rules notify you of performance anomaly issues.",
      DisplayName: "Slow page load time",
      HelpUrl:
        "https://docs.microsoft.com/en-us/azure/application-insights/app-insights-proactive-performance-diagnostics",
      IsEnabledByDefault: true,
      IsHidden: false,
      IsInPreview: false,
      Name: CONFIG_ID,
      SupportsEmailNotifications: true,
    },
    SendEmailsToSubscriptionOwners: true,
  },
  type: "Microsoft.Insights/components/ProactiveDetectionConfigs",
};

const SECOND_CONFIG: ProactiveDetectionConfiguration = {
  name: "slowserverresponsetime",
  properties: {
    CustomEmails: [],
    Enabled: false,
    RuleDefinitions: { DisplayName: "Slow server response time", Name: "slowserverresponsetime" },
    SendEmailsToSubscriptionOwners: true,
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("authorization"),
      accept: headers.get("accept"),
      contentType: headers.get("content-type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every ProactiveDetection operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}"
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every operation with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(3);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}"
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("proactive_detection_configurations_list")?.method).toBe("GET");
    expect(findTool("proactive_detection_configurations_get")?.method).toBe("GET");
    expect(findTool("proactive_detection_configurations_update")?.method).toBe("PUT");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("ApplicationInsightsProactiveDetectionClient", () => {
  test("lists configurations with path substitution, api-version and bearer auth", async () => {
    const mock = makeFetch([jsonResponse([CONFIG_SAMPLE, SECOND_CONFIG])]);
    const client = createClient({ fetch: mock.fetch, accessToken: "aad-token" });
    const result = await client.proactiveDetectionConfigurationsList(SCOPE);

    expect(result.length).toBe(2);
    expect(result[0]?.name).toBe(CONFIG_ID);
    expect(result[1]?.properties?.Enabled).toBe(false);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer aad-token");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONFIGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-05-01-preview");
  });

  test("gets a single configuration by id", async () => {
    const mock = makeFetch([jsonResponse(CONFIG_SAMPLE)]);
    const client = new ApplicationInsightsProactiveDetectionClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    const result = await client.proactiveDetectionConfigurationsGet({ ...SCOPE, ConfigurationId: CONFIG_ID });

    expect(result.properties?.RuleDefinitions?.DisplayName).toBe("Slow page load time");
    expect(result.properties?.CustomEmails).toEqual(["foo@microsoft.com", "foo2@microsoft.com"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.endsWith(`/ProactiveDetectionConfigs/${CONFIG_ID}`)).toBe(true);
    expect(mock.calls[0]?.authorization).toBeNull();
  });

  test("updates a configuration with a JSON body", async () => {
    const mock = makeFetch([
      jsonResponse({ ...CONFIG_SAMPLE, properties: { ...CONFIG_SAMPLE.properties, Enabled: false } }),
    ]);
    const client = createClient({ fetch: mock.fetch, accessToken: "t" });
    const result = await client.proactiveDetectionConfigurationsUpdate(
      { ...SCOPE, ConfigurationId: CONFIG_ID },
      { properties: { Enabled: false, SendEmailsToSubscriptionOwners: true } }
    );

    expect(result.properties?.Enabled).toBe(false);
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      properties: { Enabled: false, SendEmailsToSubscriptionOwners: true },
    });
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([CONFIG_SAMPLE]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.proactiveDetectionConfigurationsList(SCOPE);

    expect(result.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(CONFIG_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.proactiveDetectionConfigurationsGet({ ...SCOPE, ConfigurationId: CONFIG_ID });

    expect(result.name).toBe(CONFIG_ID);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.proactiveDetectionConfigurationsList(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.proactiveDetectionConfigurationsGet({ ...SCOPE, ConfigurationId: CONFIG_ID })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects unsafe path parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CONFIG_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.proactiveDetectionConfigurationsGet({ ...SCOPE, ConfigurationId: "../../subscriptions" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.proactiveDetectionConfigurationsList({ ...SCOPE, subscriptionId: "" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(CONFIG_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.proactiveDetectionConfigurationsList(SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("uses an async access token provider for the Authorization header", async () => {
    const mock = makeFetch([jsonResponse([CONFIG_SAMPLE])]);
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      getAccessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.proactiveDetectionConfigurationsList(SCOPE);

    expect(refreshes).toBe(1);
    expect(mock.calls[0]?.authorization).toBe("Bearer token-1");
  });
});

describe("MCP tool handlers", () => {
  test("list tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse([CONFIG_SAMPLE])]);
    const tool = createListConfigurationsTool({ fetch: mock.fetch, accessToken: "k" });
    const parsed = tool.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/ProactiveDetectionConfigs")).toBe(true);
    expect(mock.calls[0]?.authorization).toBe("Bearer k");
  });

  test("get tool returns the configuration payload", async () => {
    const mock = makeFetch([jsonResponse(CONFIG_SAMPLE)]);
    const tool = createGetConfigurationTool({ fetch: mock.fetch });
    const result = await tool.handler({ ...SCOPE, ConfigurationId: CONFIG_ID });

    expect(result.properties?.RuleDefinitions?.SupportsEmailNotifications).toBe(true);
    expect(mock.calls.length).toBe(1);
  });

  test("update tool forwards the body and path parameters", async () => {
    const mock = makeFetch([jsonResponse(CONFIG_SAMPLE)]);
    const tool = createUpdateConfigurationTool({ fetch: mock.fetch });
    const result = await tool.handler({
      ...SCOPE,
      ConfigurationId: CONFIG_ID,
      body: { location: "South Central US", properties: { Enabled: true } },
    });

    expect(result.location).toBe("South Central US");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(new URL(call?.url ?? "").pathname.endsWith(`/ProactiveDetectionConfigs/${CONFIG_ID}`)).toBe(true);
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      location: "South Central US",
      properties: { Enabled: true },
    });
  });

  test("schemas reject unknown properties and bad types", () => {
    expect(ListConfigurationsInput.safeParse({ ...SCOPE, extra: true }).success).toBe(false);
    expect(ListConfigurationsInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(false);
    expect(GetConfigurationInput.safeParse(SCOPE).success).toBe(false);
    expect(GetConfigurationInput.safeParse({ ...SCOPE, ConfigurationId: CONFIG_ID }).success).toBe(true);
    expect(
      UpdateConfigurationInput.safeParse({
        ...SCOPE,
        ConfigurationId: CONFIG_ID,
        body: { properties: { Enabled: "yes" } },
      }).success
    ).toBe(false);
  });
});
