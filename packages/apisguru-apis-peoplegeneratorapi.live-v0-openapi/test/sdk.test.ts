import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PeopleGeneratorClient,
  SDK_ENDPOINTS,
  assertPersonNumber,
  buildUrl,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, NoInput, PersonNumberInput, createTools, findTool, findToolByPath } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  custom: string | null;
}

const ADDRESS_SAMPLE = {
  city: "Springfield",
  country: "United States",
  countryCode: "US",
  geonameId: 4409896,
  ipAddress: "192.0.2.10",
  phoneNumber: "+1-555-0100",
  state: "Illinois",
  streetAddress: "742 Evergreen Terrace",
  zip: "62701",
};

const PERSON_SAMPLE = {
  address: ADDRESS_SAMPLE,
  age: 41,
  bloodType: "O+",
  ccNumber: "4111111111111111",
  creditScore: 712,
  doB: "1984-03-11",
  email: "ada@example.com",
  eyeColor: "brown",
  gender: "female",
  gpa: 3.42,
  hasChildren: true,
  hasDegree: true,
  height: 171.5,
  incomeUSD: 84000,
  job: "Engineer",
  married: false,
  name: "Ada Lovelace",
  politicalLeaning: -1.25,
  religion: "none",
  username: "ada.l",
  weight: 64.2,
};

const LIFESTORY_SAMPLE = { lifestory: "Born in Springfield, Ada studied mathematics.", person: PERSON_SAMPLE };

const EXPECTED_KEYS: readonly string[] = [
  "GET /api/address",
  "GET /api/address/",
  "GET /api/lifestory",
  "GET /api/lifestory/",
  "GET /api/person",
  "GET /api/person/",
  "GET /api/person/age",
  "GET /api/person/age/",
  "GET /api/person/bloodtype",
  "GET /api/person/bloodtype/",
  "GET /api/person/creditcardnumber",
  "GET /api/person/creditcardnumber/",
  "GET /api/person/creditscore",
  "GET /api/person/creditscore/",
  "GET /api/person/email",
  "GET /api/person/email/",
  "GET /api/person/eyecolor",
  "GET /api/person/eyecolor/",
  "GET /api/person/gender",
  "GET /api/person/gender/",
  "GET /api/person/gpa",
  "GET /api/person/gpa/",
  "GET /api/person/haschildren",
  "GET /api/person/haschildren/",
  "GET /api/person/hasdegree",
  "GET /api/person/hasdegree/",
  "GET /api/person/height",
  "GET /api/person/height/",
  "GET /api/person/income",
  "GET /api/person/income/",
  "GET /api/person/job",
  "GET /api/person/job/",
  "GET /api/person/maritalstatus",
  "GET /api/person/maritalstatus/",
  "GET /api/person/name",
  "GET /api/person/name/",
  "GET /api/person/politicalleaning",
  "GET /api/person/politicalleaning/",
  "GET /api/person/religion",
  "GET /api/person/religion/",
  "GET /api/person/username",
  "GET /api/person/username/",
  "GET /api/person/weight",
  "GET /api/person/weight/",
  "GET /api/person/{number}",
  "GET /api/person/{number}/",
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("accept"),
      custom: headers.get("X-Trace"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest parity", () => {
  test("SDK_ENDPOINTS lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.length).toBe(EXPECTED_KEYS.length);
    expect([...keys].sort()).toEqual([...EXPECTED_KEYS].sort());
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
      expect(entry.method).toBe("GET");
    }
  });

  test("MCP_TOOLS covers the same operation set with schemas and handlers", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(mcpKeys.length).toBe(EXPECTED_KEYS.length);
    expect([...mcpKeys].sort()).toEqual([...EXPECTED_KEYS].sort());
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...mcpKeys].sort()).toEqual([...sdkKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});

describe("PeopleGeneratorClient", () => {
  test("generateAddress requests /api/address and parses the address payload", async () => {
    const mock = makeFetch([jsonResponse(ADDRESS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const address = await client.generateAddress();

    expect(address.city).toBe("Springfield");
    expect(address.geonameId).toBe(4409896);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("*/*");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://peoplegeneratorapi.live");
    expect(url.pathname).toBe("/api/address");
  });

  test("generateAddressTrailing keeps the trailing slash on the address route", async () => {
    const mock = makeFetch([jsonResponse(ADDRESS_SAMPLE)]);
    const client = new PeopleGeneratorClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.generateAddressTrailing();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/address/");
  });

  test("getPerson parses nested address and demographic fields", async () => {
    const mock = makeFetch([jsonResponse(PERSON_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const person = await client.getPerson();

    expect(person.name).toBe("Ada Lovelace");
    expect(person.address?.zip).toBe("62701");
    expect(person.gpa).toBeCloseTo(3.42, 5);
    expect(person.married).toBe(false);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/person");
  });

  test("generateLifeStory returns the narrative and embedded person", async () => {
    const mock = makeFetch([jsonResponse(LIFESTORY_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const story = await client.generateLifeStory();

    expect(story.lifestory).toContain("Springfield");
    expect(story.person?.username).toBe("ada.l");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/lifestory");
  });

  test("scalar endpoints return numbers, strings and booleans", async () => {
    const mock = makeFetch([
      jsonResponse(41),
      jsonResponse(3.42),
      jsonResponse(true),
      jsonResponse("Ada Lovelace"),
      jsonResponse("O+"),
    ]);
    const client = createClient({ fetch: mock.fetch });

    expect(await client.age()).toBe(41);
    expect(await client.gpa()).toBeCloseTo(3.42, 5);
    expect(await client.hasChildren()).toBe(true);
    expect(await client.name()).toBe("Ada Lovelace");
    expect(await client.bloodType()).toBe("O+");

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/api/person/age",
      "/api/person/gpa",
      "/api/person/haschildren",
      "/api/person/name",
      "/api/person/bloodtype",
    ]);
  });

  test("getCompressedPerson encodes the path parameter and returns byte chunks", async () => {
    const mock = makeFetch([jsonResponse(["AAEC", "AwQF"])]);
    const client = createClient({ fetch: mock.fetch });
    const chunks = await client.getCompressedPerson(42);

    expect(chunks).toEqual(["AAEC", "AwQF"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/person/42");

    const trailing = makeFetch([jsonResponse(["AAEC"])]);
    await createClient({ fetch: trailing.fetch }).getCompressedPersonTrailing(7);
    expect(new URL(trailing.calls[0]?.url ?? "").pathname).toBe("/api/person/7/");
  });

  test("getCompressedPerson rejects non-integer and out-of-range numbers before requesting", () => {
    const mock = makeFetch([jsonResponse(["AAEC"])]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.getCompressedPerson(1.5)).toThrow("number must be an integer");
    expect(() => client.getCompressedPerson(2147483648)).toThrow(
      "number must fit in a signed 32-bit integer"
    );
    expect(mock.calls.length).toBe(0);
    expect(assertPersonNumber(-1)).toBe(-1);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(41)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    expect(await client.age()).toBe(41);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 before giving up on a persistent failure", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(PERSON_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    expect((await client.getPerson()).email).toBe("ada@example.com");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPerson()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.generateAddress()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection and non-http protocols", async () => {
    const mock = makeFetch([jsonResponse(ADDRESS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.generateAddress()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(() => buildUrl("ftp://example.test", "/api/person")).toThrow("Unsupported protocol: ftp:");
    expect(buildUrl("https://example.test/base", "/api/person")).toBe(
      "https://example.test/base/api/person"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("generate_person handler validates empty input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PERSON_SAMPLE)]);
    const tool = findTool("generate_person", { fetch: mock.fetch });
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect((result as { name?: string }).name).toBe("Ada Lovelace");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/person");
  });

  test("compressed_person handler forwards the validated path number", async () => {
    const mock = makeFetch([jsonResponse(["AAEC"])]);
    const tool = findToolByPath("/api/person/{number}", { fetch: mock.fetch });
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(tool.inputSchema.safeParse({ number: "42" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ number: 42, extra: 1 }).success).toBe(false);
    const parsed = tool.inputSchema.safeParse({ number: 42 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual(["AAEC"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/person/42");
  });

  test("every tool has a distinct name and a working schema", () => {
    const tools = createTools({ baseUrl: "https://example.test" });
    expect(tools.length).toBe(EXPECTED_KEYS.length);
    for (const tool of tools) {
      const schema = tool.path.includes("{number}") ? PersonNumberInput : NoInput;
      expect(tool.inputSchema).toBe(schema);
    }
    expect(findTool("person_age")?.path).toBe("/api/person/age");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});
