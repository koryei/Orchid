import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DataMaskingPolicy,
  type DataMaskingRule,
  type DataMaskingRuleListResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const IDS = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "sqlcrudtest-6852",
  serverName: "sqlcrudtest-2080",
  databaseName: "sqlcrudtest-331",
  dataMaskingPolicyName: "Default",
} as const;

const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers" +
  "/{serverName}/databases/{databaseName}/dataMaskingPolicies/{dataMaskingPolicyName}";

const POLICY_PATH =
  `/subscriptions/${IDS.subscriptionId}/resourceGroups/${IDS.resourceGroupName}` +
  `/providers/Microsoft.Sql/servers/${IDS.serverName}/databases/${IDS.databaseName}` +
  `/dataMaskingPolicies/${IDS.dataMaskingPolicyName}`;

const POLICY: DataMaskingPolicy = {
  id: POLICY_PATH,
  location: "Central US",
  name: "Default",
  properties: {
    applicationPrincipals: "",
    dataMaskingState: "Enabled",
    exemptPrincipals: "",
    maskingLevel: "",
  },
  type: "Microsoft.Sql/servers/databases/dataMaskingPolicies",
};

const RULE: DataMaskingRule = {
  id: `${POLICY_PATH}/rules/rule1`,
  location: "Central US",
  properties: {
    columnName: "test1",
    id: "dbo_Table_1_test1",
    maskingFunction: "Text",
    prefixSize: "1",
    replacementString: "asdf",
    ruleState: "Enabled",
    schemaName: "dbo",
    suffixSize: "0",
    tableName: "Table_1",
  },
  type: "Microsoft.Sql/servers/databases/dataMaskingPolicies/rules",
};

const RULE_LIST: DataMaskingRuleListResult = { value: [RULE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}/rules`,
      `PUT ${POLICY_TEMPLATE}/rules/{dataMaskingRuleName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("dataMaskingPoliciesGet hits the policy path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    const result = await client.dataMaskingPoliciesGet(IDS);
    expect(result).toEqual(POLICY);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("dataMaskingPoliciesCreateOrUpdate issues PUT with the JSON body", async () => {
    const updated: DataMaskingPolicy = {
      ...POLICY,
      properties: { dataMaskingState: "Disabled", exemptPrincipals: "testuser;" },
    };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.dataMaskingPoliciesCreateOrUpdate({
      ...IDS,
      body: updated,
    });
    expect(result.properties?.dataMaskingState).toBe("Disabled");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(updated);
  });

  test("dataMaskingRulesListByDatabase GETs the rules collection", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.dataMaskingRulesListByDatabase(IDS);
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.properties?.maskingFunction).toBe("Text");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${POLICY_PATH}/rules`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("dataMaskingRulesCreateOrUpdate PUTs to the named rule path", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.dataMaskingRulesCreateOrUpdate({
      ...IDS,
      dataMaskingRuleName: "rule1",
      body: RULE,
    });
    expect(result.properties?.schemaName).toBe("dbo");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${POLICY_PATH}/rules/rule1`);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RULE);
  });

  test("encodes path parameters and rejects empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    await client.dataMaskingPoliciesGet({ ...IDS, databaseName: "db name" });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/databases/db%20name/");
    expect(() => client.dataMaskingPoliciesGet({ ...IDS, serverName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.dataMaskingPoliciesGet(IDS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.dataMaskingRulesListByDatabase(IDS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.dataMaskingPoliciesGet(IDS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.dataMaskingPoliciesGet(IDS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and keeps requests on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(httpsClient.buildUrl("//evil.test/steal").origin).toBe("https://management.azure.com");
    expect(httpsClient.buildUrl("/subscriptions", { next: "https://evil.test/steal" }).searchParams.get("next")).toBe(
      "https://evil.test/steal"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.dataMaskingPoliciesGet(IDS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}/rules`,
      `PUT ${POLICY_TEMPLATE}/rules/{dataMaskingRuleName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("data_masking_policies_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "data_masking_policies_get");
    if (!tool) {
      throw new Error("data_masking_policies_get tool missing");
    }
    const result = await tool.handler(IDS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY));
  });

  test("data_masking_rules_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("data_masking_rules_create_or_update", {
      ...IDS,
      dataMaskingRuleName: "rule1",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("data_masking_rules_create_or_update", {
      ...IDS,
      dataMaskingRuleName: "rule1",
      body: RULE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("data_masking_rules_list_by_database returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(RULE_LIST)).fetch })
    );
    const ok = await server.callTool("data_masking_rules_list_by_database", IDS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RULE_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("data_masking_policies_create_or_update forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "data_masking_policies_create_or_update");
    if (!tool) {
      throw new Error("data_masking_policies_create_or_update tool missing");
    }
    const result = await tool.handler({ ...IDS, body: POLICY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.dataMaskingState).toBe("Enabled");
  });

  test("rejects an invalid data masking policy enum value", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(POLICY)).fetch })
    );
    const result = await server.callTool("data_masking_policies_get", {
      ...IDS,
      dataMaskingPolicyName: "NotDefault",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
