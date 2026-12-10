import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GrantServiceClient,
  GrantServiceError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  findTool,
  getGrantByIdInput,
  getGrantsInput,
  postGrantsInput,
} from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "GET", path: "/grants", operationId: "get-grants" },
  { method: "POST", path: "/grants", operationId: "post-grants" },
  { method: "GET", path: "/grants/{id}", operationId: "get-grants-id" },
];

const sampleGrant = {
  balances: { currency: "EUR", fee: 120000, principal: 1000000, total: 1120000 },
  grantAccountId: "CG00000000000000000000001",
  grantOfferId: "0000000000000001",
  id: "GR00000000000000000000001",
  status: "Pending" as const,
};

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path, operationId: e.operationId }))).toEqual(
      SPEC_ENDPOINTS
    );
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("GrantServiceClient", () => {
  test("getGrants issues a GET to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ grants: [sampleGrant] }), captured),
    });
    const result = await client.getGrants({ counterpartyAccountHolderId: "AH00000000000000000000001" });
    expect(result.grants.length).toBe(1);
    expect(result.grants[0]?.id).toBe("GR00000000000000000000001");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/grants?counterpartyAccountHolderId=AH00000000000000000000001`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.body).toBeUndefined();
  });

  test("getGrants omits the query string when no filter is supplied", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse({ grants: [] }), captured) });
    await client.getGrants();
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/grants`);
  });

  test("postGrants sends a JSON body and honours basic auth and a custom base URL", async () => {
    const captured: Captured[] = [];
    const client = new GrantServiceClient({
      baseUrl: "https://example.test/btl/v3/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse(sampleGrant), captured),
    });
    const result = await client.postGrants({
      counterparty: { accountHolderId: "AH1", balanceAccountId: "BA1" },
      grantAccountId: "CG1",
      grantOfferId: "OFFER1",
    });
    expect(result.status).toBe("Pending");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://example.test/btl/v3/grants");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      counterparty: { accountHolderId: "AH1", balanceAccountId: "BA1" },
      grantAccountId: "CG1",
      grantOfferId: "OFFER1",
    });
  });

  test("getGrantById encodes the path parameter", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse(sampleGrant), captured) });
    await client.getGrantById("GR/0001 x");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/grants/GR%2F0001%20x`);
  });

  test("throws GrantServiceError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() =>
        jsonResponse(
          { detail: "bad", errorCode: "000", status: 400, title: "Bad Request", type: "https://docs/400" },
          400
        )
      ),
    });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GrantServiceError);
    const err = error as GrantServiceError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("000");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ title: "rate limited" }, 429, { "Retry-After": "0" }) : jsonResponse({ grants: [] }),
        captured
      ),
    });
    const result = await client.getGrants();
    expect(result.grants).toEqual([]);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ title: "bad gateway" }, 502), captured),
    });
    const error = await client.postGrants({ grantAccountId: "CG1", grantOfferId: "O1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GrantServiceError);
    expect((error as GrantServiceError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getGrantById("GR1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GrantServiceError);
    expect((error as GrantServiceError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({ apiKey: "key\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GrantServiceError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getGrants().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GrantServiceError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("getGrants handler validates input and forwards the filter", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ grants: [sampleGrant] }), captured) });
    const tool = tools.find((t) => t.name === "getGrants");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ counterpartyAccountHolderId: "AH1" })) as { grants: unknown[] };
    expect(result.grants.length).toBe(1);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toContain("counterpartyAccountHolderId=AH1");
  });

  test("postGrants handler forwards every optional field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(sampleGrant), captured) });
    const tool = tools.find((t) => t.name === "postGrants");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      counterparty: { accountHolderId: "AH1", transferInstrumentId: "TI1" },
      grantAccountId: "CG1",
      grantOfferId: "OFFER1",
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      counterparty: { accountHolderId: "AH1", transferInstrumentId: "TI1" },
      grantAccountId: "CG1",
      grantOfferId: "OFFER1",
    });
  });

  test("getGrantById handler resolves the id into the request path", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(sampleGrant), captured) });
    const tool = tools.find((t) => t.name === "getGrantById");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ id: "GR1" })) as { id: string };
    expect(result.id).toBe("GR00000000000000000000001");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/grants/GR1`);
  });

  test("tool output schemas accept the documented response shape", () => {
    const tool = findTool("getGrants");
    if (!tool) throw new Error("tool missing");
    expect(tool.outputSchema.safeParse({ grants: [sampleGrant] }).success).toBe(true);
    expect(tool.outputSchema.safeParse({ grants: [{ id: "only-id" }] }).success).toBe(false);
    expect(
      tool.errorSchema.safeParse({
        detail: "bad",
        errorCode: "000",
        status: 400,
        title: "Bad Request",
        type: "https://docs/400",
      }).success
    ).toBe(true);
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(getGrantsInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(getGrantsInput.safeParse({}).success).toBe(true);
    expect(postGrantsInput.safeParse({ grantAccountId: "CG1" }).success).toBe(false);
    expect(postGrantsInput.safeParse({ grantAccountId: "CG1", grantOfferId: "O1", extra: 1 }).success).toBe(false);
    expect(postGrantsInput.safeParse({ grantAccountId: "CG1", grantOfferId: "O1" }).success).toBe(true);
    expect(getGrantByIdInput.safeParse({ id: "" }).success).toBe(false);
    expect(getGrantByIdInput.safeParse({ id: "GR1" }).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(3);
    expect(findTool("getGrantById")?.path).toBe("/grants/{id}");
    expect(findTool("missing")).toBeUndefined();
  });
});
