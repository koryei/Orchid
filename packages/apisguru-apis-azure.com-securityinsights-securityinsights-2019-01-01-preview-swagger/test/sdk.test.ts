import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type WorkspaceScope,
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

const scope: WorkspaceScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "myRg",
  operationalInsightsResourceProvider: "Microsoft.OperationalInsights",
  workspaceName: "myWorkspace",
};

const WORKSPACE =
  `/subscriptions/${scope.subscriptionId}/resourceGroups/myRg` +
  `/providers/Microsoft.OperationalInsights/workspaces/myWorkspace/providers/Microsoft.SecurityInsights`;

const TEMPLATE_WORKSPACE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers" +
  "/{operationalInsightsResourceProvider}/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights";

describe("SDK endpoint manifest", () => {
  test("covers all 45 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(45);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.SecurityInsights/operations");
    expect(keys).toContain(`POST ${TEMPLATE_WORKSPACE}/entities/{entityId}/expand`);
    expect(keys).toContain(`PUT ${TEMPLATE_WORKSPACE}/settings/{settingsName}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("every operation id is dispatchable and unknown ids are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, scope });
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{(\w+)\}/g)) {
        if (match[1] !== undefined) {
          params[match[1]] = "value1";
        }
      }
      await client.call(endpoint.operationId, { params, body: {} });
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    expect(() => client.call("Does_Not_Exist")).toThrow("Unknown operation");
  });
});

describe("OrchidClient", () => {
  test("Operations_List sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.SecurityInsights/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.call("Operations_List")).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.SecurityInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("workspace-scoped calls expand every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, scope });
    await client.call("AlertRules_List");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${WORKSPACE}/alertRules`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("Cases_List forwards $filter, $orderby, $top and $skipToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, scope });
    await client.call("Cases_List", {
      query: {
        filter: "properties/status eq 'New'",
        orderBy: "properties/createdTimeUtc desc",
        top: 1,
        skipToken: "abc",
      },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${WORKSPACE}/cases`);
    expect(url.searchParams.get("$filter")).toBe("properties/status eq 'New'");
    expect(url.searchParams.get("$orderby")).toBe("properties/createdTimeUtc desc");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("$skipToken")).toBe("abc");
  });

  test("AlertRules_CreateOrUpdate PUTs the JSON body", async () => {
    const body = { kind: "Fusion", properties: { alertRuleTemplateName: "tpl", enabled: true } };
    const { fetch, calls } = mockFetch(() => json({ name: "rule1", kind: "Fusion" }));
    const client = new OrchidClient({ fetch, scope });
    const result = await client.call<{ name: string }>("AlertRules_CreateOrUpdate", {
      params: { ruleId: "rule1" },
      body,
    });
    expect(result.name).toBe("rule1");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE}/alertRules/rule1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("delete operations accept 200 and 204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, scope });
    await expect(client.call("Bookmarks_Delete", { params: { bookmarkId: "bk1" } })).resolves.toBeUndefined();
    await expect(client.call("OfficeConsents_Delete", { params: { consentId: "consent1" } })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${WORKSPACE}/officeConsents/consent1`);
  });

  test("Entities_Expand posts the expansion parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: { entities: [] } }));
    const client = new OrchidClient({ fetch, scope });
    await client.call("Entities_Expand", {
      params: { entityId: "entity1" },
      body: { expansionId: "e1d3d618-e11f-478b-98e3-bb381539a8e1" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE}/entities/entity1/expand`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ expansionId: "e1d3d618-e11f-478b-98e3-bb381539a8e1" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.call("Operations_List")).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.call("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing scope", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@example.test" })).toThrow("credentials");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, scope });
    expect(() => client.call("Bookmarks_Get", { params: { bookmarkId: "../etc/passwd" } })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ fetch: mockFetch(() => json({})).fetch }).call("AlertRules_List")).toThrow(
      "workspace scope"
    );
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
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("bookmarks_get handler executes the SDK call", async () => {
    const payload = { name: "bk1", properties: { displayName: "My bookmark", query: "SecurityEvent" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch, scope }));
    const tool = tools.find((entry) => entry.name === "bookmarks_get");
    if (!tool) {
      throw new Error("bookmarks_get tool missing");
    }
    const result = await tool.handler({ ...scope, bookmarkId: "bk1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE}/bookmarks/bk1`);
  });

  test("product_settings_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_settings_update", {
      ...scope,
      settingsName: "UEBA",
      body: { kind: "NotAKnownKind" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("product_settings_update", {
      ...scope,
      settingsName: "UEBA",
      body: { kind: "UebaSettings", properties: { isEnabled: true } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("cases_create_or_update handler requires the mandatory case properties", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "case1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, scope }));
    const missing = await server.callTool("cases_create_or_update", {
      ...scope,
      caseId: "case1",
      body: { properties: { title: "My case" } },
    });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("cases_create_or_update", {
      ...scope,
      caseId: "case1",
      body: {
        properties: {
          title: "My case",
          severity: "High",
          status: "New",
          startTimeUtc: "2019-01-01T13:00:30Z",
        },
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE}/cases/case1`);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-securityinsights-securityinsights-2019-01-01-preview-swagger");
    expect(server.version).toBe("2019-01-01-preview");
  });
});
