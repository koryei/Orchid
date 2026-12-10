import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type FetchLike,
} from "../src/index";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall, attempt: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(26);
    expect(keys.has("GET /providers/Microsoft.DataLakeStore/operations")).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}"
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("builds the operations list URL with api-version and parses JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ value: [{ name: "Microsoft.DataLakeStore/operations/read" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.operationsList();
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.DataLakeStore/operations?api-version=2016-11-01"
    );
    expect(result).toEqual({ value: [{ name: "Microsoft.DataLakeStore/operations/read" }] });
  });

  test("expands path parameters and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "acct" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    await client.accountsGet({ resourceGroupName: "my group", accountName: "acct/1" });
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUB}/resourceGroups/my%20group/providers/Microsoft.DataLakeStore/accounts/acct%2F1?api-version=2016-11-01`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("sends JSON bodies for PUT, PATCH and POST operations", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { resourceGroupName: "rg", accountName: "acct", body: { location: "eastus2" } };
    await client.accountsCreate(scope);
    await client.accountsUpdate(scope);
    await client.accountsCheckNameAvailability({ location: "EastUS2", body: { name: "acct" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "POST"]);
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "eastus2" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[2]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.DataLakeStore/locations/EastUS2/checkNameAvailability?api-version=2016-11-01`
    );
  });

  test("passes OData list query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.accountsList({ filter: "name eq 'a'", top: 5, count: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2016-11-01");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1
        ? jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" })
        : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.virtualNetworkRulesListByAccount({ resourceGroupName: "rg", accountName: "acct" });
    expect(calls.length).toBe(2);
    expect(result).toEqual({ value: [] });
  });

  test("throws ApiError with status for non-retryable failures", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: "nope" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    let caught: unknown = null;
    try {
      await client.firewallRulesGet({ resourceGroupName: "rg", accountName: "acct", firewallRuleName: "rule" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });

  test("returns undefined for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.accountsDelete({ resourceGroupName: "rg", accountName: "acct" });
    expect(result).toBeUndefined();
  });

  test("rejects requests without a subscription id", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch });
    let message = "";
    try {
      await client.accountsGet({ resourceGroupName: "rg", accountName: "acct" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("subscriptionId is required");
  });

  test("keeps every request on the configured origin (SSRF)", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    expect(client.buildUrl("/providers/../../subscriptions").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("//evil.test/steal").hostname).toBe("management.azure.com");
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/x")).toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    let message = "";
    try {
      await client.operationsList();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Invalid CRLF sequence");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    }
  });

  test("validates required and optional tool input fields", () => {
    const operations = MCP_TOOLS.find((tool) => tool.name === "operations_list");
    expect(operations?.inputSchema.safeParse({}).success).toBe(true);
    const accounts = MCP_TOOLS.find((tool) => tool.name === "accounts_list");
    expect(accounts?.inputSchema.safeParse({ top: 3 }).success).toBe(true);
    expect(accounts?.inputSchema.safeParse({ top: "three" }).success).toBe(false);
    const get = MCP_TOOLS.find((tool) => tool.name === "accounts_get");
    expect(get?.inputSchema.safeParse({ resourceGroupName: "rg" }).success).toBe(false);
  });

  test("handlers execute the bound SDK client", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "DELETE" ? new Response(null, { status: 200 }) : jsonResponse({ name: "acct" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const tools = createMcpTools(client);
    const get = tools.find((tool) => tool.name === "accounts_get");
    const del = tools.find((tool) => tool.name === "accounts_delete");
    const getResult = await get?.handler({ resourceGroupName: "rg", accountName: "acct" });
    const delResult = await del?.handler({ resourceGroupName: "rg", accountName: "acct" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(getResult?.content[0]?.text).toBe(JSON.stringify({ name: "acct" }));
    expect(delResult?.content[0]?.text).toBe("OK");
  });

  test("handler reports validation errors without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("accounts_get", { resourceGroupName: 42 });
    expect(result.isError).toBe(true);
    expect(calls.length).toBe(0);
  });

  test("handler reports API errors with their HTTP status", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("firewall_rules_list_by_account", {
      resourceGroupName: "rg",
      accountName: "acct",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403: ")).toBe(true);
  });

  test("server lists tools and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    expect(server.listTools().length).toBe(26);
    expect(server.name).toBe("apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger");
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
  });
});
