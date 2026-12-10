import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MANAGEMENT_POLICY_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccountManagementPolicies,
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

const POLICY_RESPONSE: StorageAccountManagementPolicies = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto288/managementPolicies/default",
  name: "DefaultManagementPolicy",
  type: "Microsoft.Storage/storageAccounts/managementPolicies",
  properties: {
    lastModifiedTime: "2018-06-08T03:01:55.7168089Z",
    policy: {
      rules: [
        {
          name: "olcmtest",
          type: "Lifecycle",
          definition: {
            actions: {
              baseBlob: { tierToCool: { daysAfterModificationGreaterThan: 30 } },
              snapshot: { delete: { daysAfterCreationGreaterThan: 30 } },
            },
            filters: { blobTypes: ["blockBlob"], prefixMatch: ["olcmtestcontainer"] },
          },
        },
      ],
      version: "0.5",
    },
  },
};

const SET_BODY = {
  properties: {
    policy: {
      rules: [{ name: "olcmtest", type: "Lifecycle" }],
      version: "0.5",
    },
  },
};

const BASE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "res6977",
  accountName: "sto2527",
  managementPolicyName: "default",
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `DELETE ${MANAGEMENT_POLICY_PATH}`,
      `GET ${MANAGEMENT_POLICY_PATH}`,
      `PUT ${MANAGEMENT_POLICY_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "ManagementPolicies_Delete",
      "ManagementPolicies_Get",
      "ManagementPolicies_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("managementPoliciesGet hits the policy path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.managementPoliciesGet(BASE_PARAMS);
    expect(result).toEqual(POLICY_RESPONSE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/res6977/providers/Microsoft.Storage/storageAccounts/sto2527/managementPolicies/default"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managementPoliciesCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_RESPONSE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.managementPoliciesCreateOrUpdate({
      ...BASE_PARAMS,
      apiVersion: "2018-03-01-preview",
      body: SET_BODY,
    });
    expect(result).toEqual(POLICY_RESPONSE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(SET_BODY));
  });

  test("managementPoliciesDelete issues DELETE and tolerates 204 no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.managementPoliciesDelete(BASE_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(1);
  });

  test("encodes path parameters and rejects empty or dot segments", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_RESPONSE));
    const client = new OrchidClient({ fetch });
    await client.managementPoliciesGet({ ...BASE_PARAMS, resourceGroupName: "res 6977" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/res%206977/");
    expect(() => client.managementPoliciesGet({ ...BASE_PARAMS, accountName: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.managementPoliciesGet({ ...BASE_PARAMS, subscriptionId: ".." })).toThrow(
      "Invalid path parameter (dot segment)"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.managementPoliciesGet(BASE_PARAMS)).resolves.toEqual(POLICY_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.managementPoliciesGet(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.managementPoliciesDelete(BASE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.managementPoliciesGet(BASE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(MANAGEMENT_POLICY_PATH)).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("//evil.example/path")).toThrow("URL origin mismatch");
    expect(httpsClient.buildUrl(MANAGEMENT_POLICY_PATH).origin).toBe("https://management.azure.com");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(POLICY_RESPONSE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.managementPoliciesGet(BASE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.managementPoliciesGet(BASE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("honours a custom baseUrl and apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_RESPONSE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/", apiVersion: "2099-01-01" });
    await client.managementPoliciesGet(BASE_PARAMS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${MANAGEMENT_POLICY_PATH}`,
      `PUT ${MANAGEMENT_POLICY_PATH}`,
      `DELETE ${MANAGEMENT_POLICY_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("management_policies_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "management_policies_get");
    if (!tool) {
      throw new Error("management_policies_get tool missing");
    }
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_RESPONSE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("management_policies_create_or_update validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_RESPONSE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("management_policies_create_or_update", BASE_PARAMS);
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("management_policies_create_or_update", {
      ...BASE_PARAMS,
      body: SET_BODY,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(SET_BODY));
  });

  test("rejects an invalid managementPolicyName and an invalid accountName", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(POLICY_RESPONSE)).fetch }));
    const badPolicy = await server.callTool("management_policies_get", {
      ...BASE_PARAMS,
      managementPolicyName: "not-default",
    });
    expect(badPolicy.isError).toBe(true);
    const badAccount = await server.callTool("management_policies_get", { ...BASE_PARAMS, accountName: "ab" });
    expect(badAccount.isError).toBe(true);
  });

  test("reports HTTP failures and unknown tools as errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("management_policies_get", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });

  test("management_policies_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "management_policies_delete");
    if (!tool) {
      throw new Error("management_policies_delete tool missing");
    }
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
