import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DisputeClient,
  DisputeError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  acceptDisputeInput,
  createMcpTools,
  defendDisputeInput,
  findTool,
  supplyDefenseDocumentInput,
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
  { method: "POST", path: "/acceptDispute", operationId: "post-acceptDispute" },
  { method: "POST", path: "/defendDispute", operationId: "post-defendDispute" },
  { method: "POST", path: "/deleteDisputeDefenseDocument", operationId: "post-deleteDisputeDefenseDocument" },
  { method: "POST", path: "/retrieveApplicableDefenseReasons", operationId: "post-retrieveApplicableDefenseReasons" },
  { method: "POST", path: "/supplyDefenseDocument", operationId: "post-supplyDefenseDocument" },
];

const reference = { merchantAccountCode: "YOUR_MERCHANT_ACCOUNT", disputePspReference: "DZ4DPSHB4WD2WN82" };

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

describe("DisputeClient", () => {
  test("acceptDispute posts JSON to the default base URL with the API key header", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ disputeServiceResult: { success: true } }), captured),
    });
    const result = await client.acceptDispute(reference);
    expect(result.disputeServiceResult.success).toBe(true);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/acceptDispute`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(reference);
  });

  test("defendDispute honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new DisputeClient({
      baseUrl: "https://ca-test.adyen.com/ca/services/DisputeService/v30/",
      basicAuth: "ws@Company.Example:secret",
      fetch: mockFetch(() => jsonResponse({ disputeServiceResult: { success: true } }), captured),
    });
    await client.defendDispute({ ...reference, defenseReasonCode: "SupplyDefenseMaterial" });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://ca-test.adyen.com/ca/services/DisputeService/v30/defendDispute");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("ws@Company.Example:secret")}`);
    expect(JSON.parse(call.body ?? "{}").defenseReasonCode).toBe("SupplyDefenseMaterial");
  });

  test("retrieveApplicableDefenseReasons returns the parsed defense reasons", async () => {
    const client = createClient({
      fetch: mockFetch(() =>
        jsonResponse({
          defenseReasons: [
            { defenseReasonCode: "GoodsNotReturned", satisfied: false, defenseDocumentTypes: [] },
            { defenseReasonCode: "SupplyDefenseMaterial", satisfied: true },
          ],
          disputeServiceResult: { success: true },
        })
      ),
    });
    const result = await client.retrieveApplicableDefenseReasons(reference);
    expect(result.defenseReasons?.length).toBe(2);
    expect(result.defenseReasons?.[1]?.defenseReasonCode).toBe("SupplyDefenseMaterial");
  });

  test("supplyDefenseDocument and deleteDisputeDefenseDocument hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ disputeServiceResult: { success: true } }), captured),
    });
    await client.supplyDefenseDocument({
      ...reference,
      defenseDocuments: [
        { content: "JVBERi0xLjQK", contentType: "application/pdf", defenseDocumentTypeCode: "DefenseMaterial" },
      ],
    });
    await client.deleteDisputeDefenseDocument({ ...reference, defenseDocumentType: "DefenseMaterial" });
    expect(captured.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/supplyDefenseDocument`,
      `${DEFAULT_BASE_URL}/deleteDisputeDefenseDocument`,
    ]);
  });

  test("throws DisputeError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 422 }, 422)),
    });
    const error = await client.acceptDispute(reference).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DisputeError);
    const err = error as DisputeError;
    expect(err.status).toBe(422);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ disputeServiceResult: { success: true } }),
        captured
      ),
    });
    const result = await client.acceptDispute(reference);
    expect(result.disputeServiceResult.success).toBe(true);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.acceptDispute(reference).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DisputeError);
    expect((error as DisputeError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("backs off on 429 using the Retry-After header", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" })
            : jsonResponse({ disputeServiceResult: { success: true } }),
        captured
      ),
    });
    const result = await client.acceptDispute(reference);
    expect(result.disputeServiceResult.success).toBe(true);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.acceptDispute(reference).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.acceptDispute(reference).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DisputeError);
    expect((error as DisputeError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({ apiKey: "key\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.acceptDispute(reference).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DisputeError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.acceptDispute(reference).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DisputeError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("acceptDispute handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ disputeServiceResult: { success: true } }), captured),
    });
    const tool = tools.find((t) => t.name === "acceptDispute");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler(reference)) as { disputeServiceResult?: { success?: boolean } };
    expect(result.disputeServiceResult?.success).toBe(true);
    expect(captured.length).toBe(1);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual(reference);
  });

  test("supplyDefenseDocument handler forwards every defense document field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ disputeServiceResult: { success: true } }), captured),
    });
    const tool = tools.find((t) => t.name === "supplyDefenseDocument");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      ...reference,
      defenseDocuments: [
        { content: "JVBERi0xLjQK", contentType: "application/pdf", defenseDocumentTypeCode: "DefenseMaterial" },
      ],
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ...reference,
      defenseDocuments: [
        { content: "JVBERi0xLjQK", contentType: "application/pdf", defenseDocumentTypeCode: "DefenseMaterial" },
      ],
    });
  });

  test("deleteDisputeDefenseDocument and defendDispute handlers reach their paths", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ disputeServiceResult: { success: true } }), captured),
    });
    const defend = tools.find((t) => t.name === "defendDispute");
    const remove = tools.find((t) => t.name === "deleteDisputeDefenseDocument");
    const reasons = tools.find((t) => t.name === "retrieveApplicableDefenseReasons");
    if (!defend || !remove || !reasons) throw new Error("tools missing");
    await defend.handler({ ...reference, defenseReasonCode: "GoodsNotReturned" });
    await remove.handler({ ...reference, defenseDocumentType: "TIDorInvoice" });
    await reasons.handler(reference);
    expect(captured.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/defendDispute`,
      `${DEFAULT_BASE_URL}/deleteDisputeDefenseDocument`,
      `${DEFAULT_BASE_URL}/retrieveApplicableDefenseReasons`,
    ]);
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(acceptDisputeInput.safeParse({}).success).toBe(false);
    expect(acceptDisputeInput.safeParse({ ...reference, unexpected: true }).success).toBe(false);
    expect(acceptDisputeInput.safeParse(reference).success).toBe(true);
    expect(defendDisputeInput.safeParse(reference).success).toBe(false);
    expect(supplyDefenseDocumentInput.safeParse({ ...reference, defenseDocuments: [] }).success).toBe(false);
    expect(
      supplyDefenseDocumentInput.safeParse({
        ...reference,
        defenseDocuments: [{ content: "", contentType: "application/pdf", defenseDocumentTypeCode: "X" }],
      }).success
    ).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(5);
    expect(findTool("supplyDefenseDocument")?.path).toBe("/supplyDefenseDocument");
    expect(findTool("missing")).toBeUndefined();
  });
});
