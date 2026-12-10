import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedDatabaseSensitivityLabelsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SensitivityLabel,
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

const SUB = "00000000-1111-2222-3333-444444444444";
const RG = "myRG";
const INSTANCE = "myManagedInstanceName";
const DB = "myDatabase";

const expectedEndpoints = [
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/currentSensitivityLabels",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/recommendedSensitivityLabels",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}/disable",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}/enable",
];

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sorted(actual)).toEqual(sorted(expectedEndpoints));
    expect(new Set(actual).size).toBe(expectedEndpoints.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagedDatabaseSensitivityLabelsClient", () => {
  test("listCurrentByDatabase sends the OData filter and api-version", async () => {
    const payload = { value: [{ name: "current", properties: { labelName: "PII" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch, token: "tok" });
    const result = await client.listCurrentByDatabase(SUB, RG, INSTANCE, DB, { filter: "name eq 'current'" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Sql/managedInstances/${INSTANCE}/databases/${DB}/currentSensitivityLabels`
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'current'");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRecommendedByDatabase forwards paging and disabled-recommendation flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRecommendedByDatabase(SUB, RG, INSTANCE, DB, {
      includeDisabledRecommendations: true,
      skipToken: "next-page",
      filter: "isDisabled eq false",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/recommendedSensitivityLabels")).toBe(true);
    expect(url.searchParams.get("includeDisabledRecommendations")).toBe("true");
    expect(url.searchParams.get("$skipToken")).toBe("next-page");
    expect(url.searchParams.get("$filter")).toBe("isDisabled eq false");
  });

  test("get fills every path template parameter", async () => {
    const label: SensitivityLabel = { id: "label-id", name: "current", properties: { rank: "High" } };
    const { fetch, calls } = mockFetch(() => json(label));
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch });
    const result = await client.get(SUB, RG, INSTANCE, DB, "dbo", "myTable", "myColumn", "recommended");
    expect(result).toEqual(label);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Sql/managedInstances/${INSTANCE}/databases/${DB}/schemas/dbo/tables/myTable/columns/myColumn/sensitivityLabels/recommended`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body with the current label source", async () => {
    const body: SensitivityLabel = {
      properties: { labelName: "PII", informationType: "Email", rank: "Medium" },
    };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch });
    const result = await client.createOrUpdate(SUB, RG, INSTANCE, DB, "dbo", "t", "c", "current", body);
    expect(result).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/sensitivityLabels/current")).toBe(true);
  });

  test("delete, disableRecommendation and enableRecommendation resolve to void", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch });
    await expect(client.delete(SUB, RG, INSTANCE, DB, "dbo", "t", "c", "current")).resolves.toBeUndefined();
    await expect(client.disableRecommendation(SUB, RG, INSTANCE, DB, "dbo", "t", "c")).resolves.toBeUndefined();
    await expect(client.enableRecommendation(SUB, RG, INSTANCE, DB, "dbo", "t", "c")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/sensitivityLabels/recommended/disable")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/sensitivityLabels/recommended/enable")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCurrentByDatabase(SUB, RG, INSTANCE, DB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCurrentByDatabase(SUB, RG, INSTANCE, DB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch, maxRetries: 3 });
    await expect(client.listCurrentByDatabase(SUB, RG, INSTANCE, DB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch, maxRetries: 0 });
    await expect(client.listCurrentByDatabase(SUB, RG, INSTANCE, DB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal segments and missing parameters", async () => {
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.get(SUB, RG, INSTANCE, DB, "..", "t", "c", "current")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.get(SUB, RG, INSTANCE, DB, "", "t", "c", "current")).rejects.toThrow(
      "Missing path parameter"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new ManagedDatabaseSensitivityLabelsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/currentSensitivityLabels")).toThrow("Unsupported protocol");
    const injected = new ManagedDatabaseSensitivityLabelsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "value\r\nX-Evil: 1" },
    });
    await expect(injected.listCurrentByDatabase(SUB, RG, INSTANCE, DB)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ManagedDatabaseSensitivityLabelsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCurrentByDatabase(SUB, RG, INSTANCE, DB, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(sorted(keys)).toEqual(sorted(expectedEndpoints));
    expect(new Set(keys).size).toBe(expectedEndpoints.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_current handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "current" }] }));
    const tools = createMcpTools(new ManagedDatabaseSensitivityLabelsClient({ fetch }));
    const tool = tools.find((entry) => entry.name.endsWith("list_current_by_database"));
    if (!tool) {
      throw new Error("list_current_by_database tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      managedInstanceName: INSTANCE,
      databaseName: DB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"current"}]}');
    expect(calls).toHaveLength(1);
  });

  test("get handler validates the label source enum", async () => {
    const { fetch } = mockFetch(() => json({ name: "current" }));
    const server = createMcpServer(new ManagedDatabaseSensitivityLabelsClient({ fetch }));
    const invalid = await server.callTool("managed_database_sensitivity_labels_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      managedInstanceName: INSTANCE,
      databaseName: DB,
      schemaName: "dbo",
      tableName: "t",
      columnName: "c",
      sensitivityLabelSource: "invalid-source",
    });
    expect(invalid.isError).toBe(true);
  });

  test("create_or_update handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new ManagedDatabaseSensitivityLabelsClient({ fetch }));
    const failure = await server.callTool("managed_database_sensitivity_labels_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      managedInstanceName: INSTANCE,
      databaseName: DB,
      schemaName: "dbo",
      tableName: "t",
      columnName: "c",
      sensitivityLabelSource: "current",
      body: { properties: { labelName: "PII" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler resolves with an ok result", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new ManagedDatabaseSensitivityLabelsClient({ fetch }));
    const result = await server.callTool("managed_database_sensitivity_labels_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      managedInstanceName: INSTANCE,
      databaseName: DB,
      schemaName: "dbo",
      tableName: "t",
      columnName: "c",
      sensitivityLabelSource: "current",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(
      new ManagedDatabaseSensitivityLabelsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(expectedEndpoints.length);
  });
});
