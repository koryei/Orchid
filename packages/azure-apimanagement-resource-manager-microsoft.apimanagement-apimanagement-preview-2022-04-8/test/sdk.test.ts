import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DIAGNOSTIC,
  DIAGNOSTIC_COLLECTION,
  DIAGNOSTIC_ID,
  DIAGNOSTIC_PATH,
  DIAGNOSTIC_TEMPLATE,
  DIAGNOSTICS_PATH,
  DIAGNOSTICS_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const DIAGNOSTIC_PARAMS = { ...SERVICE_PARAMS, diagnosticId: DIAGNOSTIC_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${DIAGNOSTICS_TEMPLATE}`,
      `HEAD ${DIAGNOSTIC_TEMPLATE}`,
      `GET ${DIAGNOSTIC_TEMPLATE}`,
      `PUT ${DIAGNOSTIC_TEMPLATE}`,
      `PATCH ${DIAGNOSTIC_TEMPLATE}`,
      `DELETE ${DIAGNOSTIC_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("diagnosticListByService forwards OData paging and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.diagnosticListByService({ ...SERVICE_PARAMS, filter: "name eq 'x'", top: 5, skip: 2 });
    expect(result).toEqual(DIAGNOSTIC_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DIAGNOSTICS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits paging query parameters that are not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC_COLLECTION));
    const client = createClient({ fetch });
    await client.diagnosticListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$skip")).toBe(false);
  });

  test("diagnosticGetEntityTag returns the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticGetEntityTag(DIAGNOSTIC_PARAMS);
    expect(result.etag).toBe("\"abc123\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(DIAGNOSTIC_PATH);
  });

  test("diagnosticCreateOrUpdate sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC, 201));
    const client = new OrchidClient({ fetch, accessToken: async () => "lazy-token" });
    const result = await client.diagnosticCreateOrUpdate(DIAGNOSTIC_PARAMS, DIAGNOSTIC, { etag: "W/\"etag-1\"" });
    expect(result).toEqual(DIAGNOSTIC);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer lazy-token");
    expect(calls[0]?.body).toBe(JSON.stringify(DIAGNOSTIC));
  });

  test("diagnosticUpdate requires an etag and diagnosticDelete resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC));
    const client = new OrchidClient({ fetch });
    await expect(client.diagnosticUpdate(DIAGNOSTIC_PARAMS, DIAGNOSTIC)).rejects.toThrow(
      "Missing required If-Match entity tag"
    );
    await client.diagnosticUpdate(DIAGNOSTIC_PARAMS, DIAGNOSTIC, { etag: "etag-2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");

    const deleting = mockFetch(() => new Response(null, { status: 204 }));
    const deleteClient = new OrchidClient({ fetch: deleting.fetch });
    await expect(deleteClient.diagnosticDelete(DIAGNOSTIC_PARAMS, { etag: "etag-3" })).resolves.toBeUndefined();
    expect(deleting.calls[0]?.method).toBe("DELETE");
    expect(deleting.calls[0]?.headers.get("If-Match")).toBe("etag-3");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.diagnosticGet({ ...DIAGNOSTIC_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/diagnostics/${DIAGNOSTIC_ID}`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(DIAGNOSTIC_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.diagnosticListByService(SERVICE_PARAMS)).resolves.toEqual(DIAGNOSTIC_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.diagnosticGet(DIAGNOSTIC_PARAMS).catch((err: unknown) => err);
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
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal and rejects unsafe inputs", () => {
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
    const { fetch } = mockFetch(() => json(DIAGNOSTIC));
    const client = new OrchidClient({ fetch, headers: { "x-trace": "a\r\nInjected: 1" } });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${DIAGNOSTICS_TEMPLATE}`,
      `HEAD ${DIAGNOSTIC_TEMPLATE}`,
      `GET ${DIAGNOSTIC_TEMPLATE}`,
      `PUT ${DIAGNOSTIC_TEMPLATE}`,
      `PATCH ${DIAGNOSTIC_TEMPLATE}`,
      `DELETE ${DIAGNOSTIC_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(DIAGNOSTIC_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_list_by_service");
    if (!tool) {
      throw new Error("diagnostic_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DIAGNOSTIC_COLLECTION));
  });

  test("diagnostic_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("diagnostic_get", { ...SERVICE_PARAMS, diagnosticId: "bad#id" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("diagnostic_get", DIAGNOSTIC_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutation tools require an etag and execute against the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingEtag = await server.callTool("diagnostic_delete", DIAGNOSTIC_PARAMS);
    expect(missingEtag.isError).toBe(true);
    const deleted = await server.callTool("diagnostic_delete", { ...DIAGNOSTIC_PARAMS, etag: "etag-9" });
    expect(deleted.isError).toBeUndefined();
    const updated = await server.callTool("diagnostic_update", {
      ...DIAGNOSTIC_PARAMS,
      etag: "etag-9",
      diagnostic: DIAGNOSTIC,
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
