import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CREATE_BODY,
  DIAGNOSTIC,
  DIAGNOSTIC_ID,
  DIAGNOSTIC_PAGE,
  DIAGNOSTIC_PATH,
  DIAGNOSTICS_PATH,
  NEXT_PAGE,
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

type Responder = (call: Recorded, index: number) => Response | Promise<Response>;

const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;
const DIAGNOSTIC_PARAMS = { ...SCOPE, diagnosticId: DIAGNOSTIC_ID } as const;

const DIAGNOSTICS_TEMPLATE = DIAGNOSTICS_PATH.replace(
  `/subscriptions/${SUB_ID}`,
  "/subscriptions/{subscriptionId}"
)
  .replace(`/resourceGroups/${RESOURCE_GROUP}`, "/resourceGroups/{resourceGroupName}")
  .replace(`/service/${SERVICE_NAME}`, "/service/{serviceName}");
const DIAGNOSTIC_TEMPLATE = `${DIAGNOSTICS_TEMPLATE}/{diagnosticId}`;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Start a real HTTP server on an ephemeral port and point the SDK at it. */
function startMock(responder: Responder): { baseUrl: string; calls: Recorded[]; stop: () => void } {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const call: Recorded = {
        url,
        method: request.method,
        headers: new Headers(request.headers),
        body: body && body.length > 0 ? body : undefined,
      };
      calls.push(call);
      return responder(call, calls.length - 1);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

const openServers: (() => void)[] = [];

function mockServer(responder: Responder) {
  const handle = startMock(responder);
  openServers.push(handle.stop);
  return handle;
}

afterAll(() => {
  for (const stop of openServers) {
    stop();
  }
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${DIAGNOSTICS_TEMPLATE}`,
      `DELETE ${DIAGNOSTIC_TEMPLATE}`,
      `GET ${DIAGNOSTIC_TEMPLATE}`,
      `HEAD ${DIAGNOSTIC_TEMPLATE}`,
      `PATCH ${DIAGNOSTIC_TEMPLATE}`,
      `PUT ${DIAGNOSTIC_TEMPLATE}`,
    ]);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("Diagnostic_CreateOrUpdate");
  });
});

describe("OrchidClient over a live mock server", () => {
  test("lists diagnostics with api-version, auth and OData query parameters", async () => {
    const mock = mockServer(() => json(DIAGNOSTIC_PAGE));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, accessToken: "token-123" });
    const result = await client.diagnosticListByService({
      ...SCOPE,
      filter: "name eq 'a'",
      top: 10,
      skip: 2,
    });
    expect(result).toEqual(DIAGNOSTIC_PAGE);
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(DIAGNOSTICS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("2");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("omits undefined optional query parameters and honours an apiVersion override", async () => {
    const mock = mockServer(() => json({ value: [] }));
    const client = createClient({ baseUrl: mock.baseUrl, apiVersion: "custom-version" });
    await client.diagnosticListByService(SCOPE);
    const params = mock.calls[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("gets one diagnostic and reads the entity tag with HEAD", async () => {
    const mock = mockServer((call) =>
      call.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: '"etag-value"' } })
        : json(DIAGNOSTIC, 200, { ETag: '"abc"' })
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    expect(await client.diagnosticGet(DIAGNOSTIC_PARAMS)).toEqual(DIAGNOSTIC);
    expect(await client.diagnosticGetEntityTag(DIAGNOSTIC_PARAMS)).toEqual({
      etag: '"etag-value"',
      status: 200,
    });
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
    expect(mock.calls[0]?.url.pathname).toBe(DIAGNOSTIC_PATH);
  });

  test("creates or updates with PUT, sends If-Match and the JSON body", async () => {
    const mock = mockServer(() => json(DIAGNOSTIC, 201, { ETag: '"created"' }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const created = await client.diagnosticCreateOrUpdate({
      ...DIAGNOSTIC_PARAMS,
      ifMatch: "*",
      parameters: CREATE_BODY,
    });
    expect(created).toEqual(DIAGNOSTIC);
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("patches and deletes a diagnostic, tolerating empty 204 bodies", async () => {
    const mock = mockServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    await client.diagnosticUpdate({ ...DIAGNOSTIC_PARAMS, ifMatch: '"etag"', parameters: CREATE_BODY });
    await client.diagnosticDelete({ ...DIAGNOSTIC_PARAMS, ifMatch: "*" });
    expect(mock.calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(mock.calls[0]?.headers.get("If-Match")).toBe('"etag"');
    expect(mock.calls[1]?.headers.get("If-Match")).toBe("*");
    expect(mock.calls[1]?.body).toBeUndefined();
  });

  test("retries 429 using Retry-After and then succeeds", async () => {
    const mock = mockServer((_call, index) =>
      index === 0
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(DIAGNOSTIC_PAGE)
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.diagnosticListByService(SCOPE)).resolves.toEqual(DIAGNOSTIC_PAGE);
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces ApiError after retries are exhausted and does not retry 404", async () => {
    const unavailable = mockServer(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const retrying = new OrchidClient({ baseUrl: unavailable.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await retrying.diagnosticListByService(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(unavailable.calls).toHaveLength(2);

    const missing = mockServer(() => json({ error: { code: "NotFound" } }, 404));
    await expect(
      new OrchidClient({ baseUrl: missing.baseUrl, maxRetries: 3 }).diagnosticGet(DIAGNOSTIC_PARAMS)
    ).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = mockServer(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters, non-http bases and CRLF injection", async () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(DIAGNOSTIC_TEMPLATE, { ...DIAGNOSTIC_PARAMS, diagnosticId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(DIAGNOSTIC_TEMPLATE, SCOPE)).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(DIAGNOSTICS_TEMPLATE, SCOPE)
    ).toThrow("Unsupported protocol");

    const mock = mockServer(() => json(DIAGNOSTIC_PAGE));
    const injected = new OrchidClient({ baseUrl: mock.baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.diagnosticListByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("resolves a function access token lazily on every request", async () => {
    const mock = mockServer(() => json(DIAGNOSTIC_PAGE));
    let refreshes = 0;
    const client = createClient({
      baseUrl: mock.baseUrl,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.diagnosticListByService(SCOPE);
    await client.diagnosticListByService(SCOPE);
    expect(mock.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("aborts the request through the caller signal", async () => {
    const controller = new AbortController();
    const mock = mockServer(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return json(DIAGNOSTIC);
    });
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const pending = client.diagnosticGet(DIAGNOSTIC_PARAMS, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const endpointKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(endpointKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_get handler executes the SDK call", async () => {
    const mock = mockServer(() => json(DIAGNOSTIC));
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl }));
    const tool = tools.find((entry) => entry.name === "diagnostic_get");
    if (!tool) {
      throw new Error("diagnostic_get tool missing");
    }
    const result = await tool.handler(DIAGNOSTIC_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DIAGNOSTIC));
    expect(mock.calls[0]?.url.pathname).toBe(DIAGNOSTIC_PATH);
  });

  test("diagnostic_list_by_service forwards paging parameters", async () => {
    const mock = mockServer(() => json(NEXT_PAGE));
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl }));
    const tool = tools.find((entry) => entry.name === "diagnostic_list_by_service");
    if (!tool) {
      throw new Error("diagnostic_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.content[0]?.text).toBe(JSON.stringify(NEXT_PAGE));
    expect(mock.calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("diagnostic_create_or_update handler sends the body", async () => {
    const mock = mockServer(() => json(DIAGNOSTIC, 201));
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl }));
    const tool = tools.find((entry) => entry.name === "diagnostic_create_or_update");
    if (!tool) {
      throw new Error("diagnostic_create_or_update tool missing");
    }
    const result = await tool.handler({ ...DIAGNOSTIC_PARAMS, ifMatch: "*", parameters: CREATE_BODY });
    expect(result.isError).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mock = mockServer(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const invalid = await server.callTool("diagnostic_get", { ...DIAGNOSTIC_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("diagnostic_delete", DIAGNOSTIC_PARAMS);
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("diagnostic_get", DIAGNOSTIC_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const mock = mockServer(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-16"
    );
  });
});
