import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckinLinksResponse,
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
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

const sampleResponse: CheckinLinksResponse = {
  data: [
    {
      channel: "All",
      href: "https://www.britishairways.com/travel/managebooking/public/en_ch?&bookingRef={PNR}&lastname={LAST}",
      id: "BAEN-GBAll",
      parameters: {
        LAST: { description: "Passenger Last Name", type: "string" },
        PNR: { description: "Record Locator", format: "([a-zA-Z]|[0-9]){6}", type: "string" },
      },
      type: "checkin-link",
    },
  ],
  meta: { count: 1, links: { self: "https://test.api.amadeus.com/v2/reference-data/urls/checkin-links?airlineCode=BA" } },
  warnings: [
    {
      code: 10151,
      detail: "Language not available for this airline, default language applied",
      source: { parameter: "language" },
      status: 200,
      title: "DEFAULT LANGUAGE USED",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /reference-data/urls/checkin-links",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCheckinURLs hits the endpoint and forwards airlineCode and language", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getCheckinURLs({ airlineCode: "BA", language: "en-GB" });
    expect(result).toEqual(sampleResponse);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v2/reference-data/urls/checkin-links");
    expect(url.searchParams.get("airlineCode")).toBe("BA");
    expect(url.searchParams.get("language")).toBe("en-GB");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getCheckinURLs omits language when not supplied and honours custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getCheckinURLs({ airlineCode: "1X" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/reference-data/urls/checkin-links");
    expect(url.searchParams.get("airlineCode")).toBe("1X");
    expect(url.searchParams.has("language")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("rejects airline codes and languages that violate the OpenAPI patterns", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new OrchidClient({ fetch });
    await expect(client.getCheckinURLs({ airlineCode: "british" })).rejects.toThrow("Invalid airlineCode");
    await expect(client.getCheckinURLs({ airlineCode: "BA", language: "english" })).rejects.toThrow(
      "Invalid language"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: 429 }] }, 429, { "Retry-After": "0" }) : json(sampleResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCheckinURLs({ airlineCode: "BA" })).resolves.toEqual(sampleResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 141, status: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCheckinURLs({ airlineCode: "AF" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: 141, status: 503 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 477, status: 400 }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCheckinURLs({ airlineCode: "BA" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCheckinURLs({ airlineCode: "BA" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCheckinURLs({ airlineCode: "BA" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reference-data/urls/checkin-links")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(sampleResponse));
    const hostile = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(hostile.getCheckinURLs({ airlineCode: "BA" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /reference-data/urls/checkin-links"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ airlineCode: "lower" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ airlineCode: "BA", language: "en-GB" }).success).toBe(true);
    }
  });

  test("get_checkin_urls handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_checkin_urls");
    if (!tool) {
      throw new Error("get_checkin_urls tool missing");
    }
    const result = await tool.handler({ airlineCode: "BA", language: "EN" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleResponse);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("language")).toBe("EN");
  });

  test("get_checkin_urls validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 477, status: 400 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_checkin_urls", { airlineCode: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_checkin_urls", { airlineCode: "BA" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(sampleResponse)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-amadeus.com-amadeus-flight-check-in-links-2.1.2-swagger");
  });
});
