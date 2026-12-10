import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathParam,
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/prs.openbanking.opendata.v2.2+json", ...headers },
  });
}

const META = {
  LastUpdated: "2024-01-01T00:00:00Z",
  TotalResults: 1,
  Agreement: "Use of the APIs and any related data will be subject to the terms",
  License: "https://www.openbanking.org.uk/open-licence",
  TermsOfUse: "https://www.openbanking.org.uk/terms",
};

const ENVELOPE = { meta: META, data: [{ Brand: [] }] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /open-banking/v2.2/business-current-accounts",
      "GET /open-banking/v2.2/commercial-credit-cards",
      "GET /open-banking/v2.2/personal-current-accounts",
      "GET /open-banking/v2.2/unsecured-sme-loans",
      "GET /x-open-banking/v2.2/business-current-accounts/segment/{segment}",
      "GET /x-open-banking/v2.2/commercial-credit-cards/segment/{segment}",
      "GET /x-open-banking/v2.2/personal-current-accounts/segment/{segment}",
      "GET /x-open-banking/v2.2/unsecured-sme-loans/segment/{segment}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBusinessCurrentAccounts hits the BCA path and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVELOPE));
    const client = new OrchidClient({ fetch });
    const result = await client.listBusinessCurrentAccounts();
    expect(result.meta.TotalResults).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://dikpeqbnwi3kx.cloudfront.net/open-banking/v2.2/business-current-accounts"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe(
      "application/prs.openbanking.opendata.v2.2+json"
    );
  });

  test("listCommercialCreditCards, listPersonalCurrentAccounts and listUnsecuredSmeLoans use distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVELOPE));
    const client = createClient({ fetch });
    await client.listCommercialCreditCards();
    await client.listPersonalCurrentAccounts();
    await client.listUnsecuredSmeLoans();
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/open-banking/v2.2/commercial-credit-cards",
      "/open-banking/v2.2/personal-current-accounts",
      "/open-banking/v2.2/unsecured-sme-loans",
    ]);
  });

  test("segment methods encode the path parameter under /x-open-banking", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVELOPE));
    const client = new OrchidClient({ fetch });
    await client.listBusinessCurrentAccountsBySegment("ClientAccount");
    await client.listCommercialCreditCardsBySegment("General");
    await client.listPersonalCurrentAccountsBySegment("Graduate");
    await client.listUnsecuredSmeLoansBySegment("AgricultureSector");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/x-open-banking/v2.2/business-current-accounts/segment/ClientAccount",
      "/x-open-banking/v2.2/commercial-credit-cards/segment/General",
      "/x-open-banking/v2.2/personal-current-accounts/segment/Graduate",
      "/x-open-banking/v2.2/unsecured-sme-loans/segment/AgricultureSector",
    ]);
  });

  test("honours a custom base URL trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVELOPE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listPersonalCurrentAccounts();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/open-banking/v2.2/personal-current-accounts");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ status: "429" }, 429, { "Retry-After": "0" }) : json(ENVELOPE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBusinessCurrentAccounts()).resolves.toEqual(ENVELOPE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "503" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUnsecuredSmeLoans().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: "503" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "400" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCommercialCreditCards()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPersonalCurrentAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listUnsecuredSmeLoans({ signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and serialises query values", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl(
      "/open-banking/v2.2/personal-current-accounts",
      { page: 2, flag: true, empty: "", missing: undefined, nothing: null }
    );
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("flag")).toBe("true");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.has("nothing")).toBe(false);
  });

  test("encodePathParam rejects traversal and CRLF payloads", () => {
    expect(encodePathParam("Standard")).toBe("Standard");
    expect(() => encodePathParam("../etc/passwd")).toThrow("Invalid path parameter");
    expect(() => encodePathParam("a\r\nb")).toThrow("Invalid path parameter");
    expect(() => encodePathParam("")).toThrow("must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("segment tools require a segment string", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.name === "list_personal_current_accounts_by_segment"
    );
    if (!tool) {
      throw new Error("segment tool missing");
    }
    expect(tool.inputSchema.safeParse({ segment: "Graduate" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ segment: "" }).success).toBe(false);
  });

  test("list_business_current_accounts handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVELOPE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_business_current_accounts");
    if (!tool) {
      throw new Error("list_business_current_accounts tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENVELOPE));
    expect(calls).toHaveLength(1);
  });

  test("segment handler forwards the segment to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVELOPE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_commercial_credit_cards_by_segment", {
      segment: "General",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/x-open-banking/v2.2/commercial-credit-cards/segment/General"
    );
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "429" }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0, baseDelayMs: 1 }));
    const invalid = await server.callTool("list_unsecured_sme_loans_by_segment", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_unsecured_sme_loans_by_segment", {
      segment: "Business",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(ENVELOPE)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
