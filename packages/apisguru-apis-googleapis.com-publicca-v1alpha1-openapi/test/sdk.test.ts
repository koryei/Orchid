import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ExternalAccountKey,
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
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof rawBody === "string" ? rawBody : null,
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

const PARENT = "projects/my-project/locations/global";
const CREATED_KEY: ExternalAccountKey = {
  name: `${PARENT}/externalAccountKeys/key-1`,
  keyId: "key-1",
  b64MacKey: "c2VjcmV0",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1alpha1/{parent}/externalAccountKeys",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe(
      "publicca.projects.locations.externalAccountKeys.create"
    );
  });
});

describe("OrchidClient", () => {
  test("createExternalAccountKey posts a JSON body and returns the created key", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_KEY));
    const client = new OrchidClient({ fetch });
    const created = await client.createExternalAccountKey({
      parent: PARENT,
      body: { name: "requested" },
    });

    expect(created).toEqual(CREATED_KEY);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/v1alpha1/projects/my-project/locations/global/externalAccountKeys"
    );
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ name: "requested" }));
  });

  test("rejects dot segments instead of letting the URL parser escape the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_KEY));
    const client = createClient({ fetch });
    await expect(
      client.createExternalAccountKey({ parent: "projects/../locations/global" })
    ).rejects.toThrow("path traversal blocked");
    expect(calls).toHaveLength(0);
  });

  test("forwards Google query parameters and the bearer token header", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_KEY));
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiKey: "client-key" });
    await client.createExternalAccountKey({
      parent: PARENT,
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota-user",
      uploadProtocol: "raw",
      uploadType: "media",
      xgafv: "2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-user");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("per-call key overrides the client key and request reason is sent as a header", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_KEY));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.createExternalAccountKey({ parent: PARENT, key: "call-key", requestReason: "test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(calls[0]?.headers.get("X-Goog-Request-Reason")).toBe("test");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }) : json(CREATED_KEY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).resolves.toEqual(CREATED_KEY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createExternalAccountKey({ parent: PARENT }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createExternalAccountKey({ parent: PARENT })).rejects.toThrow("HTTP 401");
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

  test("rejects non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects an empty parent before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_KEY));
    const client = new OrchidClient({ fetch });
    await expect(client.createExternalAccountKey({ parent: "" })).rejects.toThrow("parent is required");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v1alpha1/{parent}/externalAccountKeys"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_KEY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("create tool missing");
    }
    const result = await tool.handler({ parent: PARENT, prettyPrint: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CREATED_KEY));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("prettyPrint")).toBe("true");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool(MCP_TOOLS[0]?.name ?? "", { parent: "not-a-resource" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(MCP_TOOLS[0]?.name ?? "", { parent: PARENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(CREATED_KEY)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
