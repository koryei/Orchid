import { describe, expect, test } from "bun:test";
import { ApiError, CredasClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  AddDataCheckInput,
  MCP_TOOLS,
  UpdateContactDetailsInput,
  VerifyBankAccountInput,
  createGetAllRegTypesTool,
  createUpdateRegistrationStatusTool,
  createVerifyBankAccountTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const REG_ID = "141dbb24-c4ff-4658-9556-15ea25428d48";

const BANK_RESPONSE = {
  accountNumber: "12345678",
  accountNumberValidation: 2,
  accountNumberValidationText: "Valid",
  accountStatus: 2,
  accountStatusText: "Live",
  accountValid: true,
  addressValidation: 2,
  addressValidationText: "Current address",
  checkDate: "2019-08-01T12:15:22",
  checkId: "12345678-1234-5678-abcd-1234567890ab",
  checkStatus: 1,
  error: false,
  hasBeenOverridden: false,
  nameValidation: 2,
  nameValidationText: "Valid",
  referenceId: "RF1234",
  sortcode: "123456",
  sortcodeValidation: 2,
  sortcodeValidationText: "Valid",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200, contentType = "application/json"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function emptyResponse(status = 200): Response {
  return new Response(null, { status });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every Credas operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(37);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(37);
    expect(keys.has("GET /api/registrations/{id}/summary")).toBe(true);
    expect(keys.has("POST /api/web-verifications/by-registrationid")).toBe(true);
    expect(keys.has("PUT /api/registrations/{id}/settings")).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(37);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(37);
  });
});

describe("CredasClient", () => {
  test("sends the apikey header and JSON body for the bank account check", async () => {
    const mock = makeFetch([jsonResponse(BANK_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.verifyBankAccount({
      accountDetails: { sortcode: "123456", accountNumber: "12345678" },
      address: { addressLine1: "10 Downing St", city: "London", postcode: "SW1A2AA", country: "United Kingdom" },
      person: { forename: "Angela", surname: "Specimen" },
      regEntryId: REG_ID,
    });

    expect(result.accountValid).toBe(true);
    expect(result.accountStatusText).toBe("Live");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://pi-api.credas.co.uk");
    expect(url.pathname).toBe("/api/bank-accounts/verify");
    expect(call?.headers.get("apikey")).toBe("secret-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}").accountDetails.sortcode).toBe("123456");
  });

  test("encodes path parameters and query parameters for GET endpoints", async () => {
    const mock = makeFetch([jsonResponse([{ id: "1" }]), jsonResponse({ totalCount: 0 })]);
    const client = new CredasClient({ fetch: mock.fetch, baseUrl: "https://example.test" });

    await client.getRegistrationSupportedIdDocuments(REG_ID);
    await client.getRegistrationSearch({ pageNum: 2, pageSize: 10, surname: "Harper" });

    const first = new URL(mock.calls[0]?.url ?? "");
    expect(first.pathname).toBe(`/api/registrations/${REG_ID}/supported-id-documents`);
    expect(mock.calls[0]?.method).toBe("GET");

    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.pathname).toBe("/api/registrations/search");
    expect(second.searchParams.get("pageNum")).toBe("2");
    expect(second.searchParams.get("pageSize")).toBe("10");
    expect(second.searchParams.get("surname")).toBe("Harper");
    expect(second.searchParams.has("forename")).toBe(false);
  });

  test("omits the apikey header when no key is configured", async () => {
    const mock = makeFetch([jsonResponse([{ id: "12345678-1234-1234-1234-1234567890ab", name: "Standard" }])]);
    const client = createClient({ fetch: mock.fetch });
    const types = await client.getAllRegTypes();

    expect(types.length).toBe(1);
    expect(types[0]?.name).toBe("Standard");
    expect(mock.calls[0]?.headers.has("apikey")).toBe(false);
  });

  test("returns PDF byte-stream responses as JSON strings and as raw text", async () => {
    const mock = makeFetch([jsonResponse("ZGVmZ2hp"), rawResponse("JVBERi0xLjQ=", 200, "application/pdf")]);
    const client = createClient({ fetch: mock.fetch });

    const jsonPdf = await client.getRegistrationPdfExport(REG_ID);
    const binaryPdf = await client.getScanReportPdf(REG_ID);

    expect(jsonPdf).toBe("ZGVmZ2hp");
    expect(binaryPdf).toBe("JVBERi0xLjQ=");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/api/registrations/${REG_ID}/pdf-export`);
    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.pathname).toBe(`/api/images/scan-report-pdf/${REG_ID}`);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ id: REG_ID, regCode: "QX92TAG7" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.addRegistration({
      forename: "Alan",
      surname: "Harper",
      regTypeId: REG_ID,
      sendSms: false,
    });

    expect(result.regCode).toBe("QX92TAG7");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([jsonResponse({}, 503), jsonResponse({}, 503), jsonResponse({ checkStatus: 1 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPropertyRegisterCheckResult(REG_ID);

    expect(result.checkStatus).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "invalid" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCompany(REG_ID)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getRegistrationSummary(REG_ID)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "abc\r\nX-Evil: 1" } });

    await expect(client.getAllRegTypes()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("handles a void 200 response for update endpoints", async () => {
    const mock = makeFetch([emptyResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateRegistrationStatus(REG_ID, { status: 2 });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").status).toBe(2);
  });
});

describe("MCP tool handlers", () => {
  test("verify_bank_account validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(BANK_RESPONSE)]);
    const tool = createVerifyBankAccountTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({
      accountDetails: { sortcode: "123456", accountNumber: "12345678" },
      address: { addressLine1: "10 Downing St", city: "London", postcode: "SW1A2AA", country: "United Kingdom" },
      person: { forename: "Angela", surname: "Specimen" },
      regEntryId: REG_ID,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.sortcode).toBe("123456");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.get("apikey")).toBe("k");
  });

  test("verify_bank_account schema rejects missing required fields", () => {
    expect(VerifyBankAccountInput.safeParse({ regEntryId: REG_ID }).success).toBe(false);
  });

  test("get_all_reg_types handler works with an empty input object", async () => {
    const mock = makeFetch([jsonResponse([{ id: REG_ID, name: "Standard AML Checks" }])]);
    const tool = createGetAllRegTypesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const types = await tool.handler(parsed.data);
    expect(types[0]?.name).toBe("Standard AML Checks");
  });

  test("update_registration_status splits the path id from the body", async () => {
    const mock = makeFetch([emptyResponse()]);
    const tool = createUpdateRegistrationStatusTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ id: REG_ID, status: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/api/registrations/${REG_ID}/status`);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").status).toBe(3);
  });

  test("schemas reject unknown properties and invalid identifiers", () => {
    expect(AddDataCheckInput.safeParse({ checkType: 1, unexpected: true }).success).toBe(false);
    expect(UpdateContactDetailsInput.safeParse({ id: "not-a-uuid", forename: "A", surname: "B" }).success).toBe(false);
    expect(findTool("update_contact_details")?.path).toBe("/api/registrations/{id}/contact-details");
  });
});
