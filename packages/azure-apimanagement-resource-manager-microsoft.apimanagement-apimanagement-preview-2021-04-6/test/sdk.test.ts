import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { DIAGNOSTIC, DIAGNOSTIC_COLLECTION, DIAGNOSTIC_PATH, SERVICE, SUB_ID, TEMPLATES } from "./fixtures";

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

const SERVICE_PARAMS = SERVICE;
const DIAGNOSTIC_PARAMS = { ...SERVICE_PARAMS, diagnosticId: "applicationinsights" } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.diagnostics}`,
      `HEAD ${TEMPLATES.diagnostic}`,
      `GET ${TEMPLATES.diagnostic}`,
      `PUT ${TEMPLATES.diagnostic}`,
      `PATCH ${TEMPLATES.diagnostic}`,
      `DELETE ${TEMPLATES.diagnostic}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("diagnosticListByService hits the diagnostics path with api-version and filters", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.diagnosticListByService({
      ...SERVICE_PARAMS,
      filter: "name eq 'applicationinsights'",
      top: 10,
      skip: 0,
    });
    expect(result).toEqual(DIAGNOSTIC_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/diagnostics`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'applicationinsights'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("diagnosticGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.diagnosticGet(DIAGNOSTIC_PARAMS);
    expect(result).toEqual(DIAGNOSTIC);
    expect(calls[0]?.url.pathname).toBe(DIAGNOSTIC_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("diagnosticGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticGetEntityTag(DIAGNOSTIC_PARAMS);
    expect(result).toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("diagnosticCreateOrUpdate sends a JSON PUT body with If-Match and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC, 201));
    const client = new OrchidClient({ fetch });
    const payload = { properties: { loggerId: "logger-1" } };
    const result = await client.diagnosticCreateOrUpdate({ ...DIAGNOSTIC_PARAMS, ifMatch: "*", body: payload });
    expect(result.id).toBe(DIAGNOSTIC.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("diagnosticUpdate issues a PATCH and diagnosticDelete accepts 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(DIAGNOSTIC)
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.diagnosticUpdate({
      ...DIAGNOSTIC_PARAMS,
      ifMatch: '"etag-1"',
      body: { properties: { loggerId: "logger-1", verbosity: "error" } },
    });
    expect(updated.name).toBe("applicationinsights");
    await expect(client.diagnosticDelete(DIAGNOSTIC_PARAMS)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC_COLLECTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.diagnosticListByService(SERVICE_PARAMS);
    await client.diagnosticListByService(SERVICE_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(DIAGNOSTIC)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).resolves.toEqual(DIAGNOSTIC);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.diagnosticListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.diagnosticListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.diagnostic, { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(TEMPLATES.diagnostic, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.diagnostics)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(DIAGNOSTIC_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.diagnosticListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.diagnosticListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.diagnostics}`,
      `HEAD ${TEMPLATES.diagnostic}`,
      `GET ${TEMPLATES.diagnostic}`,
      `PUT ${TEMPLATES.diagnostic}`,
      `PATCH ${TEMPLATES.diagnostic}`,
      `DELETE ${TEMPLATES.diagnostic}`,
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
    const result = await tool.handler({ ...SERVICE_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DIAGNOSTIC_COLLECTION));
  });

  test("diagnostic_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("diagnostic_get", { ...DIAGNOSTIC_PARAMS, diagnosticId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("diagnostic_get", DIAGNOSTIC_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, get_entity_tag, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      return json(DIAGNOSTIC);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("diagnostic_create_or_update", {
      ...DIAGNOSTIC_PARAMS,
      body: { properties: { loggerId: "logger-1" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("applicationinsights");
    const entityTag = await server.callTool("diagnostic_get_entity_tag", DIAGNOSTIC_PARAMS);
    expect(entityTag.isError).toBeUndefined();
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const patched = await server.callTool("diagnostic_update", {
      ...DIAGNOSTIC_PARAMS,
      ifMatch: "*",
      body: { properties: { loggerId: "logger-1", verbosity: "error" } },
    });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("diagnostic_delete", { ...DIAGNOSTIC_PARAMS, ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "PATCH", "DELETE"]);
  });

  test("diagnostic_delete requires If-Match and rejects unknown tools", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("diagnostic_delete", DIAGNOSTIC_PARAMS);
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
