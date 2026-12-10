import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeResourcePath,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1p7beta1/{name}",
      "POST /v1p7beta1/{parent}:exportAssets",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation hits /v1p7beta1/{name} and decodes the operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.getOperation("projects/123/operations/abc");
    expect(op).toEqual({ name: "operations/abc", done: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://cloudasset.googleapis.com/v1p7beta1/projects/123/operations/abc"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("common query parameters and bearer token are forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "api-key", accessToken: "oauth-token" });
    await client.getOperation("operations/abc", {
      prettyPrint: true,
      quotaUser: "user-1",
      fields: "name,done",
      xgafv: "2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("fields")).toBe("name,done");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("exportAssets posts the JSON body to the :exportAssets custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/export", done: false }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const op = await client.exportAssets(
      "projects/my-project",
      {
        assetTypes: ["compute.googleapis.com/Disk"],
        contentType: "RESOURCE",
        outputConfig: { gcsDestination: { uri: "gs://bucket/out" } },
      },
      { alt: "json" }
    );
    expect(op.name).toBe("operations/export");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1p7beta1/projects/my-project:exportAssets");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      assetTypes: ["compute.googleapis.com/Disk"],
      contentType: "RESOURCE",
      outputConfig: { gcsDestination: { uri: "gs://bucket/out" } },
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/abc")).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("operations/abc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.exportAssets("projects/p")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/abc")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("operations/abc", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1p7beta1/{name}", { name: "operations/abc" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => encodeResourcePath("projects/../../etc/passwd")).toThrow("Path traversal");
    expect(() => new OrchidClient().buildUrl("/v1p7beta1/{name}", {})).toThrow(
      "Missing path parameter"
    );
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(client.getOperation("operations/abc")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1p7beta1/{name}",
      "POST /v1p7beta1/{parent}:exportAssets",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cloudasset_operations_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cloudasset_operations_get");
    if (!tool) {
      throw new Error("cloudasset_operations_get tool missing");
    }
    const result = await tool.handler({ name: "operations/abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "operations/abc", done: true }));
    expect(calls[0]?.url).toBe("https://cloudasset.googleapis.com/v1p7beta1/operations/abc");
  });

  test("cloudasset_export_assets handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cloudasset_export_assets", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cloudasset_export_assets", {
      parent: "projects/p",
      outputConfig: { gcsDestination: { uri: "gs://b/o" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1p7beta1/projects/p:exportAssets");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
