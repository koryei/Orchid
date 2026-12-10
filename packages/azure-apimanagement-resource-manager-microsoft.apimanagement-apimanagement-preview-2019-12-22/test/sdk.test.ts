import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  POLICY,
  POLICY_ID,
  POLICY_PAGE,
  POLICY_PATH,
  POLICY_TEMPLATE,
  POLICY_VALUE,
  POLICIES_PATH,
  POLICIES_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const POLICY_SCOPE = { ...SCOPE, policyId: POLICY_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POLICIES_TEMPLATE}`,
      `HEAD ${POLICY_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
      `DELETE ${POLICY_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Policy_ListByService",
      "Policy_GetEntityTag",
      "Policy_Get",
      "Policy_CreateOrUpdate",
      "Policy_Delete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("policyListByService hits the policies collection with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.policyListByService(SCOPE);
    expect(result).toEqual(POLICY_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(POLICIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards $top and $skip query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.policyListByService({ ...SCOPE, top: 10, skip: 5 });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("omits undefined optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch }).policyListByService(SCOPE);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.has("format")).toBe(false);
  });

  test("policyGet returns the policy entity and forwards the export format", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const result = await new OrchidClient({ fetch }).policyGet({ ...POLICY_SCOPE, format: "rawxml" });
    expect(result).toEqual(POLICY);
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.url.searchParams.get("format")).toBe("rawxml");
    expect(calls[0]?.method).toBe("GET");
  });

  test("policyGetEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc"' } }));
    const state = await new OrchidClient({ fetch }).policyGetEntityTag(POLICY_SCOPE);
    expect(state.etag).toBe('"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
  });

  test("policyCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201, { ETag: '"v1"' }));
    const body = { properties: { value: POLICY_VALUE, format: "xml" } };
    const result = await new OrchidClient({ fetch }).policyCreateOrUpdate({ ...POLICY_SCOPE, ifMatch: "*", body });
    expect(result).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("policyDelete sends DELETE with If-Match and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    await expect(new OrchidClient({ fetch }).policyDelete({ ...POLICY_SCOPE, ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
  });

  test("requires If-Match for delete", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    await expect(new OrchidClient({ fetch }).policyDelete(POLICY_SCOPE)).rejects.toThrow("Missing required If-Match");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.policyGet(POLICY_SCOPE);
    await client.policyGet(POLICY_SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policyGet(POLICY_SCOPE)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyGet(POLICY_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.policyGet(POLICY_SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new OrchidClient({ fetch, maxRetries: 0 }).policyGet(POLICY_SCOPE)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(POLICY_TEMPLATE, { ...POLICY_SCOPE, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(POLICY_TEMPLATE, { ...POLICY_SCOPE, serviceName: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(POLICY_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/policies", {})).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.policyGet(POLICY_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.policyGet(POLICY_SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_list_by_service");
    if (!tool) {
      throw new Error("policy_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("policy_create_or_update, policy_get, policy_get_entity_tag and policy_delete handlers execute", async () => {
    const responses: Record<string, () => Response> = {
      PUT: () => json(POLICY, 201),
      GET: () => json(POLICY),
      HEAD: () => new Response(null, { status: 200, headers: { ETag: '"v1"' } }),
      DELETE: () => new Response(null, { status: 200 }),
    };
    const { fetch, calls } = mockFetch((_url, init) => {
      const method = init?.method ?? "GET";
      const make = responses[method];
      return make ? make() : json({}, 500);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const body = { properties: { value: POLICY_VALUE, format: "xml" } };

    const created = await server.callTool("policy_create_or_update", { ...POLICY_SCOPE, ifMatch: "*", body });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual(POLICY as unknown as Record<string, unknown>);

    const fetched = await server.callTool("policy_get", { ...POLICY_SCOPE, format: "xml" });
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual(POLICY as unknown as Record<string, unknown>);

    const state = await server.callTool("policy_get_entity_tag", POLICY_SCOPE);
    expect(JSON.parse(state.content[0]?.text ?? "{}")).toEqual({ etag: '"v1"' });

    const removed = await server.callTool("policy_delete", { ...POLICY_SCOPE, ifMatch: "*" });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");

    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "HEAD", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([POLICY_PATH, POLICY_PATH, POLICY_PATH, POLICY_PATH]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_get", { ...POLICY_SCOPE, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_get", POLICY_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-22");
  });
});
