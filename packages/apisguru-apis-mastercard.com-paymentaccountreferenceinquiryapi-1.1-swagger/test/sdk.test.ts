import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GetPaymentAccountReferenceRequest,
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

const PAR_PATH = "/par/paymentaccountreference/1/0/getPaymentAccountReference";

const validRequest: GetPaymentAccountReferenceRequest = {
  requestId: "123456",
  encryptedPayload: {
    publicKeyFingerprint: "4c4ead5927f0df8117f178eea9308daa58e27c2b",
    encryptedKey: "a207fc78e0dbf4d4daab90aefe7058bb84",
    encryptedData: "4ca442de53910ea8f29602a749a51da6",
    iv: "91f86d9252849db2538f4224c4816433",
    oaepHashingAlgorithm: "SHA256",
  },
};

const validResponse = {
  responseId: "123456",
  encryptedPayload: {
    publicKeyFingerprint: "4c4ead5927f0df8117f178eea9308daa58e27c2b",
    encryptedKey: "a1b2c3d4e5f6112233445566",
    encryptedData: "45454330443232323637393045324336",
    iv: "31323334353637383930313233343536",
    oaepHashingAlgorithm: "SHA512",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`POST ${PAR_PATH}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("posts the encrypted payload to the PAR inquiry endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(validResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.getPaymentAccountReference(validRequest);
    expect(result).toEqual(validResponse);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://sandbox.mastercard.com${PAR_PATH}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.requestId).toBe("123456");
    expect(sent.encryptedPayload.encryptedKey).toBe(validRequest.encryptedPayload.encryptedKey);
  });

  test("omits optional payload fields when they are not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(validResponse));
    const client = createClient({ fetch });
    await client.getPaymentAccountReference({
      requestId: "req-1",
      encryptedPayload: {
        publicKeyFingerprint: "abcd",
        encryptedKey: "aabb",
        encryptedData: "ccdd",
      },
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect("iv" in sent.encryptedPayload).toBe(false);
    expect("oaepHashingAlgorithm" in sent.encryptedPayload).toBe(false);
  });

  test("honours a custom same-origin base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(validResponse));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getPaymentAccountReference(validRequest);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api${PAR_PATH}`);
  });

  test("rejects an invalid iv length before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json(validResponse));
    const client = new OrchidClient({ fetch });
    const invalid: GetPaymentAccountReferenceRequest = {
      requestId: "123456",
      encryptedPayload: { ...validRequest.encryptedPayload, iv: "abcd" },
    };
    await expect(client.getPaymentAccountReference(invalid)).rejects.toThrow(
      "iv must be exactly 32 hex characters"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects a non-hex encrypted data payload", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(validResponse)).fetch });
    const invalid: GetPaymentAccountReferenceRequest = {
      requestId: "123456",
      encryptedPayload: { ...validRequest.encryptedPayload, encryptedData: "zzzz" },
    };
    await expect(client.getPaymentAccountReference(invalid)).rejects.toThrow(
      "encryptedData must be hex-encoded"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(validResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPaymentAccountReference(validRequest)).resolves.toEqual(validResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPaymentAccountReference(validRequest).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPaymentAccountReference(validRequest)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPaymentAccountReference(validRequest)).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.getPaymentAccountReference(validRequest, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(PAR_PATH)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json(validResponse)).fetch,
      headers: { "X-Trace": "abc\r\nInjected: 1" },
      maxRetries: 0,
    });
    const error = await client.getPaymentAccountReference(validRequest).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toContain("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`POST ${PAR_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns the response as text", async () => {
    const { fetch } = mockFetch(() => json(validResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_payment_account_reference");
    if (!tool) {
      throw new Error("get_payment_account_reference tool missing");
    }
    const result = await tool.handler(validRequest);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(validResponse);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_payment_account_reference", { requestId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_payment_account_reference", validRequest);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
