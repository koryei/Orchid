import { describe, expect, test } from "bun:test";
import { ApiError, PeopleFindersClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  AddressAutocompleteInput,
  ContactEnrichInput,
  MCP_TOOLS,
  createPhoneEnrichTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

const SUGGESTIONS = {
  suggestions: [
    {
      addressLine1: "1821 Q St",
      addressLine2: "Sacramento, CA",
      city: "Sacramento",
      fullAddress: "1821 Q St, Sacramento, CA",
      houseNumber: "1821",
      id: "addr-1",
      postDirection: "",
      preDirection: "",
      state: "CA",
      streetName: "Q",
      streetType: "St",
    },
  ],
};

const PERSON = {
  person: {
    name: { firstName: "John", middleName: "T", lastName: "Lawrence" },
    age: "42",
    addresses: [{ street: "123 Q Street", city: "Sacramento", state: "CA", zip: "95814" }],
    phones: [{ number: "916-555-0100", type: "mobile", isConnected: true }],
    emails: [{ email: "john@example.com" }],
  },
};

const IDENTITY = {
  identityVerified: true,
  verifiedPeople: [
    {
      identityScore: 100,
      firstName: { matchTypeCode: "Match", value: "John" },
      lastName: { matchTypeCode: "Match", value: "Lawrence" },
      dob: { year: { matchTypeCode: "NA", value: "1980" } },
      addresses: [{ matchTypeCode: "Match", value: "123 Q Street" }],
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers ?? {}).forEach((value, key) => {
      headerRecord[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: headerRecord,
      body: typeof init?.body === "string" ? init.body : "",
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all five POST operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const expected = [
      "/address/autocomplete",
      "/contact/enrich",
      "/email/enrich",
      "/identity/verify_id",
      "/phone/enrich",
    ];
    for (const path of expected) {
      expect(SDK_ENDPOINTS.some((entry) => entry.method === "POST" && entry.path === path)).toBe(true);
      expect(MCP_TOOLS.some((tool) => tool.method === "POST" && tool.path === path)).toBe(true);
    }
  });

  test("every MCP tool exposes a Zod schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("phone_enrich")?.path).toBe("/phone/enrich");
  });
});

describe("PeopleFindersClient", () => {
  test("addressAutocomplete posts the search type header and JSON body", async () => {
    const mock = makeFetch([jsonResponse(SUGGESTIONS)]);
    const client = createClient({
      fetch: mock.fetch,
      credentials: { apiName: "my-key", apiPassword: "my-secret" },
    });
    const result = await client.addressAutocomplete({ Input: "1821 Q" });

    expect(result.suggestions?.[0]?.houseNumber).toBe("1821");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.peoplefinderspro.com");
    expect(url.pathname).toBe("/address/autocomplete");
    expect(call?.headers["galaxy-search-type"]).toBe("DevAPIAddressAutoComplete");
    expect(call?.headers["galaxy-ap-name"]).toBe("my-key");
    expect(call?.headers["galaxy-ap-password"]).toBe("my-secret");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ Input: "1821 Q" });
  });

  test("contactEnrich sends a structured search body and parses the person payload", async () => {
    const mock = makeFetch([jsonResponse(PERSON)]);
    const client = new PeopleFindersClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.contactEnrich({
      FirstName: "John",
      LastName: "Lawrence",
      Address: { addressLine1: "123 Q Street", addressLine2: "Sacramento, CA" },
      Age: 42,
    });

    expect(result.person?.name?.lastName).toBe("Lawrence");
    expect(result.person?.phones?.[0]?.isConnected).toBe(true);
    const call = mock.calls[0];
    expect(call?.headers["galaxy-search-type"]).toBe("DevAPIContactEnrich");
    expect(call?.url).toBe("https://example.test/contact/enrich");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body.Address.addressLine2).toBe("Sacramento, CA");
    expect(body.Age).toBe(42);
  });

  test("emailEnrich and phoneEnrich use their dedicated search types", async () => {
    const mock = makeFetch([jsonResponse(PERSON), jsonResponse(PERSON)]);
    const client = createClient({ fetch: mock.fetch });
    await client.emailEnrich({ Email: "john@example.com" });
    await client.phoneEnrich({ Phone: "(123) 456-7890" });

    expect(mock.calls[0]?.headers["galaxy-search-type"]).toBe("DevAPIEmailID");
    expect(mock.calls[1]?.headers["galaxy-search-type"]).toBe("DevAPICallerID");
    expect(mock.calls[1]?.url).toEndWith("/phone/enrich");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({ Phone: "(123) 456-7890" });
  });

  test("identityVerifyId returns verification detail for matched fields", async () => {
    const mock = makeFetch([jsonResponse(IDENTITY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.identityVerifyId({ FirstName: "John", LastName: "Lawrence" });

    expect(result.identityVerified).toBe(true);
    expect(result.verifiedPeople?.[0]?.identityScore).toBe(100);
    expect(result.verifiedPeople?.[0]?.dob?.year?.value).toBe("1980");
    expect(mock.calls[0]?.url).toEndWith("/identity/verify_id");
    expect(mock.calls[0]?.headers["galaxy-search-type"]).toBe("DevAPIIDVerification");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SUGGESTIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.addressAutocomplete({ Input: "1821 Q" });

    expect(result.suggestions?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(PERSON),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.phoneEnrich({ Phone: "9165550100" });

    expect(result.person?.age).toBe("42");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.emailEnrich({ Email: "x@example.com" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.contactEnrich({ FirstName: "A" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection through custom headers", async () => {
    const mock = makeFetch([jsonResponse(PERSON)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-bad": "a\r\nb" } });

    await expect(client.phoneEnrich({ Phone: "1" })).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("phone_enrich handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PERSON)]);
    const tool = createPhoneEnrichTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ Phone: "916-555-0100" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as typeof PERSON;
    expect(result.person?.emails?.[0]?.email).toBe("john@example.com");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers["galaxy-search-type"]).toBe("DevAPICallerID");
  });

  test("address_autocomplete schema rejects unknown properties", () => {
    expect(AddressAutocompleteInput.safeParse({ Input: "1821 Q", extra: true }).success).toBe(false);
    expect(AddressAutocompleteInput.safeParse({ Input: "1821 Q" }).success).toBe(true);
  });

  test("contact_enrich schema rejects a non-numeric age", () => {
    expect(ContactEnrichInput.safeParse({ Age: "old" }).success).toBe(false);
    expect(ContactEnrichInput.safeParse({ Age: 42, FirstName: "John" }).success).toBe(true);
  });
});
