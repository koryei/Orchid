import { describe, expect, test } from "bun:test";
import {
  AgreementsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LegalAgreement,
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

const privacyAgreement: LegalAgreement = {
  agreementKey: "privacy_agreement",
  title: "Privacy Agreement",
  content: "We respect your privacy.",
  url: "https://www.godaddy.com/agreements/showdoc?pageid=PRIVACY",
};

const tosAgreement: LegalAgreement = {
  agreementKey: "universal_tos",
  title: "Universal Terms of Service",
  content: "These are the terms.",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/agreements",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("get");
  });
});

describe("AgreementsClient", () => {
  test("getAgreements hits /v1/agreements with comma-joined keys and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json([privacyAgreement, tosAgreement]));
    const client = new AgreementsClient({ fetch, apiKey: "secret-token" });
    const result = await client.getAgreements({ keys: ["privacy_agreement", "universal_tos"] });

    expect(result).toHaveLength(2);
    expect(result[0]?.title).toBe("Privacy Agreement");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.ote-godaddy.com");
    expect(url.pathname).toBe("/v1/agreements");
    expect(url.searchParams.get("keys")).toBe("privacy_agreement,universal_tos");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAgreements forwards the market and private label headers", async () => {
    const { fetch, calls } = mockFetch(() => json([privacyAgreement]));
    const client = createClient({ fetch });
    await client.getAgreements({ keys: ["privacy_agreement"], marketId: "en-US", privateLabelId: 42 });

    expect(calls[0]?.headers.get("X-Market-Id")).toBe("en-US");
    expect(calls[0]?.headers.get("X-Private-Label-Id")).toBe("42");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("getAgreements validates its input before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new AgreementsClient({ fetch });

    await expect(client.getAgreements({ keys: [] })).rejects.toThrow("At least one agreement key");
    await expect(client.getAgreements({ keys: ["  "] })).rejects.toThrow(
      "Agreement key must not be empty"
    );
    await expect(client.getAgreements({ keys: ["a"], marketId: "not a market" })).rejects.toThrow(
      "Invalid market id"
    );
    await expect(client.getAgreements({ keys: ["a"], privateLabelId: 1.5 })).rejects.toThrow(
      "privateLabelId must be an integer"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF injection in agreement keys and headers", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new AgreementsClient({ fetch });
    await expect(client.getAgreements({ keys: ["a\r\nX-Injected: 1"] })).rejects.toThrow(
      "Invalid CRLF sequence in agreement key"
    );

    const injected = new AgreementsClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(injected.getAgreements({ keys: ["a"] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new AgreementsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/agreements")).toThrow(
      "Unsupported protocol"
    );
    const client = new AgreementsClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/agreements").toString()).toBe("https://example.test/api/v1/agreements");
    expect(client.buildUrl("/v1/agreements", { keys: "a,b", empty: "" }).toString()).toBe(
      "https://example.test/api/v1/agreements?keys=a%2Cb"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "LIMIT", retryAfterSec: 0 }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new AgreementsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAgreements({ keys: ["a"] })).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "SERVER", message: "down" }, 503));
    const client = new AgreementsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAgreements({ keys: ["a"] }).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "SERVER", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "UNAUTHORIZED" }, 401));
    const client = new AgreementsClient({ fetch, maxRetries: 3 });
    await expect(client.getAgreements({ keys: ["a"] })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and non-array payloads", async () => {
    const broken = new AgreementsClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(broken.getAgreements({ keys: ["a"] })).rejects.toThrow("Malformed JSON response");

    const wrongShape = new AgreementsClient({
      fetch: mockFetch(() => json({ agreementKey: "a" })).fetch,
      maxRetries: 0,
    });
    await expect(wrongShape.getAgreements({ keys: ["a"] })).rejects.toThrow(
      "Expected an array of legal agreements"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AgreementsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAgreements({ keys: ["a"] }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(tool.operationId).toBe("get");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ keys: [] }).success).toBe(false);
    }
  });

  test("get_agreements handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([privacyAgreement]));
    const tools = createMcpTools(new AgreementsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_agreements");
    if (!tool) {
      throw new Error("get_agreements tool missing");
    }
    const result = await tool.handler({ keys: ["privacy_agreement"], marketId: "en-US" });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([privacyAgreement]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("keys")).toBe("privacy_agreement");
    expect(calls[0]?.headers.get("X-Market-Id")).toBe("en-US");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "UNAUTHORIZED" }, 401));
    const server = createMcpServer(new AgreementsClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("get_agreements", { keys: "not-an-array" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("get_agreements", { keys: ["a"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new AgreementsClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-ote-godaddy.com-agreements-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
