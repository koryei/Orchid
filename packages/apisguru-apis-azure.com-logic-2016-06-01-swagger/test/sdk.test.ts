import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, TOOL_INPUT_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const INTEGRATION_ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts";
const WORKFLOWS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows";
const WORKFLOW = `${WORKFLOWS}/{workflowName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(97);
    expect(new Set(keys).size).toBe(97);
    expect(keys).toContain(`POST ${WORKFLOW}/runs/{runName}/cancel`);
    expect(keys).toContain(`GET ${WORKFLOW}/triggers/{triggerName}/schemas/json`);
    expect(
      keys.filter((key) => key === `PUT ${INTEGRATION_ACCOUNTS}/{integrationAccountName}`)
    ).toHaveLength(1);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fills path parameters, defaults api-version and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "ia-1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "token-1" });
    const result = await client.call("GET", INTEGRATION_ACCOUNTS, { resourceGroupName: "rg-prod" });
    expect(result).toEqual({ value: [{ name: "ia-1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-prod/providers/Microsoft.Logic/integrationAccounts"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("percent-encodes path segments and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, subscriptionId: "sub/2" });
    await client.call(
      "GET",
      `${INTEGRATION_ACCOUNTS}/{integrationAccountName}/agreements`,
      { resourceGroupName: "rg 1", integrationAccountName: "a/../b" },
      { query: { $top: 5, $filter: "AgreementType eq 'AS2'" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2F2/resourceGroups/rg%201/providers/Microsoft.Logic/integrationAccounts/a%2F..%2Fb/agreements"
    );
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("AgreementType eq 'AS2'");
  });

  test("serializes JSON bodies for PUT operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "wf-1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const payload = { location: "westeurope", properties: { state: "Enabled" } };
    const result = await client.call("PUT", WORKFLOW, { resourceGroupName: "rg", workflowName: "wf-1" }, {
      body: payload,
    });
    expect(result).toEqual({ name: "wf-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", WORKFLOWS, { resourceGroupName: "rg" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("GET", WORKFLOWS, { resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("GET", WORKFLOWS, {})).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.segment("")).toThrow("Path segment must not be empty");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.call("GET", WORKFLOWS, { resourceGroupName: "rg" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", headers: { "X-Test": "a\r\nb" } });
    await expect(client.call("GET", WORKFLOWS, { resourceGroupName: "rg" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(97);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(97);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ surprise: true }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from operationIds", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(97);
    expect(names).toContain("workflow_runs_cancel");
    expect(names).toContain("integration_accounts_get");
    expect(names).toContain("workflow_triggers_get_schema_json");
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "wf-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "workflows_list_by_resource_group");
    if (!tool) {
      throw new Error("workflows_list_by_resource_group tool missing");
    }
    const result = await tool.handler({ pathParams: { resourceGroupName: "rg" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "wf-1" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/resourceGroups/rg/providers/Microsoft.Logic/workflows");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("workflows_list_by_resource_group", { pathParams: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workflows_list_by_resource_group", {
      pathParams: { resourceGroupName: "rg" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(97);
    expect(TOOL_INPUT_SCHEMA.safeParse({ query: { $top: 3 } }).success).toBe(true);
    expect(TOOL_INPUT_SCHEMA.safeParse({ pathParams: { resourceGroupName: "" } }).success).toBe(false);
  });
});
