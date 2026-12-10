import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyCollection,
  type PolicyContract,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const ITEM = `${COLLECTION}/{policyId}`;
const COLLECTION_URL = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/policies`;
const ITEM_URL = `${COLLECTION_URL}/policy`;

const POLICY: PolicyContract = {
  id: `${ITEM_URL}`,
  name: "policy",
  type: "Microsoft.ApiManagement/service/policies",
  properties: {
    value: "<policies><inbound /><backend><forward-request /></backend><outbound /></policies>",
  },
};

const PAGE: PolicyCollection = {
  value: [POLICY],
  nextLink: "https://management.azure.com/next",
};

const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `DELETE ${ITEM}`,
      `GET ${ITEM}`,
      `HEAD ${ITEM}`,
      `PUT ${ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Policy_ListByService",
      "Policy_Delete",
      "Policy_Get",
      "Policy_GetEntityTag",
      "Policy_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listPolicies hits the policies collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listPolicies(base);
    expect(result.value?.[0]?.name).toBe("policy");
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_URL);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPolicy sends the format query and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 200, { ETag: "\"etag-1\"" }));
    const client = createClient({ fetch });
    const result = await client.getPolicy({ ...base, format: "rawxml" });
    expect(result.policy.properties?.value).toContain("<policies>");
    expect(result.etag).toBe("\"etag-1\"");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_URL);
    expect(url.searchParams.get("format")).toBe("rawxml");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getPolicyEntityTag issues a HEAD request and exposes the ETag", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: "W/\"etag-2\"" }));
    const client = new OrchidClient({ fetch });
    const state = await client.getPolicyEntityTag(base);
    expect(state.etag).toBe("W/\"etag-2\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_URL);
  });

  test("deletePolicy sends If-Match and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.deletePolicy({ ...base, ifMatch: "*" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_URL);
  });

  test("createOrUpdatePolicy PUTs the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201, { ETag: "\"etag-3\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePolicy({
      ...base,
      ifMatch: "\"etag-2\"",
      body: { properties: { value: POLICY.properties?.value ?? "", format: "rawxml" } },
    });
    expect(result.etag).toBe("\"etag-3\"");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-2\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { value: POLICY.properties?.value, format: "rawxml" },
    });
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch });
    await client.listPolicies(base, { apiVersion: "2020-06-01-preview" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listPolicies(base);
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicies(base).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicies(base)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicies(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listPolicies({ ...base, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listPolicies({ ...base, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects policy identifiers outside the OpenAPI enum", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getPolicy({ ...base, policyId: "other" as unknown as "policy" })
    ).rejects.toThrow("Invalid policyId");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listPolicies(base)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPolicies(base, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "policy_list_by_service"
    );
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(base);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COLLECTION_URL);
  });

  test("get, head, delete and put tool handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "HEAD") {
        return empty(200, { ETag: "\"e1\"" });
      }
      if (init?.method === "DELETE") {
        return empty(200);
      }
      if (init?.method === "PUT") {
        return json(POLICY, 200, { ETag: "\"e2\"" });
      }
      expect(url.pathname).toBe(ITEM_URL);
      return json(POLICY, 200, { ETag: "\"e3\"" });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const get = await server.callTool("policy_get", { ...base, format: "rawxml" });
    const head = await server.callTool("policy_get_entity_tag", base);
    const del = await server.callTool("policy_delete", { ...base, ifMatch: "*" });
    const put = await server.callTool("policy_create_or_update", {
      ...base,
      body: { properties: { value: "<policies />" } },
    });
    for (const result of [get, head, del, put]) {
      expect(result.isError).toBeUndefined();
    }
    expect(JSON.parse(head.content[0]?.text ?? "{}").etag).toBe("\"e1\"");
    expect(JSON.parse(del.content[0]?.text ?? "{}").deleted).toBe(true);
    expect(JSON.parse(put.content[0]?.text ?? "{}").etag).toBe("\"e2\"");
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD", "DELETE", "PUT"]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAGE)).fetch }));
    const invalid = await server.callTool("policy_get", { subscriptionId: SUB, resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("policy_list_by_service", base);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
