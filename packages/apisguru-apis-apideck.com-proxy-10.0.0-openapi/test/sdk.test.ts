import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  validateDownstreamUrl,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const DOWNSTREAM = "https://api.close.com/api/v1/lead";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation on /proxy", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /proxy",
      "GET /proxy",
      "OPTIONS /proxy",
      "PATCH /proxy",
      "POST /proxy",
      "PUT /proxy",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "deleteProxy",
      "getProxy",
      "optionsProxy",
      "patchProxy",
      "postProxy",
      "putProxy",
    ]);
  });
});

describe("OrchidClient", () => {
  test("getProxy forwards headers and returns the parsed envelope", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ok: true }, 200, { "x-apideck-request-id": "req-1" })
    );
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
      serviceId: "close",
    });
    const result = await client.getProxy({ downstreamUrl: DOWNSTREAM });
    expect(result.status).toBe(200);
    expect(result.requestId).toBe("req-1");
    expect(result.data).toEqual({ ok: true });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(new URL(call.url).origin).toBe("https://unify.apideck.com");
    expect(new URL(call.url).pathname).toBe("/proxy");
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer key-123");
    expect(call.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(call.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(call.headers.get("x-apideck-service-id")).toBe("close");
    expect(call.headers.get("x-apideck-downstream-url")).toBe(DOWNSTREAM);
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.body).toBeNull();
  });

  test("postProxy serializes the body and sets the downstream method", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "lead-1" }, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.postProxy({
      downstreamUrl: DOWNSTREAM,
      downstreamMethod: "POST",
      downstreamAuthorization: "Bearer down-token",
      body: { name: "Bluth Company" },
    });
    expect(result.status).toBe(201);
    expect(result.data).toEqual({ id: "lead-1" });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("x-apideck-downstream-method")).toBe("POST");
    expect(call.headers.get("x-apideck-downstream-authorization")).toBe("Bearer down-token");
    expect(call.body).toBe(JSON.stringify({ name: "Bluth Company" }));
  });

  test("delete, options, patch and put all hit /proxy with the right verb", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch });
    await client.deleteProxy({ downstreamUrl: DOWNSTREAM });
    await client.optionsProxy({ downstreamUrl: DOWNSTREAM });
    await client.patchProxy({ downstreamUrl: DOWNSTREAM, body: { description: "Best. Show. Ever." } });
    await client.putProxy({ downstreamUrl: DOWNSTREAM, body: "raw-string" });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "OPTIONS", "PATCH", "PUT"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/proxy",
      "/proxy",
      "/proxy",
      "/proxy",
    ]);
    expect(calls[2]?.body).toBe(JSON.stringify({ description: "Best. Show. Ever." }));
    expect(calls[3]?.body).toBe("raw-string");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProxy({ downstreamUrl: DOWNSTREAM })).resolves.toMatchObject({
      data: { data: [] },
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProxy({ downstreamUrl: DOWNSTREAM }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and keeps the error envelope", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status_code: 401, type_name: "UnauthorizedError" }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.deleteProxy({ downstreamUrl: DOWNSTREAM }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ status_code: 401, type_name: "UnauthorizedError" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF header injection, bad downstream URLs and bodies on bodyless verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getProxy({ downstreamUrl: DOWNSTREAM, headers: { "x-test": "a\r\nb" } })
    ).rejects.toThrow("CRLF");
    await expect(client.getProxy({ downstreamUrl: "ftp://example.test/x" })).rejects.toThrow(
      "Unsupported downstream protocol"
    );
    await expect(client.getProxy({ downstreamUrl: "not-a-url" })).rejects.toThrow(
      "Invalid downstream URL"
    );
    await expect(
      client.getProxy({ downstreamUrl: DOWNSTREAM, body: "nope" } as unknown as {
        downstreamUrl: string;
      })
    ).rejects.toThrow("Request body is not supported for GET /proxy");
    expect(calls).toHaveLength(0);
  });

  test("validateDownstreamUrl accepts http(s) and rejects embedded credentials", () => {
    expect(validateDownstreamUrl(DOWNSTREAM)).toBe(DOWNSTREAM);
    expect(validateDownstreamUrl("http://localhost:8080/x")).toBe("http://localhost:8080/x");
    expect(() => validateDownstreamUrl("https://user:pass@example.test")).toThrow(
      "must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl()).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "deleteProxy",
      "getProxy",
      "optionsProxy",
      "patchProxy",
      "postProxy",
      "putProxy",
    ]);
  });

  test("get_proxy handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { id: "lead" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_proxy");
    if (!tool) throw new Error("get_proxy tool missing");
    const result = await tool.handler({ downstreamUrl: DOWNSTREAM });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      requestId: null,
      data: { data: { id: "lead" } },
    });
  });

  test("post_proxy handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ created: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("post_proxy", {
      downstreamUrl: DOWNSTREAM,
      body: { name: "Gob" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Gob" }));

    const invalid = await server.callTool("post_proxy", { downstreamUrl: "nope" });
    expect(invalid.isError).toBe(true);
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("put_proxy", { downstreamUrl: DOWNSTREAM });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe("apisguru-apis-apideck.com-proxy-10.0.0-openapi");
    expect(server.version).toBe("10.0.0");
  });
});
