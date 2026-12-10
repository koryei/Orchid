import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /fraud/merchant/v3/add-merchant",
      "POST /fraud/merchant/v3/common/contact-details",
      "POST /fraud/merchant/v3/retro/retro-inquiry-details",
      "POST /fraud/merchant/v3/retro/retro-list",
      "POST /fraud/merchant/v3/termination-inquiry",
      "GET /fraud/merchant/v3/termination-inquiry/{IRN}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("addMerchant posts the JSON body to the add-merchant path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AddMerchantResponse: { MerchantReferenceNumber: "19962015072000000" } })
    );
    const client = new OrchidClient({ fetch });
    const body = { AddMerchantRequest: { AcquirerId: "1996", Merchant: { Name: "THE BAIT SHOP" } } };
    const result = await client.addMerchant({ body });
    expect(result).toEqual({ AddMerchantResponse: { MerchantReferenceNumber: "19962015072000000" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/fraud/merchant/v3/add-merchant");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getContactDetails posts the contact request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ContactResponse: { Contact: [] } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getContactDetails({ body: { ContactRequest: { AcquirerId: "12086" } } });
    expect(result).toEqual({ ContactResponse: { Contact: [] } });
    expect(calls[0]?.url).toBe("https://example.test/api/fraud/merchant/v3/common/contact-details");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ContactRequest: { AcquirerId: "12086" } });
  });

  test("retro endpoints forward the AcquirerId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ RetroResponse: { RefNum: "19962014090200009" } }));
    const client = new OrchidClient({ fetch });
    await client.getRetroInquiryDetails({
      acquirerId: "1996",
      body: { RetroInquiryRequest: { InquiryReferenceNumber: "19962014090200009" } },
    });
    await client.getRetroList({ body: { RetroRequest: { AcquirerId: "1996" } } });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/fraud/merchant/v3/retro/retro-inquiry-details");
    expect(first.searchParams.get("AcquirerId")).toBe("1996");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/fraud/merchant/v3/retro/retro-list");
    expect(second.searchParams.get("AcquirerId")).toBeNull();
  });

  test("createTerminationInquiry sends pagination query params and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ TerminationInquiry: { PageOffset: "0" } }));
    const client = new OrchidClient({ fetch });
    const body = { TerminationInquiryRequest: { AcquirerId: "1996" } };
    const result = await client.createTerminationInquiry({ pageOffset: 0, pageLength: 10, body });
    expect(result).toEqual({ TerminationInquiry: { PageOffset: "0" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/fraud/merchant/v3/termination-inquiry");
    expect(url.searchParams.get("PageOffset")).toBe("0");
    expect(url.searchParams.get("PageLength")).toBe("10");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getTerminationInquiry encodes the IRN path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ TerminationInquiry: {} }));
    const client = new OrchidClient({ fetch });
    await client.getTerminationInquiry({
      irn: "19962016070500348",
      pageOffset: 0,
      pageLength: 10,
      acquirerId: "1996",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/fraud/merchant/v3/termination-inquiry/19962016070500348");
    expect(url.searchParams.get("AcquirerId")).toBe("1996");
    expect(url.searchParams.get("PageOffset")).toBe("0");
    expect(url.searchParams.get("PageLength")).toBe("10");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Errors: { Error: [] } }, 429, { "Retry-After": "0" })
        : json({ RetroResponse: { BusinessName: "THE BAIT SHOP" } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getRetroList({ body: { RetroRequest: { AcquirerId: "1996" } } });
    expect(result).toEqual({ RetroResponse: { BusinessName: "THE BAIT SHOP" } });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: { Error: [] } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRetroList({ body: {} }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Errors: { Error: [] } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: { Error: [] } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getContactDetails({ body: {} })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRetroList({ body: {} })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRetroList({ body: {} }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/fraud/merchant/v3/retro/retro-list")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /fraud/merchant/v3/add-merchant",
      "POST /fraud/merchant/v3/common/contact-details",
      "POST /fraud/merchant/v3/retro/retro-inquiry-details",
      "POST /fraud/merchant/v3/retro/retro-list",
      "POST /fraud/merchant/v3/termination-inquiry",
      "GET /fraud/merchant/v3/termination-inquiry/{IRN}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_retro_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ RetroResponse: { City: "CHICAGO" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_retro_list");
    if (!tool) {
      throw new Error("get_retro_list tool missing");
    }
    const result = await tool.handler({ body: { RetroRequest: { AcquirerId: "1996" } } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"RetroResponse\":{\"City\":\"CHICAGO\"}}");
  });

  test("create_termination_inquiry validates pagination input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("create_termination_inquiry", {
      pageOffset: -1,
      pageLength: 10,
      body: {},
    });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("create_termination_inquiry", {
      pageOffset: 0,
      pageLength: 10,
      body: { TerminationInquiryRequest: { AcquirerId: "1996" } },
    });
    expect(valid.isError).toBeUndefined();
  });

  test("get_termination_inquiry handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Errors: { Error: [] } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_termination_inquiry", { irn: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_termination_inquiry", {
      irn: "19962016070500348",
      pageOffset: 0,
      pageLength: 10,
      acquirerId: "1996",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
