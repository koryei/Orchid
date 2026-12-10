import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  HopClient,
  HopError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpTools, findTool, onboardingUrlInput, pciQuestionnaireUrlInput } from "../src/mcp";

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
  { method: "POST", path: "/getOnboardingUrl", operationId: "post-getOnboardingUrl" },
  { method: "POST", path: "/getPciQuestionnaireUrl", operationId: "post-getPciQuestionnaireUrl" },
];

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

describe("HopClient", () => {
  test("getOnboardingUrl posts JSON to the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () => jsonResponse({ pspReference: "9115677600500127", redirectUrl: "https://hop-test.adyen.com/hop/view/?token=t", resultCode: "Success" }),
        captured
      ),
    });
    const result = await client.getOnboardingUrl({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });
    expect(result.resultCode).toBe("Success");
    expect(result.redirectUrl).toBe("https://hop-test.adyen.com/hop/view/?token=t");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/getOnboardingUrl`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });
  });

  test("getPciQuestionnaireUrl honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new HopClient({
      baseUrl: "https://example.test/cal/services/Hop/v6/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ pspReference: "8315748692943050", resultCode: "Success" }), captured),
    });
    const result = await client.getPciQuestionnaireUrl({
      accountHolderCode: "CODE_OF_ACCOUNT_HOLDER",
      returnUrl: "https://your.return-url.com/?submerchant=123",
    });
    expect(result.pspReference).toBe("8315748692943050");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/cal/services/Hop/v6/getPciQuestionnaireUrl");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("throws HopError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "000", status: 400, message: "bad request" }, 400)),
    });
    const error = await client.getOnboardingUrl({ accountHolderCode: "H" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HopError);
    const err = error as HopError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("000");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Success" })),
        captured
      ),
    });
    const result = await client.getPciQuestionnaireUrl({ accountHolderCode: "H" });
    expect(result.resultCode).toBe("Success");
    expect(captured.length).toBe(3);
  });

  test("honours Retry-After on 429 responses", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" })
            : jsonResponse({ resultCode: "Success" }),
        captured
      ),
    });
    const result = await client.getOnboardingUrl({ accountHolderCode: "H" });
    expect(result.resultCode).toBe("Success");
    expect(captured.length).toBe(2);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.getOnboardingUrl({ accountHolderCode: "H" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HopError);
    expect((error as HopError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getPciQuestionnaireUrl({ accountHolderCode: "H" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.getOnboardingUrl({ accountHolderCode: "H" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HopError);
    expect((error as HopError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.getOnboardingUrl({ accountHolderCode: "H" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HopError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getPciQuestionnaireUrl({ accountHolderCode: "H" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HopError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("getOnboardingUrl handler validates input and forwards optional fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success", invalidFields: [] }), captured),
    });
    const tool = tools.find((t) => t.name === "getOnboardingUrl");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      accountHolderCode: "CODE_OF_ACCOUNT_HOLDER",
      collectInformation: { bankDetails: false },
      editMode: true,
      platformName: "Platform",
      returnUrl: "https://your.return-url.com/",
      shopperLocale: "pt-BR",
      showPages: { welcomePage: true },
    })) as { resultCode?: string };
    expect(result.resultCode).toBe("Success");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      accountHolderCode: "CODE_OF_ACCOUNT_HOLDER",
      collectInformation: { bankDetails: false },
      editMode: true,
      platformName: "Platform",
      returnUrl: "https://your.return-url.com/",
      shopperLocale: "pt-BR",
      showPages: { welcomePage: true },
    });
  });

  test("getPciQuestionnaireUrl handler sends only the provided fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const tool = tools.find((t) => t.name === "getPciQuestionnaireUrl");
    if (!tool) throw new Error("tool missing");
    await tool.handler({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(onboardingUrlInput.safeParse({}).success).toBe(false);
    expect(onboardingUrlInput.safeParse({ accountHolderCode: "H", unexpected: true }).success).toBe(false);
    expect(pciQuestionnaireUrlInput.safeParse({}).success).toBe(false);
    expect(pciQuestionnaireUrlInput.safeParse({ accountHolderCode: "H", returnUrl: "x".repeat(501) }).success).toBe(false);
    expect(pciQuestionnaireUrlInput.safeParse({ accountHolderCode: "H" }).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(2);
    expect(findTool("getPciQuestionnaireUrl")?.path).toBe("/getPciQuestionnaireUrl");
    expect(findTool("missing")).toBeUndefined();
  });
});
