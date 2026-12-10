import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServerAutomaticTuningClient,
  buildPath,
  createClient,
  sanitizePathParam,
  type ServerAutomaticTuning,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ServerAutomaticTuningGetInput,
  ServerAutomaticTuningUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const TUNING_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/automaticTuning/current";

const TUNING: ServerAutomaticTuning = {
  id: "/subscriptions/c3aa9078-0000-0000-0000-e36f151182d7/resourceGroups/default-sql-onebox/providers/Microsoft.Sql/servers/testsvr11/automaticTuning/current",
  name: "current",
  type: "Microsoft.Sql/servers/automaticTuning",
  properties: {
    actualState: "Auto",
    desiredState: "Auto",
    options: {
      createIndex: {
        actualState: "On",
        desiredState: "Default",
        reasonCode: 2,
        reasonDesc: "AutoConfigured",
      },
      dropIndex: {
        actualState: "Off",
        desiredState: "Default",
        reasonCode: 2,
        reasonDesc: "AutoConfigured",
      },
    },
  },
};

const SCOPE = {
  subscriptionId: "c3aa9078-0000-0000-0000-e36f151182d7",
  resourceGroupName: "default-sql-onebox",
  serverName: "testsvr11",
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
  test("SDK_ENDPOINTS covers both ServerAutomaticTuning operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${TUNING_PATH}`)).toBe(true);
    expect(keys.has(`PATCH ${TUNING_PATH}`)).toBe(true);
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
    expect(findTool("sql_server_automatic_tuning_get")?.path).toBe(TUNING_PATH);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(TUNING_PATH, SCOPE)).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/automaticTuning/current`
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ServerAutomaticTuningClient", () => {
  test("getAutomaticTuning calls the tuning endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(TUNING)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAutomaticTuning(SCOPE);

    expect(result?.properties?.actualState).toBe("Auto");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/automaticTuning/current`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("updateAutomaticTuning PATCHes the JSON body", async () => {
    const mock = makeFetch([jsonResponse(TUNING)]);
    const client = new ServerAutomaticTuningClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    const body: ServerAutomaticTuning = {
      properties: {
        desiredState: "Custom",
        options: { createIndex: { desiredState: "Off" } },
      },
    };
    const result = await client.updateAutomaticTuning({ ...SCOPE, body });

    expect(result?.name).toBe("current");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.url).toStartWith("https://example.test/subscriptions/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(TUNING),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAutomaticTuning(SCOPE);

    expect(result?.properties?.desiredState).toBe("Auto");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getAutomaticTuning(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAutomaticTuning(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAutomaticTuning(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty server name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TUNING)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAutomaticTuning({ ...SCOPE, serverName: "" })).rejects.toThrow(
      "serverName is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(TUNING)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.getAutomaticTuning(SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(TUNING)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAutomaticTuning(SCOPE)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("sql_server_automatic_tuning_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(TUNING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_server_automatic_tuning_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(TUNING);
    expect(mock.calls.length).toBe(1);
  });

  test("sql_server_automatic_tuning_update handler sends the tuning body", async () => {
    const mock = makeFetch([jsonResponse(TUNING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_server_automatic_tuning_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...SCOPE,
      body: { properties: { desiredState: "Auto" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain('"desiredState":"Auto"');
  });

  test("get handler surfaces ApiError from the SDK", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad" }, 400)]);
    const tools = createTools({ fetch: mock.fetch, baseDelayMs: 1 });
    const entry = tools.find((tool) => tool.name === "sql_server_automatic_tuning_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("Zod schemas", () => {
  test("ServerAutomaticTuningGetInput rejects unknown properties", () => {
    expect(ServerAutomaticTuningGetInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(
      false
    );
  });

  test("ServerAutomaticTuningGetInput rejects an empty subscription id", () => {
    expect(ServerAutomaticTuningGetInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(
      false
    );
  });

  test("ServerAutomaticTuningUpdateInput requires the body", () => {
    expect(ServerAutomaticTuningUpdateInput.safeParse(SCOPE).success).toBe(false);
    expect(
      ServerAutomaticTuningUpdateInput.safeParse({ ...SCOPE, body: { properties: {} } }).success
    ).toBe(true);
  });

  test("ServerAutomaticTuningUpdateInput rejects an invalid desired state", () => {
    expect(
      ServerAutomaticTuningUpdateInput.safeParse({
        ...SCOPE,
        body: { properties: { desiredState: "Bogus" } },
      }).success
    ).toBe(false);
  });
});
