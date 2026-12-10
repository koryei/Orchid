import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PackResponse,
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

const packResult: PackResponse = {
  boxes: [{ id: 1, name: "medium box", volumeUsed: 12, items: [{ index: 0, refId: 0 }] }],
  leftovers: [],
  lenBoxes: 1,
  lenItems: 1,
  lenLeftovers: 0,
  packTime: 0.01,
  totalCost: 350,
  version: "0.1.1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["POST /"]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("pack posts JSON to the root path and decodes the solution", async () => {
    const { fetch, calls } = mockFetch(() => json(packResult));
    const client = new OrchidClient({ fetch });
    const result = await client.pack({ itemSets: [{ weight: 1, dimensions: { x: 1, y: 2, z: 3 }, quantity: 2 }] });
    expect(result).toEqual(packResult);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.paccurate.io/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      itemSets: [{ weight: 1, dimensions: { x: 1, y: 2, z: 3 }, quantity: 2 }],
    });
  });

  test("pack injects the client API key without overwriting an explicit one", async () => {
    const { fetch, calls } = mockFetch(() => json(packResult));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.pack({ n: 2 });
    expect(JSON.parse(calls[0]?.body ?? "{}").key).toBe("client-key");
    await client.pack({ n: 2, key: "call-key" });
    expect(JSON.parse(calls[1]?.body ?? "{}").key).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 429, message: "rate limited" }, 429, { "Retry-After": "0" }) : json(packResult)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.pack({ random: true })).resolves.toEqual(packResult);
    expect(calls).toHaveLength(2);
  });

  test("retries 500-class gateway errors and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.pack({ random: true }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 422, message: "invalid input" }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.pack({ usableSpace: 5 })).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("honours a custom base URL path prefix", async () => {
    const { fetch, calls } = mockFetch(() => json(packResult));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.pack({});
    expect(calls[0]?.url).toBe("https://example.test/api/");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.pack({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.pack({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("refuses CRLF header injection before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(packResult));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.pack({})).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ usableSpace: 2 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ itemSets: [{ weight: 1 }] }).success).toBe(true);
    }
  });

  test("pack_items handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(packResult));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pack_items");
    if (!tool) {
      throw new Error("pack_items tool missing");
    }
    const result = await tool.handler({ boxTypeSets: ["usps"], key: "abc" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(packResult);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ boxTypeSets: ["usps"], key: "abc" });
  });

  test("pack_items handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 422, message: "invalid input" }, 422));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("pack_items", { coordOrder: [0, 1] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("pack_items", { random: true });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("422:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(packResult)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
