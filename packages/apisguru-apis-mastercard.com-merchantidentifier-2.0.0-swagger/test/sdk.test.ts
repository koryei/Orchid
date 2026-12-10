import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MerchantIds,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, readErrorResponse } from "../src/mcp";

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
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SAMPLE: MerchantIds = {
  message: "1 merchants found.",
  returnedMerchants: [
    {
      address: {
        line1: "UNIT 2 248 WELSHPOOL RD",
        city: "WELSHPOOL",
        postalCode: "6106",
        countrySubdivision: { code: "WA" },
        country: { name: "AUSTRALIA", code: "AUS" },
      },
      phoneNumber: "893582575",
      merchantCategory: "5533 - AUTOMOTIVE PARTS ACCESSORIES STORES",
      merchantDbaName: "DOLIUM PTY LTD",
      descriptorText: "DOLIUMPTYLTDWELSHPOOLWA",
      comment: "100",
      locationId: 288560095,
      matchConfidenceScore: 100,
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /merchant-ids"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("GetMerchantIdentifiers");
  });
});

describe("OrchidClient", () => {
  test("getMerchantIdentifiers decodes the response and hits /merchant-ids", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.getMerchantIdentifiers();
    expect(result).toEqual(SAMPLE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/merchant-id/v2/merchant-ids");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards merchant_id and type as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch });
    await client.getMerchantIdentifiers({
      merchantId: "DOLIUMPTYLTDWELSHPOOLWA",
      type: "FuzzyMatch",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/merchant-id/v2/merchant-ids");
    expect(url.searchParams.get("merchant_id")).toBe("DOLIUMPTYLTDWELSHPOOLWA");
    expect(url.searchParams.get("type")).toBe("FuzzyMatch");
  });

  test("respects a custom base URL and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "0 merchants found." }));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/api/",
      headers: { "X-Client": "orchid" },
    });
    await client.getMerchantIdentifiers({ type: "ExactMatch" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/merchant-ids");
    expect(url.searchParams.get("type")).toBe("ExactMatch");
    expect(calls[0]?.headers.get("X-Client")).toBe("orchid");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMerchantIdentifiers()).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const errorBody = {
      errors: [{ reasonCode: "SERVICE_UNAVAILABLE", description: "down", recoverable: true }],
    };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMerchantIdentifiers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(readErrorResponse(error.body)?.errors?.[0]?.reasonCode).toBe("SERVICE_UNAVAILABLE");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errors: [{ description: "Invalid merchant_id" }] }, 400)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMerchantIdentifiers()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMerchantIdentifiers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMerchantIdentifiers({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/merchant-ids")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(client.getMerchantIdentifiers()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /merchant-ids"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ type: "Nope" }).success).toBe(false);
    }
  });

  test("get_merchant_identifiers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_merchant_identifiers");
    if (!tool) {
      throw new Error("get_merchant_identifiers tool missing");
    }
    const result = await tool.handler({ merchant_id: "DOLIUMPTYLTDWELSHPOOLWA", type: "FuzzyMatch" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("merchant_id")).toBe("DOLIUMPTYLTDWELSHPOOLWA");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ description: "bad" }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_merchant_identifiers", { type: "Unknown" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_merchant_identifiers", {
      merchant_id: "DOLIUMPTYLTDWELSHPOOLWA",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
