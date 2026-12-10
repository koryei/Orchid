import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TestCardClient,
  TestCardError,
  createClient,
  type CreateTestCardRangesRequest,
} from "../src/client";
import { MCP_TOOLS, createMcpTools, createTestCardRangesInput, findTool } from "../src/mcp";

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

const SPEC_ENDPOINTS = [{ method: "POST", path: "/createTestCardRanges", operationId: "post-createTestCardRanges" }];

const sampleRequest: CreateTestCardRangesRequest = {
  accountCode: "TestAccount",
  accountTypeCode: "Company",
  testCardRanges: [
    {
      cardHolderName: "Adyen Test",
      expiryMonth: "MARCH",
      expiryYear: 2030,
      rangeStart: "5432123412341234",
      rangeEnd: "5432123412344321",
      cvc: "737",
      address: { streetAddress: "1 Infinite Loop, Cupertino", zip: "CA 95014" },
    },
  ],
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

describe("TestCardClient", () => {
  test("createTestCardRanges posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () =>
          jsonResponse({
            rangeCreationResults: [{ cardNumberRangeStart: "5432123412341234", cardNumberRangeEnd: "5432123412344321", creationResultCode: "CREATED" }],
          }),
        captured
      ),
    });
    const result = await client.createTestCardRanges(sampleRequest);
    expect(result.rangeCreationResults[0]?.creationResultCode).toBe("CREATED");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/createTestCardRanges`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(sampleRequest);
  });

  test("honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new TestCardClient({
      baseUrl: "https://example.test/pal/services/TestCard/v1/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ rangeCreationResults: [] }), captured),
    });
    const result = await client.createTestCardRanges(sampleRequest);
    expect(result.rangeCreationResults).toEqual([]);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/pal/services/TestCard/v1/createTestCardRanges");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("throws TestCardError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400, message: "Invalid range" }, 400)),
    });
    const error = await client.createTestCardRanges(sampleRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TestCardError);
    const err = error as TestCardError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3
            ? jsonResponse({ message: "unavailable" }, 503)
            : jsonResponse({ rangeCreationResults: [{ cardNumberRangeStart: "1", cardNumberRangeEnd: "2", creationResultCode: "CREATED" }] }),
        captured
      ),
    });
    const result = await client.createTestCardRanges(sampleRequest);
    expect(result.rangeCreationResults.length).toBe(1);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.createTestCardRanges(sampleRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TestCardError);
    expect((error as TestCardError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.createTestCardRanges(sampleRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.createTestCardRanges(sampleRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TestCardError);
    expect((error as TestCardError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.createTestCardRanges(sampleRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TestCardError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.createTestCardRanges(sampleRequest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TestCardError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("createTestCardRanges handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(
        () =>
          jsonResponse({
            rangeCreationResults: [{ cardNumberRangeStart: "5432123412341234", cardNumberRangeEnd: "5432123412344321", creationResultCode: "ALREADY_EXISTS", message: "exists" }],
          }),
        captured
      ),
    });
    const tool = tools.find((t) => t.name === "createTestCardRanges");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      accountCode: "TestAccount",
      accountTypeCode: "MerchantAccount",
      testCardRanges: [
        {
          cardHolderName: "Adyen Test",
          expiryMonth: "JANUARY",
          expiryYear: 2031,
          rangeStart: "5432123412341234",
          rangeEnd: "5432123412344321",
          threeDDirectoryServerResponse: "Y",
          threeDUsername: "user",
          threeDPassword: "pass",
        },
      ],
    })) as { rangeCreationResults: Array<{ creationResultCode: string }> };
    expect(result.rangeCreationResults[0]?.creationResultCode).toBe("ALREADY_EXISTS");
    expect(captured.length).toBe(1);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      accountCode: "TestAccount",
      accountTypeCode: "MerchantAccount",
      testCardRanges: [
        {
          cardHolderName: "Adyen Test",
          expiryMonth: "JANUARY",
          expiryYear: 2031,
          rangeStart: "5432123412341234",
          rangeEnd: "5432123412344321",
          threeDDirectoryServerResponse: "Y",
          threeDUsername: "user",
          threeDPassword: "pass",
        },
      ],
    });
  });

  test("strict schema rejects unknown keys, missing fields and invalid values", () => {
    expect(createTestCardRangesInput.safeParse({}).success).toBe(false);
    expect(
      createTestCardRangesInput.safeParse({ accountCode: "A", accountTypeCode: "Company", testCardRanges: [], extra: true })
        .success
    ).toBe(false);
    expect(createTestCardRangesInput.safeParse({ accountCode: "A", accountTypeCode: "Company" }).success).toBe(false);
    expect(
      createTestCardRangesInput.safeParse({
        accountCode: "A",
        accountTypeCode: "Company",
        testCardRanges: [{ cardHolderName: "x", expiryMonth: "SMARCH", expiryYear: 2030, rangeStart: "123456", rangeEnd: "123457" }],
      }).success
    ).toBe(false);
    expect(
      createTestCardRangesInput.safeParse({
        accountCode: "A",
        accountTypeCode: "Company",
        testCardRanges: [{ cardHolderName: "x", expiryMonth: "MARCH", expiryYear: 2030, rangeStart: "12345", rangeEnd: "123457" }],
      }).success
    ).toBe(false);
    expect(
      createTestCardRangesInput.safeParse({
        accountCode: "A",
        accountTypeCode: "Company",
        testCardRanges: [{ cardHolderName: "x", expiryMonth: "MARCH", expiryYear: 2030, rangeStart: "123456", rangeEnd: "123457" }],
      }).success
    ).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(1);
    expect(findTool("createTestCardRanges")?.path).toBe("/createTestCardRanges");
    expect(findTool("missing")).toBeUndefined();
  });
});
