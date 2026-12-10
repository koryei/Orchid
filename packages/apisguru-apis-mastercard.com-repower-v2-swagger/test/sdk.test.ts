import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RepowerRequestBody,
  type RepowerReversalRequestBody,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const transferRequest: RepowerRequestBody = {
  RepowerRequest: {
    ICA: "009674",
    ProcessorId: "9000000442",
    RoutingAndTransitNumber: "990442082",
    MerchantType: "6532",
    Channel: "P",
    LocalTime: "133414",
    LocalDate: "0822",
    TransactionReference: "1113-repower-0001",
    CardNumber: "5184680430000006",
    TransactionAmount: { Value: "1314", Currency: "840" },
    CardAcceptor: {
      Name: "THE BEST BANK",
      City: "ANYTOWN",
      State: "MO",
      Country: "USA",
      PostalCode: "63101-1234",
    },
  },
};

const reversalRequest: RepowerReversalRequestBody = {
  RepowerReversalRequest: {
    ICA: "009674",
    TransactionReference: "1113-repower-0001",
    ReversalReason: "Invalid amount loaded",
  },
};

const transferResponse = {
  Repower: {
    RequestId: "1725992",
    TransactionReference: "1113-repower-0001",
    TransactionHistory: {
      Transaction: [
        {
          Type: "REPOWERPAYMENT",
          SystemTraceAuditNumber: "105294",
          Response: { Code: "00", Description: "Approved or completed successfully" },
        },
      ],
    },
    AccountBalance: { Value: "30000", Currency: "840" },
  },
};

const reversalResponse = {
  RepowerReversal: {
    RequestId: "1427988",
    OriginalRequestId: "1427986",
    TransactionReference: "4566941824121178890",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /repower/v2/repower",
      "POST /repower/v2/repowerreversal",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["repowerPost2", "repowerReversalPost2"]);
  });
});

describe("OrchidClient", () => {
  test("repower posts to the rePower endpoint and decodes the response envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(transferResponse));
    const client = new OrchidClient({ fetch, contentType: "application/json" });
    const result = await client.repower(transferRequest);
    expect(result.Repower.RequestId).toBe("1725992");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/repower/v2/repower");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(transferRequest);
  });

  test("repower serialises an XML body by default", async () => {
    const { fetch, calls } = mockFetch(() => json(transferResponse));
    const client = createClient({ fetch });
    await client.repower(transferRequest);
    const body = calls[0]?.body ?? "";
    expect(body.startsWith("<RepowerRequest>")).toBe(true);
    expect(body).toContain("<ICA>009674</ICA>");
    expect(body).toContain("<CardNumber>5184680430000006</CardNumber>");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/xml");
  });

  test("repowerReversal posts the reversal envelope and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(reversalResponse));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://sandbox.example.test/",
      contentType: "application/json",
      headers: { "X-Client": "orchid" },
    });
    const result = await client.repowerReversal(reversalRequest);
    expect(result.RepowerReversal.OriginalRequestId).toBe("1427986");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sandbox.example.test");
    expect(url.pathname).toBe("/repower/v2/repowerreversal");
    expect(calls[0]?.headers.get("X-Client")).toBe("orchid");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(transferResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.repower(transferRequest)).resolves.toEqual(transferResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.repower(transferRequest).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.repowerReversal(reversalRequest)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.repower(transferRequest)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.repower(transferRequest, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/repower/v2/repower")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json(transferResponse)).fetch,
      headers: { "X-Test": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(injected.repower(transferRequest)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /repower/v2/repower", "POST /repower/v2/repowerreversal"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("repower_transfer handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(transferResponse));
    const tools = createMcpTools(new OrchidClient({ fetch, contentType: "application/json" }));
    const tool = tools.find((entry) => entry.name === "repower_transfer");
    if (!tool) {
      throw new Error("repower_transfer tool missing");
    }
    const invalid = await tool.handler({ request: { RepowerRequest: { ICA: "009674" } } });
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ request: transferRequest });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(transferResponse);
    expect(calls).toHaveLength(1);
  });

  test("repower_reversal handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, contentType: "application/json" }));
    const failure = await server.callTool("repower_reversal", { request: reversalRequest });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-mastercard.com-repower-v2-swagger");
  });
});
