import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FakeIdentityClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const personPayload = {
  success: { total: 1 },
  contents: {
    name: { first: "Brittany", last: "Mohr", full: "Brittany Mohr" },
    phone: "1-542-830-8666 x4187",
    email: "mohr1963@hotmail.com",
    birthday: "1975/03/13",
    address: {
      address: "6029 Homenick Ridges Suite 551",
      city: "Adelbertshire",
      state: "Connecticut",
      country: "USA",
      postalcode: "06305-2706",
    },
    "credit-card": { type: "MasterCard", number: "4539572808851695", expiration: "12/20" },
  },
  copyright: "https://fungenerators.com/",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /identity/company",
      "GET /identity/company/address",
      "GET /identity/company/name",
      "GET /identity/company/phonenumber",
      "GET /identity/person",
      "GET /identity/person/address",
      "GET /identity/person/creditcard",
      "GET /identity/person/email",
      "GET /identity/person/name",
      "GET /identity/person/name/first",
      "GET /identity/person/name/last",
      "GET /identity/person/phonenumber",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FakeIdentityClient", () => {
  test("getPersonIdentity hits /identity/person and sends the API secret header", async () => {
    const { fetch, calls } = mockFetch(() => json(personPayload));
    const client = new FakeIdentityClient({ fetch, apiSecret: "secret-value" });
    const result = await client.getPersonIdentity();
    expect(result.contents?.name?.full).toBe("Brittany Mohr");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/identity/person");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCompanyIdentity returns the company envelope", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        success: { total: 1 },
        contents: { name: "Walker-Crist", domain: "walker-crist.xyz" },
        copyright: "https://fungenerators.com/",
      })
    );
    const client = createClient({ fetch });
    const result = await client.getCompanyIdentity();
    expect(result.contents?.domain).toBe("walker-crist.xyz");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/identity/company");
  });

  test("limit generators forward the limit query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 2 }, contents: { names: ["Trantow", "Abshire"] } })
    );
    const client = new FakeIdentityClient({ fetch });
    const result = await client.getPersonLastNames({ limit: 2 });
    expect(result.contents?.names).toEqual(["Trantow", "Abshire"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/identity/person/name/last");
    expect(url.searchParams.get("limit")).toBe("2");
    await expect(client.getPersonLastNames({ limit: 0 })).rejects.toThrow("positive integer");
  });

  test("name generators forward gender and limit, normalized to lowercase", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { names: ["Helga"] } })
    );
    const client = new FakeIdentityClient({ fetch });
    const result = await client.getPersonFirstNames({ gender: "Female", limit: 1 });
    expect(result.contents?.names).toEqual(["Helga"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/identity/person/name/first");
    expect(url.searchParams.get("gender")).toBe("female");
    expect(url.searchParams.get("limit")).toBe("1");
    await expect(client.getPersonNames({ gender: "f3male" })).rejects.toThrow("Invalid gender");
  });

  test("address, email, phone and credit card generators decode their payloads", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        success: { total: 1 },
        contents: {
          addresses: [{ city: "West Marge", postalcode: "09983" }],
          emails: ["lehner.alta@gmail.com"],
          phonenumbers: ["1-800-976-4219"],
          creditcards: [{ type: "Visa", number: "4556029936375707" }],
        },
      })
    );
    const client = new FakeIdentityClient({ fetch });
    const addresses = await client.getPersonAddresses();
    expect(addresses.contents?.addresses?.[0]?.postalcode).toBe("09983");
    const emails = await client.getPersonEmails();
    expect(emails.contents?.emails?.[0]).toBe("lehner.alta@gmail.com");
    const phones = await client.getCompanyPhoneNumbers();
    expect(phones.contents?.phonenumbers?.[0]).toBe("1-800-976-4219");
    const cards = await client.getPersonCreditCards();
    expect(cards.contents?.creditcards?.[0]?.number).toBe("4556029936375707");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/identity/person/address",
      "/identity/person/email",
      "/identity/company/phonenumber",
      "/identity/person/creditcard",
    ]);
  });

  test("base URL is normalized and unsupported protocols are rejected", () => {
    expect(() => new FakeIdentityClient({ baseUrl: "ftp://example.test" }).buildUrl("/identity/person")).toThrow(
      "Unsupported protocol"
    );
    const client = new FakeIdentityClient({ baseUrl: "https://example.test/api/v1/" });
    expect(client.buildUrl("/identity/person").toString()).toBe("https://example.test/api/v1/identity/person");
    expect(client.buildUrl("/identity/person/name", { gender: "male", empty: "" }).toString()).toBe(
      "https://example.test/api/v1/identity/person/name?gender=male"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ success: { total: 0 }, contents: { names: [] } })
    );
    const client = new FakeIdentityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCompanyNames();
    expect(result.contents?.names).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new FakeIdentityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPersonIdentity().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new FakeIdentityClient({ fetch, maxRetries: 3 });
    await expect(client.getPersonEmails()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FakeIdentityClient({ fetch, maxRetries: 0 });
    await expect(client.getCompanyIdentity()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new FakeIdentityClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getPersonIdentity()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts the request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FakeIdentityClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPersonIdentity({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_person_identity handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(personPayload));
    const tools = createMcpTools(new FakeIdentityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_person_identity");
    if (!tool) {
      throw new Error("get_person_identity tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").contents.email).toBe("mohr1963@hotmail.com");
  });

  test("get_person_names validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new FakeIdentityClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_person_names", { gender: "not a gender" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_person_names", { gender: "male", limit: 3 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("limit based handlers forward their query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { addresses: [{ city: "Coleport" }] } })
    );
    const server = createMcpServer(new FakeIdentityClient({ fetch }));
    const result = await server.callTool("get_company_addresses", { limit: 5 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/identity/company/address");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new FakeIdentityClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-fungenerators.com-fake-identity-1.5-swagger");
    expect(server.version).toBe("1.5");
  });
});
