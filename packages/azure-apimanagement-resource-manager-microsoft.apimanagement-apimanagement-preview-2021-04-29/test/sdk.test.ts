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
  ETAG,
  POLICIES,
  POLICIES_PATH,
  POLICIES_TEMPLATE,
  POLICY,
  POLICY_PARAMS,
  POLICY_PATH,
  POLICY_TEMPLATE,
  SERVICE_NAME,
  SERVICE_PARAMS,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the policy document", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POLICIES_TEMPLATE}`,
      `HEAD ${POLICY_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
      `DELETE ${POLICY_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("policiesListByService hits the collection path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICIES));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.policiesListByService(SERVICE_PARAMS);
    expect(result).toEqual(POLICIES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(POLICIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("policiesGetEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: ETAG } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.policiesGetEntityTag(POLICY_PARAMS);
    expect(result).toEqual({ etag: ETAG, status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.body).toBeNull();
  });

  test("policiesGet forwards the format query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    const result = await client.policiesGet({ ...POLICY_PARAMS, format: "rawxml" });
    expect(result.properties?.format).toBe("xml");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.url.searchParams.get("format")).toBe("rawxml");
  });

  test("policiesCreateOrUpdate sends the JSON body and optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201, { ETag: ETAG }));
    const client = new OrchidClient({ fetch, accessToken: async () => "lazy-token" });
    const body = { properties: { format: "xml" as const, value: "<policies />" } };
    const result = await client.policiesCreateOrUpdate({
      ...POLICY_PARAMS,
      ifMatch: ETAG,
      body,
    });
    expect(result.id).toBe(POLICY.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer lazy-token");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("policiesDelete sends If-Match and resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.policiesDelete({ ...POLICY_PARAMS, ifMatch: ETAG })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(POLICIES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policiesListByService(SERVICE_PARAMS)).resolves.toEqual(POLICIES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policiesGet(POLICY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.policiesListByService(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.policiesGet(POLICY_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICIES));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.policiesListByService({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policies`
    );
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(POLICIES));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.policiesListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.policiesListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${POLICIES_TEMPLATE}`,
      `HEAD ${POLICY_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
      `DELETE ${POLICY_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policies_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICIES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policies_list_by_service");
    if (!tool) {
      throw new Error("policies_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICIES));
    expect(calls[0]?.url.pathname).toBe(POLICIES_PATH);
  });

  test("policies_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policies_get", { ...POLICY_PARAMS, format: "yaml" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policies_get", POLICY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("policies_create_or_update and policies_delete round-trip through the server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(POLICY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const written = await server.callTool("policies_create_or_update", {
      ...POLICY_PARAMS,
      body: { properties: { value: "<policies />" } },
    });
    expect(written.isError).toBeUndefined();
    expect(written.content[0]?.text).toBe(JSON.stringify(POLICY));
    const removed = await server.callTool("policies_delete", { ...POLICY_PARAMS, ifMatch: ETAG });
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(POLICIES)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("policies_get_entity_tag surfaces the ETag as text content", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: ETAG } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("policies_get_entity_tag", POLICY_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: ETAG, status: 200 });
  });
});
