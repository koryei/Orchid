import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(53);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    const unique = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(unique.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS[0]?.path).toBe("/#X-Amz-Target=AWSWAF_20190729.AssociateWebACL");
    expect(SDK_ENDPOINTS.at(-1)?.operationId).toBe("UpdateWebACL");
  });
});

describe("OrchidClient", () => {
  test("listWebACLs posts the X-Amz-Target header and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ WebACLs: [{ Name: "acl", Id: "abc" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listWebACLs({ Scope: "REGIONAL" });
    expect(result).toEqual({ WebACLs: [{ Name: "acl", Id: "abc" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://wafv2.us-east-1.amazonaws.com/#X-Amz-Target=AWSWAF_20190729.ListWebACLs"
    );
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSWAF_20190729.ListWebACLs");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Scope: "REGIONAL" });
  });

  test("region option and static headers are applied to every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, region: "eu-west-1", headers: { Authorization: "AWS4-HMAC" } });
    await client.getIPSet({ Name: "set", Scope: "REGIONAL", Id: "id-1" });
    expect(new URL(calls[0]?.url ?? "").host).toBe("wafv2.eu-west-1.amazonaws.com");
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Name: "set", Scope: "REGIONAL", Id: "id-1" });
    expect(client.withRegion("ap-south-1").baseUrl).toBe("https://wafv2.ap-south-1.amazonaws.com");
  });

  test("call dispatches by operationId and rejects unknown operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ Capacity: 12 }));
    const client = new OrchidClient({ fetch });
    await expect(client.call("CheckCapacity", { Scope: "REGIONAL", Rules: [] })).resolves.toEqual({
      Capacity: 12,
    });
    expect(calls).toHaveLength(1);
    await expect(client.call("NotAnOperation")).rejects.toThrow("Unknown operationId");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ NextMarker: "m" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWebACLs({ Scope: "REGIONAL" })).resolves.toEqual({ NextMarker: "m" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWebACL({ Name: "acl", Scope: "REGIONAL", Id: "id" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 480));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createWebACL({ Name: "acl" })).rejects.toThrow("HTTP 480");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listIPSets({ Scope: "REGIONAL" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRuleGroups({ Scope: "REGIONAL" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsafe paths and non-HTTP base URLs", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/#X-Amz-Target=AWSWAF_20190729.ListWebACLs")).toThrow("Unsupported protocol");
    const ssrf = new OrchidClient({ baseUrl: "https://wafv2.us-east-1.amazonaws.com" });
    expect(() => ssrf.buildUrl("//evil.test/path")).toThrow("Unsafe request path");
    expect(() => ssrf.buildUrl("https://evil.test/path")).toThrow("Unsafe request path");
    expect(() => ssrf.buildUrl("/../admin")).toThrow("Unsafe request path");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(client.listWebACLs({ Scope: "REGIONAL" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ payload: { Scope: "REGIONAL" } }).success).toBe(true);
    }
  });

  test("list_web_acls handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ WebACLs: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_web_acls");
    if (!tool) {
      throw new Error("list_web_acls tool missing");
    }
    const result = await tool.handler({ payload: { Scope: "REGIONAL" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"WebACLs\":[]}");
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 480));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_web_acl", { payload: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_web_acl", { payload: { Name: "acl" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-wafv2-2019-07-29-openapi");
  });
});
