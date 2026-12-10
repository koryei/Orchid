import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityAutomationsClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  AutomationsCreateOrUpdateInput,
  AutomationsListInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const AUTOMATION = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Security/automations/exampleAutomation",
  location: "Central US",
  name: "exampleAutomation",
  type: "Microsoft.Security/automations",
  etag: "etag value",
  tags: {},
  properties: {
    isEnabled: true,
    description: "An example security automation",
    actions: [
      {
        actionType: "LogicApp",
        logicAppResourceId:
          "/subscriptions/sub-2/resourceGroups/sample/providers/Microsoft.Logic/workflows/MyTest1",
      },
    ],
    scopes: [{ description: "subscription scope", scopePath: "/subscriptions/sub-1/resourceGroups/rg-1" }],
    sources: [
      {
        eventSource: "Assessments",
        ruleSets: [
          {
            rules: [
              {
                propertyJPath: "$.Entity.AssessmentType",
                propertyType: "String",
                expectedValue: "customAssessment",
                operator: "Equals",
              },
            ],
          },
        ],
      },
    ],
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
  test("SDK_ENDPOINTS covers all 6 Security automations operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/automations")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}/validate"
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
    expect(findTool("security_automations_get")?.operationId).toBe("Automations_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/automations", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Security/automations");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("SecurityAutomationsClient", () => {
  test("list calls the subscription collection with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [AUTOMATION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1" });

    expect(result.value.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Security/automations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("listByResourceGroup scopes the path to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new SecurityAutomationsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result.value).toEqual([]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Security/automations"
    );
  });

  test("get returns the automation model", async () => {
    const mock = makeFetch([jsonResponse(AUTOMATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg-1", automationName: "auto-1" });

    expect(result.name).toBe("exampleAutomation");
    expect(result.properties?.isEnabled).toBe(true);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Security/automations/auto-1"
    );
  });

  test("createOrUpdate PUTs the JSON body and accepts 201", async () => {
    const mock = makeFetch([jsonResponse(AUTOMATION, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      automationName: "auto-1",
      body: { location: "Central US", properties: { isEnabled: true } },
    });

    expect(result.etag).toBe("etag value");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "Central US", properties: { isEnabled: true } }));
  });

  test("validate POSTs the model and returns the validation status", async () => {
    const mock = makeFetch([jsonResponse({ isValid: true, message: "Validation Successful" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.validate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      automationName: "auto-1",
      body: { properties: { isEnabled: true } },
    });

    expect(result.isValid).toBe(true);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Security/automations/auto-1/validate"
    );
  });

  test("delete accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg-1", automationName: "auto-1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.body).toBeUndefined();
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [AUTOMATION] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.list({ subscriptionId: "sub-1" });

    expect(result.value.length).toBe(1);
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
      client.get({ subscriptionId: "sub-1", resourceGroupName: "rg-1", automationName: "auto-1" })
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

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("security_automations_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [AUTOMATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_automations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ value: [AUTOMATION] });
    expect(mock.calls.length).toBe(1);
  });

  test("security_automations_create_or_update handler sends the automation body", async () => {
    const mock = makeFetch([jsonResponse(AUTOMATION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_automations_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      automationName: "auto-1",
      body: { properties: { isEnabled: false } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain('"isEnabled":false');
  });

  test("security_automations_validate handler returns the validation status", async () => {
    const mock = makeFetch([jsonResponse({ isValid: false, message: "Invalid scope" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_automations_validate");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      automationName: "auto-1",
      body: { properties: { isEnabled: true } },
    });
    expect(result).toEqual({ isValid: false, message: "Invalid scope" });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("security_automations_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_automations_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      automationName: "auto-1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("security_automations_list_by_resource_group handler forwards the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_automations_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-9" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-9/providers/Microsoft.Security/automations"
    );
  });
});

describe("Zod schemas", () => {
  test("AutomationsListInput rejects unknown properties", () => {
    expect(AutomationsListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("AutomationsListInput rejects an empty subscription id", () => {
    expect(AutomationsListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("AutomationsCreateOrUpdateInput requires the body", () => {
    expect(
      AutomationsCreateOrUpdateInput.safeParse({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        automationName: "auto-1",
      }).success
    ).toBe(false);
    expect(
      AutomationsCreateOrUpdateInput.safeParse({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        automationName: "auto-1",
        body: { properties: { isEnabled: true } },
      }).success
    ).toBe(true);
  });
});
