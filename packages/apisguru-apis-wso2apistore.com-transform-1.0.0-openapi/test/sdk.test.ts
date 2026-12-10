import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function xml(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml", ...headers } });
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /jsontoxml", "POST /xmltojson"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("every manifest entry maps to a callable client method", () => {
    const client = new OrchidClient();
    const methods = new Set(["POST /jsontoxml", "POST /xmltojson"]);
    expect(typeof client.jsonToXml).toBe("function");
    expect(typeof client.xmlToJson).toBe("function");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(methods.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("jsonToXml posts the JSON payload and returns the XML body", async () => {
    const { fetch, calls } = mockFetch(() => xml("<foo>bar</foo>"));
    const client = new OrchidClient({ fetch });
    const result = await client.jsonToXml('{"foo":"bar"}');
    expect(result).toBe("<foo>bar</foo>");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://gateway.wso2apistore.com/transform/1.0.0/jsontoxml");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"foo":"bar"}');
  });

  test("xmlToJson posts the XML payload with text/xml content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ foo: "bar" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.xmlToJson("<foo>bar</foo>");
    expect(JSON.parse(result)).toEqual({ foo: "bar" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/xmltojson");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/xml");
    expect(calls[0]?.body).toBe("<foo>bar</foo>");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? xml("slow down", 429, { "Retry-After": "0" }) : xml("<ok/>")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.jsonToXml('{"a":1}')).resolves.toBe("<ok/>");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.xmlToJson("<a/>").catch((err: unknown) => err);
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
    await expect(client.jsonToXml("{}")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.jsonToXml("{}", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/jsontoxml")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(() => client.buildUrl("//evil.test/jsontoxml")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => xml("<ok/>"));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.jsonToXml("{}")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /jsontoxml", "POST /xmltojson"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ payload: "" }).success).toBe(false);
    }
  });

  test("json_to_xml handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => xml("<foo>bar</foo>"));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "json_to_xml");
    if (!tool) {
      throw new Error("json_to_xml tool missing");
    }
    const result = await tool.handler({ payload: '{"foo":"bar"}' });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("<foo>bar</foo>");
  });

  test("xml_to_json reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad payload" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("xml_to_json", { payload: 12 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("xml_to_json", { payload: "<a/>" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => xml("<ok/>")).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
