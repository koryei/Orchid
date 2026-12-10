import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BASE_PARAMS,
  ITEM_PARAMS,
  NEXT_PAGE,
  POLICY,
  POLICY_ITEM_TEMPLATE,
  POLICY_PAGE,
  POLICY_PATH,
  POLICY_TEMPLATE,
  POLICIES_PATH,
  RAW_POLICY,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POLICY_TEMPLATE}`,
      `DELETE ${POLICY_ITEM_TEMPLATE}`,
      `GET ${POLICY_ITEM_TEMPLATE}`,
      `HEAD ${POLICY_ITEM_TEMPLATE}`,
      `PUT ${POLICY_ITEM_TEMPLATE}`,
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
  test("policyListByService hits the policies path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.policyListByService(BASE_PARAMS);
    expect(result).toEqual(POLICY_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(POLICIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("policyGet forwards the format query parameter and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(RAW_POLICY));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    const result = await client.policyGet({ ...ITEM_PARAMS, format: "rawxml" });
    expect(result.properties?.format).toBe("rawxml");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.url.searchParams.get("format")).toBe("rawxml");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("custom-version");
  });

  test("omits undefined optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    await client.policyGet(ITEM_PARAMS);
    expect(calls[0]?.url.searchParams.has("format")).toBe(false);
  });

  test("policyGetEntityTag returns the ETag header without parsing a body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.policyGetEntityTag(ITEM_PARAMS);
    expect(result).toEqual({ etag: "\"abc\"", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("policyCreateOrUpdate sends If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201, { ETag: "\"new\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.policyCreateOrUpdate({
      ...ITEM_PARAMS,
      ifMatch: "\"old\"",
      body: { properties: { value: "<policies />" } },
    });
    expect(result.name).toBe("policy");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"old\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { value: "<policies />" } }));
  });

  test("policyDelete returns the response status and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.policyDelete({ ...ITEM_PARAMS, ifMatch: "*" });
    expect(result).toEqual({ etag: null, status: 204 });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.policyListByService(BASE_PARAMS);
    await client.policyListByService(BASE_PARAMS);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(NEXT_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policyListByService(BASE_PARAMS)).resolves.toEqual(NEXT_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyListByService(BASE_PARAMS).catch((err: unknown) => err);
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
    await expect(client.policyGet(ITEM_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.policyListByService(BASE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(POLICY_ITEM_TEMPLATE, { ...ITEM_PARAMS, resourceGroupName: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(POLICY_ITEM_TEMPLATE, { ...ITEM_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(POLICY_ITEM_TEMPLATE, BASE_PARAMS)).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(POLICY_TEMPLATE, BASE_PARAMS)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(POLICY_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.policyListByService(BASE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.policyListByService(BASE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${POLICY_TEMPLATE}`,
      `DELETE ${POLICY_ITEM_TEMPLATE}`,
      `GET ${POLICY_ITEM_TEMPLATE}`,
      `HEAD ${POLICY_ITEM_TEMPLATE}`,
      `PUT ${POLICY_ITEM_TEMPLATE}`,
    ]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "Policy_ListByService",
      "Policy_Delete",
      "Policy_Get",
      "Policy_GetEntityTag",
      "Policy_CreateOrUpdate",
    ]);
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
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_PAGE));
    expect(calls[0]?.url.pathname).toBe(POLICIES_PATH);
  });

  test("policy_create_or_update handler forwards body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_create_or_update");
    if (!tool) {
      throw new Error("policy_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...ITEM_PARAMS,
      ifMatch: "\"tag\"",
      body: { properties: { format: "rawxml", value: "<policies />" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"tag\"");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      properties: { format: "rawxml", value: "<policies />" },
    });
  });

  test("policy_get_entity_tag and policy_delete handlers execute", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: "\"etag\"" } })
        : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const head = await server.callTool("policy_get_entity_tag", ITEM_PARAMS);
    expect(head.isError).toBeUndefined();
    expect(head.content[0]?.text).toBe(JSON.stringify({ etag: "\"etag\"", status: 200 }));
    const del = await server.callTool("policy_delete", { ...ITEM_PARAMS, ifMatch: "*" });
    expect(del.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "DELETE"]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_get", { ...ITEM_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const wrongEnum = await server.callTool("policy_get", { ...ITEM_PARAMS, format: "json" });
    expect(wrongEnum.isError).toBe(true);
    const failure = await server.callTool("policy_get", ITEM_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(5);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-apimanagement-apimpolicies-2019-12-01-preview-swagger"
    );
    expect(server.version).toBe("0.0.1");
  });
});
