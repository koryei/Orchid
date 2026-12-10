import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const PARENT = "projects/demo/locations/global";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/{parent}/externalAccountKeys",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("publicca.projects.locations.externalAccountKeys.create");
  });
});

describe("OrchidClient", () => {
  test("createExternalAccountKey posts JSON to the parent path", async () => {
    const payload = { keyId: "kid-1", b64MacKey: "bWFj", name: `${PARENT}/externalAccountKeys/kid-1` };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const created = await client.createExternalAccountKey({ parent: PARENT });
    expect(created).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://publicca.googleapis.com/v1/${PARENT}/externalAccountKeys`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("forwards the request body and common query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyId: "kid-2" }));
    const client = createClient({ fetch });
    await client.createExternalAccountKey({
      parent: `/${PARENT}/`,
      body: { name: `${PARENT}/externalAccountKeys/kid-2` },
      key: "api-key",
      alt: "json",
      prettyPrint: true,
      quotaUser: "tester",
      xgafv: "2",
      uploadType: "media",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${PARENT}/externalAccountKeys`);
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: `${PARENT}/externalAccountKeys/kid-2`,
    });
  });

  test("omits empty and undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.createExternalAccountKey({ parent: PARENT, key: "", callback: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyId: "kid-3" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.createExternalAccountKey({ parent: PARENT });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/v1/${PARENT}/externalAccountKeys`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ keyId: "kid-4" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).resolves.toEqual({ keyId: "kid-4" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createExternalAccountKey({ parent: PARENT }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).rejects.toThrow(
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
      client.createExternalAccountKey({ parent: PARENT }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and empty parent", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(new OrchidClient({ fetch }).createExternalAccountKey({ parent: "  " })).rejects.toThrow(
      "parent is required"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.createExternalAccountKey({ parent: PARENT })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1/{parent}/externalAccountKeys",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("create_external_account_key handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyId: "kid-5", b64MacKey: "abc" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({ parent: PARENT, key: "k" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ keyId: "kid-5", b64MacKey: "abc" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k");
  });

  test("handler validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_external_account_key", { parent: 5 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500 } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_external_account_key", { parent: PARENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
