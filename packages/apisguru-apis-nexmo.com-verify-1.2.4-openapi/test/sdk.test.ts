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

const creds = { api_key: "abcd1234", api_secret: "secret" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /{format}",
      "POST /check/{format}",
      "POST /control/{format}",
      "POST /network-unblock",
      "POST /psd2/{format}",
      "GET /search/{format}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("verifyRequest posts a form body to /json", async () => {
    const { fetch, calls } = mockFetch(() => json({ request_id: "abc", status: "0" }));
    const client = new OrchidClient({ fetch });
    const res = await client.verifyRequest("json", {
      ...creds,
      number: "447700900000",
      brand: "Acme Inc",
    });
    expect(res.request_id).toBe("abc");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.nexmo.com/verify/json");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("number")).toBe("447700900000");
    expect(body.get("brand")).toBe("Acme Inc");
    expect(body.get("api_key")).toBe("abcd1234");
  });

  test("verifyCheck targets /check/xml and sends the code", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "0", request_id: "abc" }));
    const client = createClient({ fetch });
    await client.verifyCheck("xml", { ...creds, request_id: "abc", code: "1234" });
    expect(calls[0]?.url).toBe("https://api.nexmo.com/verify/check/xml");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("code")).toBe("1234");
  });

  test("verifyControl sends the control command", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "0", command: "cancel" }));
    const client = new OrchidClient({ fetch });
    const res = await client.verifyControl("json", { ...creds, request_id: "abc", cmd: "cancel" });
    expect(res.command).toBe("cancel");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("cmd")).toBe("cancel");
  });

  test("verifySearch issues a GET with query params including repeated request_ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ request_id: "abc", status: "SUCCESS" }));
    const client = new OrchidClient({ fetch });
    await client.verifySearch("json", {
      ...creds,
      request_id: "abc",
      request_ids: ["abc", "def"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/verify/search/json");
    expect(url.searchParams.get("request_id")).toBe("abc");
    expect(url.searchParams.getAll("request_ids")).toEqual(["abc", "def"]);
    expect(calls[0]?.body).toBeNull();
  });

  test("verifyRequestWithPSD2 posts to /psd2/json", async () => {
    const { fetch, calls } = mockFetch(() => json({ request_id: "abc", status: "0" }));
    const client = new OrchidClient({ fetch });
    await client.verifyRequestWithPSD2("json", {
      ...creds,
      number: "447700900000",
      payee: "Acme Inc",
      amount: 48,
    });
    expect(calls[0]?.url).toBe("https://api.nexmo.com/verify/psd2/json");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("amount")).toBe("48");
    expect(body.get("payee")).toBe("Acme Inc");
  });

  test("networkUnblock sends a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ network: "23410", unblocked_until: "2024-04-22T08:34:58Z" }, 202));
    const client = new OrchidClient({ fetch });
    const res = await client.networkUnblock({ network: "23410", unblock_duration: 3600 });
    expect(res.unblocked_until).toBe("2024-04-22T08:34:58Z");
    expect(calls[0]?.url).toBe("https://api.nexmo.com/verify/network-unblock");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ network: "23410", unblock_duration: 3600 });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "Rate Limit Hit" }, 429, { "Retry-After": "0" }) : json({ status: "0" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.verifyRequest("json", { ...creds, number: "447700900000", brand: "Acme" })
    ).resolves.toEqual({ status: "0" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.verifyCheck("json", { ...creds, request_id: "abc", code: "1234" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "4", error_text: "Bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.verifyRequest("json", { ...creds, number: "447700900000", brand: "Acme" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.verifyControl("json", { ...creds, request_id: "abc", cmd: "cancel" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("returns raw XML text for xml responses", async () => {
    const { fetch } = mockFetch(
      () => new Response("<verify_response><status>0</status></verify_response>", {
        status: 200,
        headers: { "Content-Type": "text/xml" },
      })
    );
    const client = new OrchidClient({ fetch });
    const res = await client.verifyRequest("xml", { ...creds, number: "447700900000", brand: "Acme" });
    expect(typeof res).toBe("string");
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
      client.verifyRequest("json", { ...creds, number: "447700900000", brand: "Acme" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/json")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(
      injected.verifyRequest("json", { ...creds, number: "447700900000", brand: "Acme" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /{format}",
      "POST /check/{format}",
      "POST /control/{format}",
      "GET /search/{format}",
      "POST /psd2/{format}",
      "POST /network-unblock",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("verify_request handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ request_id: "abc", status: "0" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "verify_request");
    if (!tool) {
      throw new Error("verify_request tool missing");
    }
    const result = await tool.handler({ ...creds, number: "447700900000", brand: "Acme" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"request_id":"abc","status":"0"}');
    expect(calls).toHaveLength(1);
  });

  test("verify_search handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "4" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("verify_search", { ...creds });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("verify_search", { ...creds, request_id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_unblock handler forwards the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ network: "23410" }, 202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_unblock", { network: "23410" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ network: "23410" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
