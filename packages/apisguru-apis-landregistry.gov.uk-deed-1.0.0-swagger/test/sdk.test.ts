import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  DeedClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  AddDeedInput,
  DeedApplicationSchema,
  GetDeedInput,
  MCP_TOOLS,
  createAddDeedTool,
  createGetDeedTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const APPLICATION = {
  title_number: "AGB12345",
  borrowers: [
    {
      surname: "Smith",
      forename: "Jane",
      dob: "01/01/1980",
      phone_number: "07123456789",
      address: "30 wakefield rd, plymouth, PL6 3WA",
    },
  ],
  md_ref: "e-MD12345",
  identity_checked: "Y",
  property_address: "30 wakefield rd, plymouth, PL6 3WA",
};

const OPERATIVE_DEED = {
  deed: {
    title_number: "AGB12345",
    property_address: "30 wakefield rd, plymouth, PL6 3WA",
    borrowers: [{ surname: "Smith", forename: "Jane", id: "1234", token: "abcd1234" }],
    md_ref: "e-MD12345",
    lender: { name: "Example Bank", address: "1 High St, London, SW1A 1AA" },
    charge_clause: { cre_code: "CH1", description: "Charge clause text" },
    additional_provisions: [{ additional_provision_code: "AP1", description: "Provision text" }],
    effective_clause: "This deed is made effective",
    deed_status: "Completed",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 201): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ code: 500, message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers POST /deed/ and GET /deed/{deed_reference}", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(["POST /deed/", "GET /deed/{deed_reference}"]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["addDeed", "getDeed"]);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(2);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /deed/", "GET /deed/{deed_reference}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("add_deed")?.method).toBe("POST");
    expect(findTool("get_deed")?.path).toBe("/deed/{deed_reference}");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://api.landregistry.gov.uk/v1");
  });
});

describe("DeedClient", () => {
  test("creates a deed and returns the plain-text deed URL", async () => {
    const mock = makeFetch([textResponse("https://api.landregistry.gov.uk/deed/ABC123")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.addDeed(APPLICATION);

    expect(result).toBe("https://api.landregistry.gov.uk/deed/ABC123");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/deed/`);
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(APPLICATION);
  });

  test("forwards the service token as an Authorization header", async () => {
    const mock = makeFetch([textResponse("https://api.landregistry.gov.uk/deed/ABC123")]);
    const client = new DeedClient({ fetch: mock.fetch });
    await client.addDeed(APPLICATION, "Bearer token-value");

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("fetches an operative deed and parses the nested payload", async () => {
    const mock = makeFetch([jsonResponse(OPERATIVE_DEED)]);
    const client = createClient({ fetch: mock.fetch });
    const deed = await client.getDeed("ABC123");

    expect(deed.deed?.title_number).toBe("AGB12345");
    expect(deed.deed?.borrowers?.[0]?.token).toBe("abcd1234");
    expect(deed.deed?.deed_status).toBe("Completed");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/deed/ABC123`);
  });

  test("encodes the deed reference in the request path", async () => {
    const mock = makeFetch([jsonResponse(OPERATIVE_DEED)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getDeed("A B/C");

    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/deed/A%20B%2FC`);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ code: 429, message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(OPERATIVE_DEED),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const deed = await client.getDeed("ABC123");

    expect(deed.deed?.title_number).toBe("AGB12345");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ code: 503, message: "unavailable" }, 503),
      jsonResponse({ code: 502, message: "bad gateway" }, 502),
      jsonResponse(OPERATIVE_DEED),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const deed = await client.getDeed("ABC123");

    expect(deed.deed?.title_number).toBe("AGB12345");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: 404, message: "Deed not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getDeed("MISSING").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ code: 404, message: "Deed not found" });
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 400 bad request from addDeed", async () => {
    const mock = makeFetch([jsonResponse({ code: 400, message: "Invalid schema" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.addDeed(APPLICATION)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([
      new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getDeed("ABC123")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing deed reference before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(OPERATIVE_DEED)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDeed("")).rejects.toThrow("deedReference is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([textResponse("https://api.landregistry.gov.uk/deed/ABC123")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.addDeed(APPLICATION, "abc\r\nX-Injected: 1")).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a path parameter containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(OPERATIVE_DEED)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getDeed("ABC\r\n123")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("joins the configured base path with the operation path", async () => {
    const mock = makeFetch([jsonResponse(OPERATIVE_DEED)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1/" });

    await client.getDeed("ABC123");
    expect(mock.calls[0]?.url).toBe("https://example.test/v1/deed/ABC123");
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(OPERATIVE_DEED)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(client.getDeed("ABC123")).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("add_deed handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([textResponse("https://api.landregistry.gov.uk/deed/ABC123")]);
    const tool = createAddDeedTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ application: APPLICATION });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.deed_url).toBe("https://api.landregistry.gov.uk/deed/ABC123");
    expect(result.status).toBe(201);
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(APPLICATION);
  });

  test("get_deed handler validates input and returns the operative deed", async () => {
    const mock = makeFetch([jsonResponse(OPERATIVE_DEED)]);
    const tool = createGetDeedTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ deed_reference: "ABC123" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.deed?.deed_status).toBe("Completed");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/deed/ABC123`);
  });

  test("schemas reject invalid and unknown input", () => {
    expect(AddDeedInput.safeParse({ application: APPLICATION, unexpected: true }).success).toBe(false);
    expect(GetDeedInput.safeParse({ deed_reference: "" }).success).toBe(false);
    expect(GetDeedInput.safeParse({}).success).toBe(false);
    expect(DeedApplicationSchema.safeParse({ ...APPLICATION, identity_checked: "N" }).success).toBe(false);
    expect(DeedApplicationSchema.safeParse({ ...APPLICATION, md_ref: "MD12345" }).success).toBe(false);
    expect(
      DeedApplicationSchema.safeParse({
        ...APPLICATION,
        borrowers: [{ ...APPLICATION.borrowers[0], phone_number: "0123456789" }],
      }).success
    ).toBe(false);
    expect(DeedApplicationSchema.safeParse({ ...APPLICATION, borrowers: [] }).success).toBe(false);
  });

  test("get_deed handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ code: 404, message: "Deed not found" }, 404)]);
    const tool = createGetDeedTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler({ deed_reference: "MISSING" })).rejects.toBeInstanceOf(ApiError);
  });
});
