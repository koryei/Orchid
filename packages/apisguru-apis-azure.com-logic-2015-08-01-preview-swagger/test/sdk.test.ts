import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IntegrationAccount,
  type IntegrationAccountAgreement,
  type IntegrationAccountListResult,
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

const ACCOUNT: IntegrationAccount = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc",
  location: "westus",
  name: "acc",
  type: "Microsoft.Logic/integrationAccounts",
};

const ACCOUNT_LIST: IntegrationAccountListResult = { value: [ACCOUNT], nextLink: "https://next" };

const AGREEMENT: IntegrationAccountAgreement = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc/agreements/agr",
  name: "agr",
  properties: { agreementType: "X12", hostPartner: "host", guestPartner: "guest" },
};

const ACCOUNT_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  integrationAccountName: "acc",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(27);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/integrationAccounts");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/listCallbackUrl"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("integrationAccountsListBySubscription sends api-version and $top", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.integrationAccountsListBySubscription({
      subscriptionId: "sub",
      top: 5,
    });
    expect(result).toEqual(ACCOUNT_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Logic/integrationAccounts");
    expect(url.searchParams.get("api-version")).toBe("2015-08-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("integrationAccountsGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = createClient({ fetch });
    const result = await client.integrationAccountsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      integrationAccountName: "acc",
    });
    expect(result).toEqual(ACCOUNT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Logic/integrationAccounts/acc"
    );
  });

  test("integrationAccountsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.integrationAccountsCreateOrUpdate(ACCOUNT_PARAMS, {
      location: "westus",
      sku: { name: "Standard" },
    });
    expect(result).toEqual(ACCOUNT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Standard" } });
  });

  test("integrationAccountsUpdate issues PATCH on the account path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    await client.integrationAccountsUpdate(ACCOUNT_PARAMS, { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc"
    );
  });

  test("integrationAccountsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.integrationAccountsDelete(ACCOUNT_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("integrationAccountsListCallbackUrl posts the parameters and returns the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "https://callback.example" }));
    const client = new OrchidClient({ fetch });
    const result = await client.integrationAccountsListCallbackUrl(ACCOUNT_PARAMS, {
      NotAfter: "2030-01-01T00:00:00Z",
    });
    expect(result).toEqual({ value: "https://callback.example" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ NotAfter: "2030-01-01T00:00:00Z" });
  });

  test("integrationAccountAgreementsList applies $filter and returns agreements", async () => {
    const payload = { value: [AGREEMENT] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.integrationAccountAgreementsList({
      ...ACCOUNT_PARAMS,
      filter: "agreementType eq 'X12'",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/integrationAccounts/acc/agreements")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("agreementType eq 'X12'");
  });

  test("integrationAccountAgreementsCreateOrUpdate PUTs the agreement body", async () => {
    const { fetch, calls } = mockFetch(() => json(AGREEMENT));
    const client = new OrchidClient({ fetch });
    const result = await client.integrationAccountAgreementsCreateOrUpdate(
      { ...ACCOUNT_PARAMS, agreementName: "agr" },
      AGREEMENT
    );
    expect(result).toEqual(AGREEMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/agreements/agr")).toBe(true);
  });

  test("child list operations hit their collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.integrationAccountCertificatesList(ACCOUNT_PARAMS);
    await client.integrationAccountMapsList(ACCOUNT_PARAMS);
    await client.integrationAccountPartnersList(ACCOUNT_PARAMS);
    await client.integrationAccountSchemasList(ACCOUNT_PARAMS);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc/certificates",
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc/maps",
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc/partners",
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/integrationAccounts/acc/schemas",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.integrationAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.integrationAccountsGet(ACCOUNT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.integrationAccountsGet(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.integrationAccountsGet(ACCOUNT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Logic/integrationAccounts")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.integrationAccountsGet({ ...ACCOUNT_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.integrationAccountsGet(ACCOUNT_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("integration_accounts_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "integration_accounts_get");
    if (!tool) {
      throw new Error("integration_accounts_get tool missing");
    }
    const result = await tool.handler(ACCOUNT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(calls[0]?.method).toBe("GET");
  });

  test("integration_accounts_list_by_resource_group returns serialized data", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCOUNT_LIST)).fetch }));
    const ok = await server.callTool("integration_accounts_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
    expect(server.listTools()).toHaveLength(27);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("integration_accounts_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("integration_accounts_get", ACCOUNT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools produce an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("integration_account_maps_delete serializes the empty 204 result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "integration_account_maps_delete");
    if (!tool) {
      throw new Error("integration_account_maps_delete tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT_PARAMS, mapName: "map1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
