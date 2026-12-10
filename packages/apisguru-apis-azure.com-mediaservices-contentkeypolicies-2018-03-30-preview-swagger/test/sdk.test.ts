import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContentKeyPolicy,
  type ContentKeyPolicyProperties,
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

const SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "contoso";
const ACCOUNT = "contosomedia";
const POLICY_NAME = "PolicyWithMultipleOptions";

const TEMPLATE_ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}/contentKeyPolicies";
const TEMPLATE_POLICY_PATH = `${TEMPLATE_ACCOUNT_PATH}/{contentKeyPolicyName}`;

const ACCOUNT_PATH =
  `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}` +
  `/providers/Microsoft.Media/mediaServices/${ACCOUNT}/contentKeyPolicies`;
const POLICY_PATH = `${ACCOUNT_PATH}/${POLICY_NAME}`;

const PROPERTIES: ContentKeyPolicyProperties = {
  created: "2015-12-01T00:00:00Z",
  description: "A policy with multiple options.",
  lastModified: "2016-12-02T00:00:00Z",
  options: [
    {
      configuration: { "@odata.type": "#Microsoft.Media.ContentKeyPolicyClearKeyConfiguration" },
      policyOptionId: "caf1e28c-8288-4301-8c46-c0f9312c512f",
      restriction: { "@odata.type": "#Microsoft.Media.ContentKeyPolicyOpenRestriction" },
    },
  ],
  policyId: "ed7f3d1b-cfa7-4181-b966-e0b3027eec3a",
};

const POLICY: ContentKeyPolicy = {
  id: POLICY_PATH,
  name: POLICY_NAME,
  type: "Microsoft.Media/mediaservices/contentKeyPolicies",
  properties: PROPERTIES,
};

const BASE_PARAMS = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  accountName: ACCOUNT,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE_ACCOUNT_PATH}`,
      `DELETE ${TEMPLATE_POLICY_PATH}`,
      `GET ${TEMPLATE_POLICY_PATH}`,
      `PATCH ${TEMPLATE_POLICY_PATH}`,
      `PUT ${TEMPLATE_POLICY_PATH}`,
      `POST ${TEMPLATE_POLICY_PATH}/getPolicyPropertiesWithSecrets`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("contentKeyPoliciesList forwards OData query options and decodes the collection", async () => {
    const collection = { value: [POLICY], "@odata.nextLink": "https://next" };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.contentKeyPoliciesList({
      ...BASE_PARAMS,
      filter: "properties/lastModified gt 2016-06-01",
      top: 25,
      orderby: "properties/lastModified",
    });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(ACCOUNT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-03-30-preview");
    expect(url.searchParams.get("$filter")).toBe("properties/lastModified gt 2016-06-01");
    expect(url.searchParams.get("$top")).toBe("25");
    expect(url.searchParams.get("$orderby")).toBe("properties/lastModified");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("contentKeyPoliciesGet percent-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    const policy = await client.contentKeyPoliciesGet({
      ...BASE_PARAMS,
      contentKeyPolicyName: "policy/with space",
    });
    expect(policy).toEqual(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ACCOUNT_PATH}/policy%2Fwith%20space`);
    expect(url.searchParams.get("api-version")).toBe("2018-03-30-preview");
  });

  test("contentKeyPoliciesCreateOrUpdate sends the policy as a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.contentKeyPoliciesCreateOrUpdate({
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
      body: POLICY,
    });
    expect(created).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(POLICY);
  });

  test("contentKeyPoliciesUpdate issues a PATCH with the request body", async () => {
    const updated: ContentKeyPolicy = {
      ...POLICY,
      properties: { ...PROPERTIES, description: "Updated" },
    };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch });
    const result = await client.contentKeyPoliciesUpdate({
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
      body: updated,
    });
    expect(result.properties?.description).toBe("Updated");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(updated);
  });

  test("contentKeyPoliciesDelete resolves to undefined on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.contentKeyPoliciesDelete({ ...BASE_PARAMS, contentKeyPolicyName: POLICY_NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_PATH);
  });

  test("contentKeyPoliciesGetPolicyPropertiesWithSecrets posts to the secrets route", async () => {
    const { fetch, calls } = mockFetch(() => json(PROPERTIES));
    const client = new OrchidClient({ fetch });
    const result = await client.contentKeyPoliciesGetPolicyPropertiesWithSecrets({
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
    });
    expect(result.policyId).toBe(PROPERTIES.policyId);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${POLICY_PATH}/getPolicyPropertiesWithSecrets`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.contentKeyPoliciesGet({ ...BASE_PARAMS, contentKeyPolicyName: POLICY_NAME })
    ).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting retries", async () => {
    const errorBody = { error: { code: "NotFound", message: "missing" } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .contentKeyPoliciesGet({ ...BASE_PARAMS, contentKeyPolicyName: POLICY_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.contentKeyPoliciesList(BASE_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.contentKeyPoliciesGet({ ...BASE_PARAMS, contentKeyPolicyName: POLICY_NAME })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.contentKeyPoliciesList(BASE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/contentKeyPolicies")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      httpClient.contentKeyPoliciesList({ ...BASE_PARAMS, subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [POLICY] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "content_key_policies_list");
    if (!tool) {
      throw new Error("content_key_policies_list tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [POLICY] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
    const invalid = await tool.handler({ ...BASE_PARAMS, top: -1 });
    expect(invalid.isError).toBe(true);
  });

  test("get tool reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("content_key_policies_get", {
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create and update tools require a policy body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("content_key_policies_create_or_update", {
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
    });
    expect(missing.isError).toBe(true);
    const created = await server.callTool("content_key_policies_create_or_update", {
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
      body: POLICY,
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("content_key_policies_update", {
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
      body: POLICY,
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
  });

  test("delete and secrets tools reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json(PROPERTIES)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("content_key_policies_delete", {
      ...BASE_PARAMS,
      contentKeyPolicyName: POLICY_NAME,
    });
    expect(deleted.isError).toBeUndefined();
    const secrets = await server.callTool(
      "content_key_policies_get_policy_properties_with_secrets",
      { ...BASE_PARAMS, contentKeyPolicyName: POLICY_NAME }
    );
    expect(secrets.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
