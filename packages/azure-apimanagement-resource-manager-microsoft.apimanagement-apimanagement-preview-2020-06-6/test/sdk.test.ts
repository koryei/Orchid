import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const BASE = "https://management.azure.com";
const DIAGNOSTICS =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/diagnostics";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(6);
    expect(new Set(keys).size).toBe(6);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}"
    );
  });
});

describe("OrchidClient", () => {
  test("listDiagnostics expands path params and forwards OData query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "applicationinsights" }], count: 1 }));
    const client = createClient({ ...SCOPE, fetch, accessToken: "token-1" });
    const result = await client.listDiagnostics({ filter: "name eq 'applicationinsights'", top: 10, skip: 5 });
    expect(result.value).toEqual([{ name: "applicationinsights" }]);
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(DIAGNOSTICS);
    expect(url.searchParams.get("$filter")).toBe("name eq 'applicationinsights'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDiagnostic returns the ETag header along with the body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "applicationinsights", properties: { loggerId: "log-1" } }, 200, { ETag: '"abc"' })
    );
    const client = new OrchidClient({ ...SCOPE, fetch });
    const result = await client.getDiagnostic({ diagnosticId: "applicationinsights" });
    expect(result.etag).toBe('"abc"');
    expect(result.body?.name).toBe("applicationinsights");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DIAGNOSTICS}/applicationinsights`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getDiagnosticEntityTag issues a HEAD request and reads the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: 'W/"tag-1"' } }));
    const client = new OrchidClient({ ...SCOPE, fetch });
    const etag = await client.getDiagnosticEntityTag({ diagnosticId: "sampled" });
    expect(etag).toBe('W/"tag-1"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DIAGNOSTICS}/sampled`);
  });

  test("createOrUpdateDiagnostic sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sampled" }, 201, { ETag: '"v2"' }));
    const client = new OrchidClient({ ...SCOPE, fetch });
    const result = await client.createOrUpdateDiagnostic({
      diagnosticId: "sampled",
      ifMatch: '"v1"',
      body: { properties: { loggerId: "log-1", verbosity: "information" } },
    });
    expect(result.etag).toBe('"v2"');
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { loggerId: "log-1", verbosity: "information" },
    });
  });

  test("updateDiagnostic uses PATCH with a required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sampled" }));
    const client = new OrchidClient({ ...SCOPE, fetch });
    await client.updateDiagnostic({
      diagnosticId: "sampled",
      ifMatch: "*",
      body: { properties: { verbosity: "verbose" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("deleteDiagnostic resolves on 204 and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ ...SCOPE, fetch });
    await expect(client.deleteDiagnostic({ diagnosticId: "sampled", ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ ...SCOPE, fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDiagnostics()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ ...SCOPE, fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDiagnostics().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ ...SCOPE, fetch, maxRetries: 3 });
    await expect(client.getDiagnostic({ diagnosticId: "sampled" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ ...SCOPE, fetch, maxRetries: 0 });
    await expect(client.listDiagnostics()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ ...SCOPE, fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listDiagnostics()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported protocols and accepts the ARM origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/diagnostics")).toThrow(
      "Unsupported protocol"
    );
    expect(new OrchidClient({ baseUrl: BASE }).buildUrl("/diagnostics").origin).toBe(BASE);
  });

  test("rejects calls missing a required path parameter", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listDiagnostics()).rejects.toThrow("Missing path parameter: subscriptionId");
    const scoped = new OrchidClient({ ...SCOPE, fetch: mockFetch(() => json({})).fetch });
    await expect(scoped.getDiagnostic({ diagnosticId: "" })).rejects.toThrow("Missing path parameter: diagnosticId");
  });

  test("encodes path parameters and blocks path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ ...SCOPE, fetch });
    await client.getDiagnostic({ diagnosticId: "../../secrets" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${DIAGNOSTICS}/..%2F..%2Fsecrets`);
    expect(url.pathname.startsWith(DIAGNOSTICS)).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(new Set(keys).size).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "applicationinsights" }] }));
    const tools = createMcpTools(new OrchidClient({ ...SCOPE, fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_list_by_service");
    if (!tool) {
      throw new Error("diagnostic_list_by_service tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "applicationinsights" }] });
  });

  test("diagnostic_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const invalid = await server.callTool("diagnostic_get", { diagnosticId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("diagnostic_get", { diagnosticId: "sampled" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("diagnostic_delete handler runs the DELETE operation", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ ...SCOPE, fetch }));
    const result = await server.callTool("diagnostic_delete", { diagnosticId: "sampled", ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
