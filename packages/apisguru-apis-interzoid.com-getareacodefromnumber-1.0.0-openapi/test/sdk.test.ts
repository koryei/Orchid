import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AreaCodeClient,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const sampleAreaCode = {
  AreaCode: "925",
  PrimaryCity: "Walnut Creek",
  Locale: "California",
  Code: "CA",
  Abbreviation: "PST",
  Credits: "1234",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /getareacodefromnumber",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getareacodefromnumber");
  });
});

describe("AreaCodeClient", () => {
  test("getAreaCodeFromNumber sends license and number as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAreaCode));
    const client = new AreaCodeClient({ fetch, license: "lic-123" });
    const info = await client.getAreaCodeFromNumber({ number: "9256859794" });
    expect(info.AreaCode).toBe("925");
    expect(info.PrimaryCity).toBe("Walnut Creek");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getareacodefromnumber");
    expect(url.searchParams.get("license")).toBe("lic-123");
    expect(url.searchParams.get("number")).toBe("9256859794");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("per-call license overrides the client license and numbers are trimmed", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAreaCode));
    const client = createClient({ fetch, license: "client-lic" });
    await client.getAreaCodeFromNumber({ number: " (925) 685-9794 ", license: "call-lic" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("license")).toBe("call-lic");
    expect(url.searchParams.get("number")).toBe("(925) 685-9794");
  });

  test("rejects a missing license and malformed telephone numbers", async () => {
    const client = new AreaCodeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getAreaCodeFromNumber({ number: "9256859794" })).rejects.toThrow(
      "Missing Interzoid license API key"
    );
    await expect(
      client.getAreaCodeFromNumber({ number: "abc", license: "lic" })
    ).rejects.toThrow("Invalid telephone number");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleAreaCode)
    );
    const client = new AreaCodeClient({ fetch, license: "lic", baseDelayMs: 1, maxRetries: 2 });
    const info = await client.getAreaCodeFromNumber({ number: "9256859794" });
    expect(info.Code).toBe("CA");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for 403 after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid key" }, 403));
    const client = new AreaCodeClient({ fetch, license: "lic", maxRetries: 3 });
    const error = await client.getAreaCodeFromNumber({ number: "9256859794" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ message: "invalid key" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AreaCodeClient({ fetch, license: "lic", maxRetries: 0 });
    await expect(client.getAreaCodeFromNumber({ number: "9256859794" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const headerClient = new AreaCodeClient({
      fetch: mockFetch(() => json(sampleAreaCode)).fetch,
      license: "lic",
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(headerClient.getAreaCodeFromNumber({ number: "9256859794" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new AreaCodeClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const normalized = new AreaCodeClient({ baseUrl: "https://example.test/api/" });
    expect(normalized.buildUrl("/getareacodefromnumber", { number: "1", empty: "" }).toString()).toBe(
      "https://example.test/api/getareacodefromnumber?number=1"
    );
  });

  test("aborts when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AreaCodeClient({ fetch: fetchImpl, license: "lic", maxRetries: 0 });
    await expect(
      client.getAreaCodeFromNumber({ number: "9256859794" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ number: "9256859794" }).success).toBe(true);
    }
  });

  test("get_area_code_from_number handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAreaCode));
    const tools = createMcpTools(new AreaCodeClient({ fetch, license: "lic" }));
    const tool = tools.find((entry) => entry.name === "get_area_code_from_number");
    if (!tool) {
      throw new Error("get_area_code_from_number tool missing");
    }
    const result = await tool.handler({ number: "9256859794" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").AreaCode).toBe("925");
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 403));
    const server = createMcpServer(new AreaCodeClient({ fetch, license: "lic", maxRetries: 0 }));
    const invalid = await server.callTool("get_area_code_from_number", { number: "not a number" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_area_code_from_number", { number: "9256859794" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new AreaCodeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-interzoid.com-getareacodefromnumber-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
