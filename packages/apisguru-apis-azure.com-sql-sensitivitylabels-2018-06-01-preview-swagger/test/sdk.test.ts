import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SensitivityLabel,
  type SensitivityLabelListResult,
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

const DB = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "myRG",
  serverName: "myServer",
  databaseName: "myDatabase",
};

const SPEC_DB_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const SPEC_COLUMN_PATH = `${SPEC_DB_PATH}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`;

const DB_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/myRG/providers/Microsoft.Sql/servers/myServer/databases/myDatabase";

const COLUMN = {
  ...DB,
  schemaName: "dbo",
  tableName: "myTable",
  columnName: "myColumn",
};

const LABEL: SensitivityLabel = {
  id: `${DB_PATH}/schemas/dbo/tables/myTable/columns/myColumn/sensitivityLabels/current`,
  name: "current",
  type: "Microsoft.Sql/servers/databases/schemas/tables/columns/sensitivityLabels",
  properties: { informationType: "PhoneNumber", labelName: "PII" },
};

const LABEL_LIST: SensitivityLabelListResult = { value: [LABEL] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SPEC_DB_PATH}/currentSensitivityLabels`,
      `GET ${SPEC_DB_PATH}/recommendedSensitivityLabels`,
      `DELETE ${SPEC_COLUMN_PATH}`,
      `GET ${SPEC_COLUMN_PATH}`,
      `PUT ${SPEC_COLUMN_PATH}`,
      `GET ${SPEC_DB_PATH}/sensitivityLabels`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCurrentByDatabase sends $filter, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(LABEL_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listCurrentByDatabase({ ...DB, filter: "name eq 'current'" });
    expect(result).toEqual(LABEL_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${DB_PATH}/currentSensitivityLabels`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'current'");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listRecommendedByDatabase and listByDatabase hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(LABEL_LIST));
    const client = createClient({ fetch });
    await client.listRecommendedByDatabase(DB);
    await client.listByDatabase({ ...DB, apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DB_PATH}/recommendedSensitivityLabels`);
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`${DB_PATH}/sensitivityLabels`);
    expect(second.searchParams.get("api-version")).toBe("2019-01-01");
    expect(second.searchParams.has("$filter")).toBe(false);
  });

  test("getLabel encodes every path segment and accepts the recommended source", async () => {
    const { fetch, calls } = mockFetch(() => json(LABEL));
    const client = new OrchidClient({ fetch });
    const result = await client.getLabel({
      ...COLUMN,
      schemaName: "dbo prod",
      sensitivityLabelSource: "recommended",
    });
    expect(result).toEqual(LABEL);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      `${DB_PATH}/schemas/dbo%20prod/tables/myTable/columns/myColumn/sensitivityLabels/recommended`
    );
  });

  test("createOrUpdateLabel issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(LABEL, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateLabel({
      ...COLUMN,
      sensitivityLabelSource: "current",
      body: { properties: { informationType: "PhoneNumber", labelName: "PII" } },
    });
    expect(result.properties?.labelName).toBe("PII");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { informationType: "PhoneNumber", labelName: "PII" },
    });
  });

  test("deleteLabel tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteLabel({ ...COLUMN, sensitivityLabelSource: "current" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${DB_PATH}/schemas/dbo/tables/myTable/columns/myColumn/sensitivityLabels/current`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(LABEL_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByDatabase(DB)).resolves.toEqual(LABEL_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCurrentByDatabase(DB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 404 errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLabel({ ...COLUMN, sensitivityLabelSource: "current" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByDatabase(DB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() => client.listByDatabase({ ...DB, serverName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LABEL_LIST));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(client.listByDatabase(DB)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByDatabase({ ...DB, signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(`GET ${SPEC_DB_PATH}/currentSensitivityLabels`);
    expect(keys).toContain(`GET ${SPEC_DB_PATH}/recommendedSensitivityLabels`);
    expect(keys).toContain(`GET ${SPEC_DB_PATH}/sensitivityLabels`);
    expect(keys).toContain(`GET ${SPEC_COLUMN_PATH}`);
    expect(keys).toContain(`PUT ${SPEC_COLUMN_PATH}`);
    expect(keys).toContain(`DELETE ${SPEC_COLUMN_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_current handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LABEL_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sensitivity_labels_list_current_by_database");
    if (!tool) {
      throw new Error("current labels tool missing");
    }
    const result = await tool.handler({ ...DB, filter: "name eq 'current'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LABEL_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("name eq 'current'");
  });

  test("get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sensitivity_labels_get", { ...COLUMN });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("sensitivity_labels_get", {
      ...COLUMN,
      sensitivityLabelSource: "current",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler sends the PUT body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(LABEL));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("sensitivity_labels_create_or_update", {
      ...COLUMN,
      sensitivityLabelSource: "current",
      body: { properties: { labelName: "PII" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { labelName: "PII" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("delete handler deletes and serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sensitivity_labels_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler({ ...COLUMN, sensitivityLabelSource: "current" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
