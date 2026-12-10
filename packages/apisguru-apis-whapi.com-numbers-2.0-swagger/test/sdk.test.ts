import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NumbersClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const baseParams = {
  apiKey: "l7xx999dd7276c4e4ff7b6aa810cb106xxxx",
  apiSecret: "04d2db4f6baa456489774afc121exxxx",
  gameCode: "POKER",
  highest: 6,
  lowest: 1,
  count: 2,
  unique: false,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/generate/integers");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getRandomNumbers");
  });

  test("fillPath substitutes placeholders keeping slash separators", () => {
    expect(fillPath("/generate/{kind}", { kind: "integers" })).toBe("/generate/integers");
    expect(fillPath("/generate/integers")).toBe("/generate/integers");
    expect(() => fillPath("/generate/{kind}", {})).toThrow("Missing path parameter: kind");
  });
});

describe("NumbersClient", () => {
  test("getRandomNumbers sends header credentials and query parameters", async () => {
    const payload = { sessionId: "10.1.29.232/6859", randomNumbers: [3, 5] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NumbersClient({ fetch });
    await expect(
      client.getRandomNumbers({ ...baseParams, apiTicket: "TGT-619-ticket" })
    ).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://sandbox.whapi.com");
    expect(url.pathname).toBe("/v2/numbers/generate/integers");
    expect(url.searchParams.get("gameCode")).toBe("POKER");
    expect(url.searchParams.get("highest")).toBe("6");
    expect(url.searchParams.get("lowest")).toBe("1");
    expect(url.searchParams.get("count")).toBe("2");
    expect(url.searchParams.get("unique")).toBe("false");
    expect(call?.headers.get("apiKey")).toBe(baseParams.apiKey);
    expect(call?.headers.get("apiSecret")).toBe(baseParams.apiSecret);
    expect(call?.headers.get("apiTicket")).toBe("TGT-619-ticket");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("omits the apiTicket header when no ticket is supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ randomNumbers: [1] }));
    await createClient({ fetch }).getRandomNumbers(baseParams);
    expect(calls[0]?.headers.has("apiTicket")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ errors: [{ code: "10070" }] }, 429, { "Retry-After": "0" })
        : json({ randomNumbers: [4] })
    );
    const client = new NumbersClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRandomNumbers(baseParams)).resolves.toEqual({ randomNumbers: [4] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for the documented 400 error envelope", async () => {
    const errorBody = {
      errors: [
        {
          code: "20201",
          message: "Lowest parameter greater than or equal to highest parameter",
          field: "lowest",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(errorBody, 400));
    const client = new NumbersClient({ fetch, maxRetries: 3 });
    const error = await client.getRandomNumbers(baseParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 responses and gives up with ApiError", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [] }, 503));
    const client = new NumbersClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getRandomNumbers(baseParams)).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NumbersClient({ fetch, maxRetries: 0 });
    await expect(client.getRandomNumbers(baseParams)).rejects.toThrow("Malformed JSON response");
    expect(() =>
      new NumbersClient({ baseUrl: "ftp://example.test" }).buildUrl("/generate/integers")
    ).toThrow("Unsupported protocol");
    const url = new NumbersClient().buildUrl("//evil.test/generate", { count: 1 });
    expect(url.origin).toBe("https://sandbox.whapi.com");
    expect(url.pathname).toBe("/v2/numbers//evil.test/generate");
    expect(url.searchParams.get("count")).toBe("1");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NumbersClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getRandomNumbers({ ...baseParams, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new NumbersClient({ fetch, maxRetries: 0 });
    await expect(client.getRandomNumbers({ ...baseParams, apiKey: "a\r\nb" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/generate/integers");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ ...baseParams, unexpected_field: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...baseParams, count: 0 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...baseParams, gameCode: "bad code!" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(baseParams).success).toBe(true);
  });

  test("get_random_numbers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessionId: "s-1", randomNumbers: [2, 2] }));
    const tools = createMcpTools(new NumbersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_random_numbers");
    if (!tool) {
      throw new Error("get_random_numbers tool missing");
    }
    const result = await tool.handler(baseParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"sessionId":"s-1","randomNumbers":[2,2]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/numbers/generate/integers");
    expect(url.searchParams.get("count")).toBe("2");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "10070" }] }, 400));
    const server = createMcpServer(new NumbersClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_random_numbers", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_random_numbers", baseParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error and the default server mirrors the catalogue", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(MCP_SERVER.listTools()).toHaveLength(1);
    expect(MCP_SERVER.name).toBe("apisguru-apis-whapi.com-numbers-2.0-swagger");
    expect(MCP_SERVER.version).toBe("2.0.0");
  });
});
