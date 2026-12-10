import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlShortTermRetentionClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  CreateOrUpdatePolicyInput,
  GetPolicyInput,
  MCP_TOOLS,
  UpdatePolicyInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const POLICY = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/managedInstances/mi/restorableDroppedDatabases/db1/backupShortTermRetentionPolicies/default",
  name: "default",
  type: "Microsoft.Sql/managedInstances/restorableDroppedDatabases/backupShortTermRetentionPolicies",
  properties: { retentionDays: 14 },
};

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg",
  managedInstanceName: "mi",
  restorableDroppedDatabaseId: "db1",
};

const POLICY_SCOPE = { ...SCOPE, policyName: "default" };

const COLLECTION_PATH =
  "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/managedInstances/mi/restorableDroppedDatabases/db1/backupShortTermRetentionPolicies";

const ITEM_PATH = `${COLLECTION_PATH}/default`;

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases/{restorableDroppedDatabaseId}/backupShortTermRetentionPolicies";

const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{policyName}`;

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
  test("SDK_ENDPOINTS covers all 4 short term retention operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${COLLECTION_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${ITEM_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PATCH ${ITEM_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${ITEM_TEMPLATE}`)).toBe(true);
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
    expect(findTool("sql_short_term_retention_get")?.operationId).toBe(
      "ManagedRestorableDroppedDatabaseBackupShortTermRetentionPolicies_Get"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("back\\slash")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("SqlShortTermRetentionClient", () => {
  test("listByRestorableDroppedDatabase calls the collection endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [POLICY], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByRestorableDroppedDatabase(SCOPE);

    expect(result?.value?.[0]?.properties?.retentionDays).toBe(14);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("get reads a single policy by name", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const client = new SqlShortTermRetentionClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    const result = await client.get(POLICY_SCOPE);

    expect(result?.name).toBe("default");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/");
  });

  test("update PATCHes the JSON body", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.update({ ...POLICY_SCOPE, body: { properties: { retentionDays: 21 } } });

    expect(result?.properties?.retentionDays).toBe(14);
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ properties: { retentionDays: 21 } }));
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdate({ ...POLICY_SCOPE, body: { properties: { retentionDays: 7 } } });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ properties: { retentionDays: 7 } }));
  });

  test("createOrUpdate rejects a missing body before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const client = createClient({ fetch: mock.fetch });
    const missingBody = undefined as unknown as { properties: { retentionDays: number } };

    await expect(client.createOrUpdate({ ...POLICY_SCOPE, body: missingBody })).rejects.toThrow(
      "body is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("encodes special characters in the dropped database id", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listByRestorableDroppedDatabase({
      ...SCOPE,
      restorableDroppedDatabaseId: "testdb,131403269876900000",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain(
      "restorableDroppedDatabases/testdb%2C131403269876900000/backupShortTermRetentionPolicies"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(POLICY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.get(POLICY_SCOPE);

    expect(result?.name).toBe("default");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.get(POLICY_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByRestorableDroppedDatabase(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(POLICY_SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("accepts a 202 accepted response for createOrUpdate", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({
      ...POLICY_SCOPE,
      body: { properties: { retentionDays: 14 } },
    });

    expect(result).toBeUndefined();
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listByRestorableDroppedDatabase({ ...SCOPE, subscriptionId: "" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.get(POLICY_SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.get(POLICY_SCOPE)).rejects.toThrow("Unsupported protocol");
  });

  test("aborts when the request exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return await new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        const timer = setTimeout(() => resolve(jsonResponse(POLICY)), 500);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.get(POLICY_SCOPE)).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("list tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [POLICY] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "sql_short_term_retention_list_by_restorable_dropped_database"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ value: [POLICY] });
    expect(mock.calls.length).toBe(1);
  });

  test("get tool returns the policy", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_short_term_retention_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(POLICY_SCOPE);
    expect(result).toEqual(POLICY);
  });

  test("update tool sends a PATCH with the retention body", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_short_term_retention_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ ...POLICY_SCOPE, body: { properties: { retentionDays: 21 } } });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("21");
  });

  test("create_or_update tool sends a PUT with the retention body", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_short_term_retention_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...POLICY_SCOPE, body: { properties: { retentionDays: 7 } } });
    expect(result).toEqual(POLICY);
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("tool handlers reject invalid input", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_short_term_retention_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ ...POLICY_SCOPE, policyName: "" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("GetPolicyInput requires every path parameter", () => {
    expect(GetPolicyInput.safeParse({ ...POLICY_SCOPE, policyName: undefined }).success).toBe(false);
    expect(GetPolicyInput.safeParse(POLICY_SCOPE).success).toBe(true);
  });

  test("GetPolicyInput rejects unknown properties", () => {
    expect(GetPolicyInput.safeParse({ ...POLICY_SCOPE, unexpected: true }).success).toBe(false);
  });

  test("UpdatePolicyInput and CreateOrUpdatePolicyInput require the body", () => {
    expect(UpdatePolicyInput.safeParse(POLICY_SCOPE).success).toBe(false);
    expect(CreateOrUpdatePolicyInput.safeParse(POLICY_SCOPE).success).toBe(false);
    expect(
      UpdatePolicyInput.safeParse({ ...POLICY_SCOPE, body: { properties: { retentionDays: 14 } } }).success
    ).toBe(true);
    expect(
      CreateOrUpdatePolicyInput.safeParse({ ...POLICY_SCOPE, body: { properties: { retentionDays: 14 } } })
        .success
    ).toBe(true);
  });

  test("the policy body schema rejects an unknown property", () => {
    expect(
      UpdatePolicyInput.safeParse({ ...POLICY_SCOPE, body: { properties: { bogus: 1 } } }).success
    ).toBe(false);
    expect(
      CreateOrUpdatePolicyInput.safeParse({ ...POLICY_SCOPE, body: { properties: { bogus: 1 } } }).success
    ).toBe(false);
    expect(UpdatePolicyInput.safeParse({ ...POLICY_SCOPE, body: { unknownTop: true } }).success).toBe(false);
  });
});
