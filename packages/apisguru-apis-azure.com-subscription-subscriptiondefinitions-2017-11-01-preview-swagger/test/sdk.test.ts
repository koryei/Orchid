import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SubscriptionDefinitionsClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  SubscriptionDefinitionsCreateInput,
  SubscriptionDefinitionsGetInput,
  SubscriptionOperationsGetStatusInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const DEFINITION = {
  id: "/providers/Microsoft.Subscription/subscriptionDefinitions/MySubscriptionDefinitionName",
  name: "MySubscriptionDefinitionName",
  properties: {
    etag: "somestring",
    offerType: "MS-AZR-0017P",
    subscriptionDisplayName: "My Azure Subscription Name",
    subscriptionId: "0ebc0024-9459-448b-aef4-6617b6f8d217",
  },
  type: "Microsoft.Subscription/subscriptionDefinitions",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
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
  test("SDK_ENDPOINTS covers all 5 subscription definition operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Subscription/operations")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.Subscription/subscriptionDefinitions")).toBe(true);
    expect(
      keys.has("GET /providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}")
    ).toBe(true);
    expect(
      keys.has("PUT /providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}")
    ).toBe(true);
    expect(keys.has("GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}")).toBe(true);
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
    expect(findTool("subscription_definitions_create")?.method).toBe("PUT");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}", {
        subscriptionDefinitionName: "MyDef",
      })
    ).toBe("/providers/Microsoft.Subscription/subscriptionDefinitions/MyDef");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() =>
      buildPath("/providers/Microsoft.Subscription/subscriptionOperations/{operationId}", {})
    ).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and percent-encoded dots", () => {
    expect(sanitizePathParam("MyDef")).toBe("MyDef");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("SubscriptionDefinitionsClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Subscription/subscriptionDefinitions/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Subscription/subscriptionDefinitions/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Subscription/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01-preview");
  });

  test("listOperations forwards a nextLink query parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listOperations({ nextLink: "https://management.azure.com/next" });

    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("nextLink")).toBe(
      "https://management.azure.com/next"
    );
  });

  test("listSubscriptionDefinitions returns the paged list", async () => {
    const mock = makeFetch([jsonResponse({ value: [DEFINITION], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSubscriptionDefinitions();

    expect(result?.value?.[0]?.properties?.offerType).toBe("MS-AZR-0017P");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Subscription/subscriptionDefinitions"
    );
  });

  test("getSubscriptionDefinition resolves the named definition", async () => {
    const mock = makeFetch([jsonResponse(DEFINITION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSubscriptionDefinition({ subscriptionDefinitionName: "MyDef" });

    expect(result?.name).toBe("MySubscriptionDefinitionName");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Subscription/subscriptionDefinitions/MyDef");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01-preview");
  });

  test("createSubscriptionDefinition PUTs the JSON body and reports acceptance", async () => {
    const mock = makeFetch([
      emptyResponse(202, {
        Location: "/providers/Microsoft.Subscription/subscriptionOperations/op-1?api-version=2017-11-01-preview",
        "Retry-After": "60",
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createSubscriptionDefinition({
      subscriptionDefinitionName: "MyDef",
      body: { properties: { offerType: "MS-AZR-0017P", subscriptionDisplayName: "Name" } },
    });

    expect(result.accepted).toBe(true);
    expect(result.status).toBe(202);
    expect(result.location).toContain("subscriptionOperations/op-1");
    expect(result.retryAfter).toBe("60");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(
      JSON.stringify({ properties: { offerType: "MS-AZR-0017P", subscriptionDisplayName: "Name" } })
    );
  });

  test("createSubscriptionDefinition returns the body on a synchronous 200", async () => {
    const mock = makeFetch([jsonResponse(DEFINITION)]);
    const client = new SubscriptionDefinitionsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.createSubscriptionDefinition({
      subscriptionDefinitionName: "MyDef",
      body: { properties: { offerType: "MS-AZR-0017P" } },
    });

    expect(result.accepted).toBe(false);
    expect(result.body?.name).toBe("MySubscriptionDefinitionName");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/providers/Microsoft.Subscription/");
  });

  test("getOperationStatus resolves the operation result", async () => {
    const mock = makeFetch([jsonResponse(DEFINITION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOperationStatus({ operationId: "c03acf6e-5295-44c2-92d3-cb1daa4c701c" });

    expect(result.status).toBe(200);
    expect(result.body?.properties?.subscriptionId).toBe("0ebc0024-9459-448b-aef4-6617b6f8d217");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Subscription/subscriptionOperations/c03acf6e-5295-44c2-92d3-cb1daa4c701c"
    );
  });

  test("getOperationStatus reports a 202 in-progress operation", async () => {
    const mock = makeFetch([
      emptyResponse(202, {
        Location: "/providers/Microsoft.Subscription/subscriptionOperations/op-1",
        "Retry-After": "30",
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOperationStatus({ operationId: "op-1" });

    expect(result.accepted).toBe(true);
    expect(result.retryAfter).toBe("30");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(DEFINITION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getSubscriptionDefinition({ subscriptionDefinitionName: "MyDef" });

    expect(result?.name).toBe("MySubscriptionDefinitionName");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listSubscriptionDefinitions()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSubscriptionDefinition({ subscriptionDefinitionName: "MyDef" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription definition name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSubscriptionDefinition({ subscriptionDefinitionName: "" })).rejects.toThrow(
      "subscriptionDefinitionName is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("subscription_definitions_list handler calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [DEFINITION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "subscription_definitions_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ value: [DEFINITION] });
    expect(mock.calls.length).toBe(1);
  });

  test("subscription_definitions_get handler validates input and returns the definition", async () => {
    const mock = makeFetch([jsonResponse(DEFINITION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "subscription_definitions_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionDefinitionName: "MyDef" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(DEFINITION);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/subscriptionDefinitions/MyDef");
  });

  test("subscription_definitions_create handler sends the definition body", async () => {
    const mock = makeFetch([jsonResponse(DEFINITION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "subscription_definitions_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionDefinitionName: "MyDef",
      body: { properties: { offerType: "MS-AZR-0017P" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("MS-AZR-0017P");
  });

  test("subscription_operations_get_status handler returns the operation result", async () => {
    const mock = makeFetch([jsonResponse(DEFINITION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "subscription_operations_get_status");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ operationId: "op-1" });
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("subscription_definitions_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "subscription_definitions_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });
});

describe("Zod schemas", () => {
  test("SubscriptionDefinitionsGetInput rejects unknown properties", () => {
    expect(
      SubscriptionDefinitionsGetInput.safeParse({ subscriptionDefinitionName: "d", unexpected: true }).success
    ).toBe(false);
  });

  test("SubscriptionDefinitionsGetInput rejects an empty name", () => {
    expect(SubscriptionDefinitionsGetInput.safeParse({ subscriptionDefinitionName: "" }).success).toBe(false);
  });

  test("SubscriptionDefinitionsCreateInput requires the body", () => {
    expect(SubscriptionDefinitionsCreateInput.safeParse({ subscriptionDefinitionName: "d" }).success).toBe(false);
    expect(
      SubscriptionDefinitionsCreateInput.safeParse({
        subscriptionDefinitionName: "d",
        body: { properties: { offerType: "MS-AZR-0017P" } },
      }).success
    ).toBe(true);
  });

  test("SubscriptionOperationsGetStatusInput requires the operation id", () => {
    expect(SubscriptionOperationsGetStatusInput.safeParse({}).success).toBe(false);
    expect(SubscriptionOperationsGetStatusInput.safeParse({ operationId: "op-1" }).success).toBe(true);
  });
});
