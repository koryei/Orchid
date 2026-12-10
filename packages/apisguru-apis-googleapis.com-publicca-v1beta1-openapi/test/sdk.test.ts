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

const PARENT = "projects/demo-project/locations/global";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a stable operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1beta1/{parent}/externalAccountKeys",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe(
      "publicca.projects.locations.externalAccountKeys.create"
    );
  });
});

describe("OrchidClient", () => {
  test("createExternalAccountKey posts the parent path and JSON body", async () => {
    const key = { keyId: "abc", b64MacKey: "c2VjcmV0", name: `${PARENT}/externalAccountKeys/abc` };
    const { fetch, calls } = mockFetch(() => json(key));
    const client = new OrchidClient({ fetch });
    const result = await client.createExternalAccountKey({
      parent: PARENT,
      body: { name: `${PARENT}/externalAccountKeys/abc` },
    });
    expect(result).toEqual(key);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://publicca.googleapis.com/v1beta1/projects/demo-project/locations/global/externalAccountKeys"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: `${PARENT}/externalAccountKeys/abc`,
    });
  });

  test("forwards discovery query params and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyId: "k1" }));
    const client = createClient({ fetch, accessToken: "client-token", apiKey: "client-key" });
    await client.createExternalAccountKey({
      parent: PARENT,
      prettyPrint: true,
      alt: "json",
      xgafv: "2",
      fields: "keyId",
      quotaUser: "quota-1",
      uploadType: "media",
      uploadProtocol: "raw",
      callback: "cb",
      oauthToken: "user-token",
      accessToken: "call-token",
      key: "call-key",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("fields")).toBe("keyId");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("oauth_token")).toBe("user-token");
    expect(url.searchParams.get("access_token")).toBe("call-token");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer call-token");
  });

  test("omits the body and empty query values when no options are given", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.createExternalAccountKey({ parent: PARENT });
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/api/v1beta1/projects/demo-project/locations/global/externalAccountKeys"
    );
    expect(url.search).toBe("");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ keyId: "k2" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).resolves.toEqual({
      keyId: "k2",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createExternalAccountKey({ parent: PARENT }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal, empty parents and cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "https://publicca.googleapis.com" });
    await expect(
      client.createExternalAccountKey({ parent: "projects/../secrets/locations/global" })
    ).rejects.toThrow("Unsafe path segment");
    await expect(client.createExternalAccountKey({ parent: "   " })).rejects.toThrow(
      "parent must not be empty"
    );
    await expect(
      client.createExternalAccountKey({ parent: "projects//locations/global" })
    ).rejects.toThrow("empty path segments");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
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
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1beta1/{parent}/externalAccountKeys",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ parent: "not-a-resource-name" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ parent: PARENT }).success).toBe(true);
    }
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ keyId: "k3", b64MacKey: "bWFj" }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "create_external_account_key"
    );
    if (!tool) {
      throw new Error("create_external_account_key tool missing");
    }
    const result = await tool.handler({ parent: PARENT, prettyPrint: false });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"keyId":"k3","b64MacKey":"bWFj"}');
  });

  test("callTool reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_external_account_key", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_external_account_key", { parent: PARENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-googleapis.com-publicca-v1beta1-openapi");
  });
});
