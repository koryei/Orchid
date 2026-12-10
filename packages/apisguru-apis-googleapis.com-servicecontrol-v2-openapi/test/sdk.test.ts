import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceControlClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const checkResponse = {
  headers: { "x-goog-request-id": "abc" },
  status: { code: 7, message: "Permission denied" },
};

const reportResponse = {};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v2/services/{serviceName}:check",
      "POST /v2/services/{serviceName}:report",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("servicecontrol.services."))).toBe(
      true
    );
  });
});

describe("ServiceControlClient", () => {
  test("check posts the CheckRequest to /v2/services/{serviceName}:check", async () => {
    const { fetch, calls } = mockFetch(() => json(checkResponse));
    const client = new ServiceControlClient({ fetch });
    const result = await client.check("pubsub.googleapis.com", {
      serviceConfigId: "latest",
      attributes: { api: { operation: "Publish", service: "pubsub.googleapis.com" } },
    });
    expect(result.status?.code).toBe(7);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://servicecontrol.googleapis.com/v2/services/pubsub.googleapis.com:check");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      serviceConfigId: "latest",
      attributes: { api: { operation: "Publish", service: "pubsub.googleapis.com" } },
    });
  });

  test("report posts the ReportRequest to /v2/services/{serviceName}:report", async () => {
    const { fetch, calls } = mockFetch(() => json(reportResponse));
    const client = createClient({ fetch });
    const result = await client.report("pubsub.googleapis.com", {
      operations: [{ api: { operation: "Publish" } }],
      serviceConfigId: "latest",
    });
    expect(result).toEqual({});
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/services/pubsub.googleapis.com:report");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      operations: [{ api: { operation: "Publish" } }],
      serviceConfigId: "latest",
    });
  });

  test("maps Google standard query parameters onto the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceControlClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.check(
      "example.googleapis.com",
      {},
      {
        xgafv: "2",
        alt: "json",
        prettyPrint: true,
        quotaUser: "user-1",
        accessToken: "token-value",
        key: "api-key",
        fields: "headers",
        uploadProtocol: "raw",
        uploadType: "media",
        callback: "cb",
        oauthToken: "oauth-value",
      }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/v2/services/example.googleapis.com:check");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("access_token")).toBe("token-value");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("fields")).toBe("headers");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("oauth_token")).toBe("oauth-value");
  });

  test("omits undefined, null and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceControlClient({ fetch });
    await client.report("example.googleapis.com", {}, { key: undefined, fields: "", quotaUser: "q" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("key")).toBe(false);
    expect(url.searchParams.has("fields")).toBe(false);
    expect(url.searchParams.get("quotaUser")).toBe("q");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new ServiceControlClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.check("../secret", {})).rejects.toThrow("Unsafe path parameter");
    await expect(client.check("a/b", {})).rejects.toThrow("Unsafe path parameter");
    await expect(client.check("a%2Fb", {})).rejects.toThrow("Unsafe path parameter");
    await expect(client.check("", {})).rejects.toThrow("Empty path parameter");
    expect(() => client.buildUrl("/v2/services/{serviceName}:check", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    expect(() => new ServiceControlClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new ServiceControlClient({ baseUrl: "https://example.test/v2" });
    expect(client.buildUrl("/v2/services/x:check").toString()).toBe(
      "https://example.test/v2/v2/services/x:check"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(checkResponse)
    );
    const client = new ServiceControlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.check("svc.googleapis.com", {})).resolves.toEqual(checkResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ServiceControlClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.check("svc.googleapis.com", {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad" }, 400));
    const client = new ServiceControlClient({ fetch, maxRetries: 3 });
    await expect(client.report("svc.googleapis.com", {})).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response and tolerates empty bodies", async () => {
    const bad = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new ServiceControlClient({ fetch: bad.fetch, maxRetries: 0 }).check("svc.googleapis.com", {})
    ).rejects.toThrow("Malformed JSON response");
    const empty = mockFetch(() => new Response("", { status: 200 }));
    await expect(
      new ServiceControlClient({ fetch: empty.fetch }).report("svc.googleapis.com", {})
    ).resolves.toEqual({});
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ServiceControlClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.check("svc.googleapis.com", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ServiceControlClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.check("svc.googleapis.com", {})).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("services_check handler executes the SDK call with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(checkResponse));
    const tools = createMcpTools(new ServiceControlClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "services_check");
    if (!tool) {
      throw new Error("services_check tool missing");
    }
    const result = await tool.handler({
      serviceName: "pubsub.googleapis.com",
      body: { serviceConfigId: "latest" },
      prettyPrint: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(checkResponse));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/services/pubsub.googleapis.com:check");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("services_report handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(reportResponse));
    const server = createMcpServer(new ServiceControlClient({ fetch }));
    const result = await server.callTool("services_report", {
      serviceName: "pubsub.googleapis.com",
      body: { operations: [{ api: { operation: "Publish" } }] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      operations: [{ api: { operation: "Publish" } }],
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthenticated" }, 401));
    const server = createMcpServer(new ServiceControlClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("services_check", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("services_check", { serviceName: "../secret" });
    expect(injected.isError).toBe(true);
    const badType = await server.callTool("services_report", { serviceName: "svc.googleapis.com", prettyPrint: "yes" });
    expect(badType.isError).toBe(true);
    const failure = await server.callTool("services_check", { serviceName: "svc.googleapis.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ServiceControlClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-servicecontrol-v2-openapi");
    expect(server.version).toBe("v2");
    expect(server.tools).toHaveLength(MCP_TOOLS.length);
  });
});
