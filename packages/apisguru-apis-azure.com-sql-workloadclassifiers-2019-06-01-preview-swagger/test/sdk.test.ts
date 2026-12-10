import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkloadClassifiersClient,
  createClient,
  type FetchLike,
  type WorkloadClassifier,
  type WorkloadClassifierKey,
  type WorkloadClassifierScope,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE: WorkloadClassifierScope = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "Default-SQL-SouthEastAsia",
  serverName: "testsvr",
  databaseName: "testdb",
  workloadGroupName: "wlm_workloadgroup",
};
const KEY: WorkloadClassifierKey = { ...SCOPE, workloadClassifierName: "wlm_classifier" };
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/Default-SQL-SouthEastAsia/providers/Microsoft.Sql/servers/testsvr/databases/testdb/workloadGroups/wlm_workloadgroup/workloadClassifiers`;
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers";
const CLASSIFIER: WorkloadClassifier = {
  id: `${BASE_PATH}/wlm_classifier`,
  name: "wlm_classifier",
  type: "Microsoft.Sql/servers/databases/workloadGroups/workloadClassifiers",
  properties: {
    context: "test_context",
    endTime: "14:00",
    importance: "high",
    label: "test_label",
    memberName: "dbo",
    startTime: "12:00",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `DELETE ${TEMPLATE_PATH}/{workloadClassifierName}`,
      `GET ${TEMPLATE_PATH}/{workloadClassifierName}`,
      `PUT ${TEMPLATE_PATH}/{workloadClassifierName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("WorkloadClassifiersClient", () => {
  test("listByWorkloadGroup targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [CLASSIFIER], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WorkloadClassifiersClient({ fetch, token: "secret-token" });
    const result = await client.listByWorkloadGroup(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("get resolves a single classifier by name", async () => {
    const { fetch, calls } = mockFetch(() => json(CLASSIFIER));
    const client = createClient({ fetch });
    const result = await client.get(KEY);
    expect(result).toEqual(CLASSIFIER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/wlm_classifier`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(CLASSIFIER, 201));
    const client = createClient({ fetch });
    const body: WorkloadClassifier = {
      properties: { memberName: "dbo", importance: "high" },
    };
    const created = await client.createOrUpdate(KEY, body);
    expect(created).toEqual(CLASSIFIER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("delete resolves on 200 and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch });
    await expect(client.delete(KEY)).resolves.toBeUndefined();
    await expect(client.delete(KEY)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLASSIFIER)
    );
    const client = new WorkloadClassifiersClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(KEY)).resolves.toEqual(CLASSIFIER);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new WorkloadClassifiersClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(KEY).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new WorkloadClassifiersClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get({ ...KEY, workloadClassifierName: "../secrets" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.get({ ...KEY, databaseName: "" })).rejects.toThrow("Missing path parameter");

    const malformed = new WorkloadClassifiersClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByWorkloadGroup(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new WorkloadClassifiersClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and rejects unknown keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CLASSIFIER] }));
    const tools = createMcpTools(new WorkloadClassifiersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workload_classifiers_list_by_workload_group");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...SCOPE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [CLASSIFIER] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE_PATH);

    const invalid = await tool.handler({ ...SCOPE, extra: true });
    expect(invalid.isError).toBe(true);
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new WorkloadClassifiersClient({ fetch }));
    const invalid = await server.callTool("workload_classifiers_get", { ...KEY, serverName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workload_classifiers_get", { ...KEY });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("createOrUpdate tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(CLASSIFIER));
    const server = createMcpServer(new WorkloadClassifiersClient({ fetch }));
    const result = await server.callTool("workload_classifiers_create_or_update", {
      ...KEY,
      body: { properties: { memberName: "dbo" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { memberName: "dbo" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("delete tool resolves to a null payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new WorkloadClassifiersClient({ fetch }));
    const result = await server.callTool("workload_classifiers_delete", { ...KEY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/wlm_classifier`);
  });
});
