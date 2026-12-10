import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, StatutoryInstrumentsApiError, StatutoryInstrumentsClient, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): StatutoryInstrumentsClient {
  return new StatutoryInstrumentsClient({
    baseUrl: "https://statutoryinstruments-api.parliament.uk",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const collection = { items: [], itemsPerPage: 20, links: [], totalResults: 0 };

describe("StatutoryInstrumentsClient", () => {
  test("getStatutoryInstruments issues a bearer-authenticated GET and serialises query filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    const result = await client.getStatutoryInstruments({ House: "Commons", Skip: 5, Take: 10 });
    expect(result.totalResults).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://statutoryinstruments-api.parliament.uk/api/v1/StatutoryInstrument?House=Commons&Skip=5&Take=10"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getStatutoryInstruments omits undefined query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    await client.getStatutoryInstruments({ Name: "Data Protection", DepartmentId: undefined });
    expect(calls[0]?.url).toBe(
      "https://statutoryinstruments-api.parliament.uk/api/v1/StatutoryInstrument?Name=Data+Protection"
    );
  });

  test("getStatutoryInstrumentById interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: { id: "abc-123" } }));
    const client = makeClient(fetch);
    const result = await client.getStatutoryInstrumentById("abc-123");
    expect(result.value?.id).toBe("abc-123");
    expect(calls[0]?.url).toBe("https://statutoryinstruments-api.parliament.uk/api/v1/StatutoryInstrument/abc-123");
  });

  test("getBusinessItemById forwards the optional LaidPaper query filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: { id: "bi-1", sequence: 1 } }));
    const client = makeClient(fetch);
    const result = await client.getBusinessItemById("bi-1", { LaidPaper: "ProposedNegative" });
    expect(result.value?.sequence).toBe(1);
    expect(calls[0]?.url).toBe(
      "https://statutoryinstruments-api.parliament.uk/api/v1/BusinessItem/bi-1?LaidPaper=ProposedNegative"
    );
  });

  test("getLayingBodies and getProcedures hit their collection paths", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    await client.getLayingBodies();
    await client.getProcedures();
    expect(calls[0]?.url).toBe("https://statutoryinstruments-api.parliament.uk/api/v1/LayingBody");
    expect(calls[1]?.url).toBe("https://statutoryinstruments-api.parliament.uk/api/v1/Procedure");
  });

  test("getBusinessItemsByStatutoryInstrumentId targets the nested collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    await client.getBusinessItemsByStatutoryInstrumentId("si-9");
    expect(calls[0]?.url).toBe(
      "https://statutoryinstruments-api.parliament.uk/api/v1/StatutoryInstrument/si-9/BusinessItems"
    );
  });

  test("getProposedNegativeStatutoryInstrumentById handles a 404 as a typed error", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { title: "Not Found", status: 404, detail: "No such paper" })
    );
    const client = makeClient(fetch);
    const err = await client.getProposedNegativeStatutoryInstrumentById("missing").catch((e: unknown) => e);
    expect(err instanceof StatutoryInstrumentsApiError).toBe(true);
    const apiError = err as StatutoryInstrumentsApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { detail: string }).detail).toBe("No such paper");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, collection)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.getStatutoryInstruments();
    expect(result.itemsPerPage).toBe(20);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0.001" })
        : jsonResponse(200, collection)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.getProcedures();
    expect(calls).toHaveLength(2);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    let counter = 0;
    const client = new StatutoryInstrumentsClient({
      baseUrl: "https://statutoryinstruments-api.parliament.uk",
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getLayingBodies();
    await client.getLayingBodies();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://statutoryinstruments-api.parliament.uk",
      "/api/v1/StatutoryInstrument/{id}",
      { id: "si 1" },
      { Take: 10, Skip: undefined }
    );
    expect(url).toBe("https://statutoryinstruments-api.parliament.uk/api/v1/StatutoryInstrument/si%201?Take=10");
  });

  test("preserves a base path prefix", () => {
    const url = buildUrl("https://example.test/gateway/", "/api/v1/Procedure");
    expect(url).toBe("https://example.test/gateway/api/v1/Procedure");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://example.test", "/api/v1/Procedure/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/api/v1/Procedure")).toThrow();
  });

  test("rejects header injection through query values", () => {
    const url = buildUrl("https://example.test", "/api/v1/Procedure", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_statutory_instrument_by_id handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: { id: "si-1" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_statutory_instrument_by_id", { id: "si-1" }, client);
    expect(result).toEqual({ value: { id: "si-1" } });
    expect(calls[0]?.url).toBe("https://statutoryinstruments-api.parliament.uk/api/v1/StatutoryInstrument/si-1");
  });

  test("get_statutory_instruments handler validates and forwards filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    await callMcpTool(
      "get_statutory_instruments",
      { House: "Lords", StatutoryInstrumentType: "MadeNegative", Take: 5 },
      client
    );
    expect(calls[0]?.url).toBe(
      "https://statutoryinstruments-api.parliament.uk/api/v1/StatutoryInstrument?StatutoryInstrumentType=MadeNegative&House=Lords&Take=5"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_procedure_by_id");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "p-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "p-1" }).success).toBe(true);
    const listTool = MCP_TOOLS_BY_NAME.get("get_statutory_instruments");
    expect(listTool?.inputSchema.safeParse({ House: "Senate" }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, collection));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(10);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/api/v1/")).toBe(true);
      expect(ep.method).toBe("GET");
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-parliament.uk-statutoryinstruments-v1-openapi", "test"))).toBe(
      true
    );
  });
});
