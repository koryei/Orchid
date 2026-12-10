import { describe, expect, test } from "bun:test";
import {
  DataProtectionClient,
  DataProtectionError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpTools, findTool, subjectErasureInput } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers,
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

const SPEC_ENDPOINTS = [{ method: "POST", path: "/requestSubjectErasure", operationId: "post-requestSubjectErasure" }];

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

describe("DataProtectionClient", () => {
  test("requestSubjectErasure posts JSON to the default base URL with the API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ result: "SUCCESS" }), captured),
    });
    const result = await client.requestSubjectErasure({
      merchantAccount: "MerchantAccount",
      pspReference: "991559660454807J",
    });
    expect(result.result).toBe("SUCCESS");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/requestSubjectErasure`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "MerchantAccount",
      pspReference: "991559660454807J",
    });
  });

  test("honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new DataProtectionClient({
      baseUrl: "https://ca-test.adyen.com/ca/services/DataProtectionService/v1/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ result: "ALREADY_PROCESSED" }), captured),
    });
    const result = await client.requestSubjectErasure({ forceErasure: true, pspReference: "psp-1" });
    expect(result.result).toBe("ALREADY_PROCESSED");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://ca-test.adyen.com/ca/services/DataProtectionService/v1/requestSubjectErasure");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("throws DataProtectionError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() =>
        jsonResponse({ errorCode: "14_030", errorType: "validation", message: "Invalid request", status: 400 }, 400)
      ),
    });
    const error = await client.requestSubjectErasure({ pspReference: "psp-1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataProtectionError);
    const err = error as DataProtectionError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("14_030");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }) : jsonResponse({ result: "SUCCESS" }),
        captured
      ),
    });
    const result = await client.requestSubjectErasure({ pspReference: "psp-1" });
    expect(result.result).toBe("SUCCESS");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 503", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "unavailable" }, 503), captured),
    });
    const error = await client.requestSubjectErasure({ pspReference: "psp-1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataProtectionError);
    expect((error as DataProtectionError).status).toBe(503);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.requestSubjectErasure({ pspReference: "psp-1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.requestSubjectErasure({ pspReference: "psp-1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataProtectionError);
    expect((error as DataProtectionError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.requestSubjectErasure({ pspReference: "psp-1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataProtectionError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.requestSubjectErasure({ pspReference: "psp-1" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataProtectionError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("requestSubjectErasure handler validates input and forwards it to the SDK", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      apiKey: "mcp-key",
      fetch: mockFetch(() => jsonResponse({ result: "PAYMENT_NOT_FOUND" }), captured),
    });
    const tool = tools.find((t) => t.name === "requestSubjectErasure");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      forceErasure: true,
      merchantAccount: "MerchantAccount",
      pspReference: "psp-42",
    })) as { result?: string };
    expect(result.result).toBe("PAYMENT_NOT_FOUND");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      forceErasure: true,
      merchantAccount: "MerchantAccount",
      pspReference: "psp-42",
    });
    expect(call.headers.get("X-API-Key")).toBe("mcp-key");
  });

  test("strict schema rejects unknown keys and wrong types", () => {
    expect(subjectErasureInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(subjectErasureInput.safeParse({ forceErasure: "yes" }).success).toBe(false);
    expect(subjectErasureInput.safeParse({ pspReference: "" }).success).toBe(false);
    expect(subjectErasureInput.safeParse({ pspReference: "psp-1", forceErasure: false }).success).toBe(true);
    expect(subjectErasureInput.safeParse({}).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(1);
    expect(findTool("requestSubjectErasure")?.path).toBe("/requestSubjectErasure");
    expect(findTool("missing")).toBeUndefined();
  });
});
