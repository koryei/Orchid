import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LegalEntityClient,
  LegalEntityError,
  SDK_ENDPOINTS,
  createClient,
  type Document,
} from "../src/client";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp";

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

const SPEC_ENDPOINTS: { method: string; path: string }[] = [
  { method: "POST", path: "/businessLines" },
  { method: "DELETE", path: "/businessLines/{id}" },
  { method: "GET", path: "/businessLines/{id}" },
  { method: "PATCH", path: "/businessLines/{id}" },
  { method: "POST", path: "/documents" },
  { method: "DELETE", path: "/documents/{id}" },
  { method: "GET", path: "/documents/{id}" },
  { method: "PATCH", path: "/documents/{id}" },
  { method: "POST", path: "/legalEntities" },
  { method: "GET", path: "/legalEntities/{id}" },
  { method: "PATCH", path: "/legalEntities/{id}" },
  { method: "GET", path: "/legalEntities/{id}/businessLines" },
  { method: "POST", path: "/legalEntities/{id}/checkVerificationErrors" },
  { method: "POST", path: "/legalEntities/{id}/confirmDataReview" },
  { method: "POST", path: "/legalEntities/{id}/onboardingLinks" },
  { method: "GET", path: "/legalEntities/{id}/pciQuestionnaires" },
  { method: "POST", path: "/legalEntities/{id}/pciQuestionnaires/generatePciTemplates" },
  { method: "POST", path: "/legalEntities/{id}/pciQuestionnaires/signPciTemplates" },
  { method: "GET", path: "/legalEntities/{id}/pciQuestionnaires/{pciid}" },
  { method: "POST", path: "/legalEntities/{id}/termsOfService" },
  { method: "PATCH", path: "/legalEntities/{id}/termsOfService/{termsofservicedocumentid}" },
  { method: "GET", path: "/legalEntities/{id}/termsOfServiceAcceptanceInfos" },
  { method: "GET", path: "/legalEntities/{id}/termsOfServiceStatus" },
  { method: "GET", path: "/themes" },
  { method: "GET", path: "/themes/{id}" },
  { method: "POST", path: "/transferInstruments" },
  { method: "DELETE", path: "/transferInstruments/{id}" },
  { method: "GET", path: "/transferInstruments/{id}" },
  { method: "PATCH", path: "/transferInstruments/{id}" },
];

const documentBody: Document = {
  description: "Registration doc",
  type: "registrationDocument",
  attachments: [{ content: "JVBERi0xLjQK" }],
};

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))).toEqual(SPEC_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(SPEC_ENDPOINTS);
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("LegalEntityClient", () => {
  test("createBusinessLine posts JSON to the default base URL with the API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () => jsonResponse({ id: "SE322KT223222D5FJ7TJN2986", industryCode: "4531", service: "banking" }),
        captured
      ),
    });
    const result = await client.createBusinessLine({
      industryCode: "4531",
      legalEntityId: "LE00000000000000000000001",
      service: "banking",
    });
    expect(result.id).toBe("SE322KT223222D5FJ7TJN2986");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/businessLines`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      industryCode: "4531",
      legalEntityId: "LE00000000000000000000001",
      service: "banking",
    });
  });

  test("getDocument fills path parameters, encodes them and forwards query parameters", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ id: "DOC/1", description: "doc", type: "vatDocument" }), captured),
    });
    const result = await client.getDocument("DOC/1", true);
    expect(result.id).toBe("DOC/1");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/documents/DOC%2F1?skipContent=true`);
  });

  test("updateDocument honours a custom base URL, basic auth and header parameters", async () => {
    const captured: Captured[] = [];
    const client = new LegalEntityClient({
      baseUrl: "https://example.test/lem/v3/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ id: "DOC1", description: "updated", type: "proofOfIndustry" }), captured),
    });
    await client.updateDocument("DOC1", documentBody, "0_0001");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/lem/v3/documents/DOC1");
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(call.headers.get("x-requested-verification-code")).toBe("0_0001");
  });

  test("deleteTransferInstrument resolves with no content and interpolates the id", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => new Response(null, { status: 204 }), captured) });
    const result = await client.deleteTransferInstrument("SE322JV223222F5GNXSR89TMW");
    expect(result).toBeUndefined();
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/transferInstruments/SE322JV223222F5GNXSR89TMW`);
  });

  test("getTermsOfServiceStatus sends the legal entity id in the path", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ termsOfServiceTypes: ["adyenIssuing"] }), captured),
    });
    const result = await client.getTermsOfServiceStatus("LE00000000000000000000001");
    expect(result.termsOfServiceTypes).toEqual(["adyenIssuing"]);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/legalEntities/LE00000000000000000000001/termsOfServiceStatus`);
  });

  test("updateBusinessLine patches the business line with a JSON body", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ id: "BL1", industryCode: "55", service: "banking" }), captured),
    });
    const result = await client.updateBusinessLine("BL1", { industryCode: "55" });
    expect(result.industryCode).toBe("55");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/businessLines/BL1`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ industryCode: "55" });
  });

  test("confirmDataReview posts without a body and returns the review timestamp", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ dataReviewedAt: "2023-11-13T15:19:02Z" }), captured),
    });
    const result = await client.confirmDataReview("LE1");
    expect(result.dataReviewedAt).toBe("2023-11-13T15:19:02Z");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/legalEntities/LE1/confirmDataReview`);
    expect(call.body).toBeUndefined();
  });

  test("throws LegalEntityError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400 }, 400)),
    });
    const error = await client.getLegalEntity("LE1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LegalEntityError);
    const err = error as LegalEntityError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }) : jsonResponse({ themes: [] }),
        captured
      ),
    });
    const result = await client.listHostedOnboardingPageThemes();
    expect(result.themes).toEqual([]);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 503", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "unavailable" }, 503), captured),
    });
    const error = await client.getOnboardingLinkTheme("THEME1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LegalEntityError);
    expect((error as LegalEntityError).status).toBe(503);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getPciQuestionnaireDetails("LE1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.getPciQuestionnaireDetails("LE1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LegalEntityError);
    expect((error as LegalEntityError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({ apiKey: "key\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getBusinessLine("BL1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LegalEntityError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs and missing path parameters", async () => {
    const fileClient = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const protocolError = await fileClient.getBusinessLine("BL1").catch((e: unknown) => e);
    expect(protocolError).toBeInstanceOf(LegalEntityError);
    expect((protocolError as Error).message).toContain("Unsupported protocol");

    const client = createClient({ fetch: mockFetch(() => jsonResponse({})) });
    const missingParam = await client.getPciQuestionnaire("LE1", "").catch((e: unknown) => e);
    expect(missingParam).toBeInstanceOf(LegalEntityError);
    expect((missingParam as Error).message).toContain("Missing path parameter");
  });
});

describe("MCP tools", () => {
  test("createLegalEntity handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ id: "LE00000000000000000000001", type: "individual" }), captured),
    });
    const tool = tools.find((t) => t.name === "createLegalEntity");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      body: {
        type: "individual",
        individual: {
          name: { firstName: "Shelly", lastName: "Eller" },
          residentialAddress: { country: "NL", city: "Amsterdam" },
        },
      },
      requestedVerificationCode: "1_3004",
    })) as { id?: string };
    expect(result.id).toBe("LE00000000000000000000001");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.headers.get("x-requested-verification-code")).toBe("1_3004");
  });

  test("getDocument handler forwards the skipContent flag", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ id: "DOC1", description: "doc", type: "vatDocument" }), captured),
    });
    const tool = tools.find((t) => t.name === "getDocument");
    if (!tool) throw new Error("tool missing");
    await tool.handler({ id: "DOC1", skipContent: true });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/documents/DOC1?skipContent=true`);
  });

  test("listHostedOnboardingPageThemes handler performs a GET without a body", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ themes: [] }), captured) });
    const tool = tools.find((t) => t.name === "listHostedOnboardingPageThemes");
    if (!tool) throw new Error("tool missing");
    await tool.handler({});
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    const createLegalEntity = findTool("createLegalEntity");
    if (!createLegalEntity) throw new Error("tool missing");
    expect(createLegalEntity.inputSchema.safeParse({}).success).toBe(false);
    expect(createLegalEntity.inputSchema.safeParse({ body: { type: "individual" }, unexpected: true }).success).toBe(false);
    expect(createLegalEntity.inputSchema.safeParse({ body: { type: "individual" } }).success).toBe(true);
    expect(createLegalEntity.inputSchema.safeParse({ body: { type: "partnership" } }).success).toBe(false);

    const acceptTerms = findTool("acceptTermsOfService");
    if (!acceptTerms) throw new Error("tool missing");
    expect(
      acceptTerms.inputSchema.safeParse({ id: "LE1", termsofservicedocumentid: "TOS1", body: { acceptedBy: "LE2" } })
        .success
    ).toBe(true);
    expect(acceptTerms.inputSchema.safeParse({ id: "LE1", body: { acceptedBy: "LE2" } }).success).toBe(false);

    const createBusinessLine = findTool("createBusinessLine");
    if (!createBusinessLine) throw new Error("tool missing");
    expect(
      createBusinessLine.inputSchema.safeParse({ industryCode: "4531", legalEntityId: "LE1", service: "banking" }).success
    ).toBe(true);
    expect(createBusinessLine.inputSchema.safeParse({ industryCode: "4531", legalEntityId: "LE1" }).success).toBe(false);
    expect(
      createBusinessLine.inputSchema.safeParse({
        industryCode: "4531",
        legalEntityId: "LE1",
        service: "lending",
      }).success
    ).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    expect(findTool("getTermsOfServiceStatus")?.path).toBe("/legalEntities/{id}/termsOfServiceStatus");
    expect(findTool("checkLegalEntitysVerificationErrors")?.method).toBe("POST");
    expect(findTool("missing")).toBeUndefined();
  });
});
