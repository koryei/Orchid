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

const BASE = "https://www.googleapis.com/siteVerification/v1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /token",
      "GET /webResource",
      "POST /webResource",
      "DELETE /webResource/{id}",
      "GET /webResource/{id}",
      "PATCH /webResource/{id}",
      "PUT /webResource/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("siteVerification."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getToken posts the body and standard query params to /token", async () => {
    const { fetch, calls } = mockFetch(() => json({ method: "DNS", token: "google-site-verification=abc" }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.getToken(
      { site: { identifier: "example.com", type: "INET_DOMAIN" }, verificationMethod: "DNS" },
      { prettyPrint: true }
    );
    expect(result).toEqual({ method: "DNS", token: "google-site-verification=abc" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.startsWith(`${BASE}/token`)).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      site: { identifier: "example.com", type: "INET_DOMAIN" },
      verificationMethod: "DNS",
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the access token as a Bearer Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch, accessToken: "secret-token" });
    await client.listWebResources();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/siteVerification/v1/webResource");
  });

  test("insertWebResource forwards verificationMethod and the resource body", async () => {
    const resource = { id: "https://example.com/", owners: ["a@example.com"], site: { identifier: "https://example.com/", type: "SITE" } };
    const { fetch, calls } = mockFetch(() => json(resource));
    const client = new OrchidClient({ fetch });
    const result = await client.insertWebResource("META", resource);
    expect(result).toEqual(resource);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/siteVerification/v1/webResource");
    expect(url.searchParams.get("verificationMethod")).toBe("META");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(resource);
  });

  test("item endpoints encode the id and use the right verbs", async () => {
    const resource = { id: "example.com", owners: ["a@example.com"] };
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(resource)
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getWebResource("example.com")).resolves.toEqual(resource);
    await expect(client.patchWebResource("example.com", { owners: ["b@example.com"] })).resolves.toEqual(resource);
    await expect(client.updateWebResource("example.com", { owners: ["c@example.com"] })).resolves.toEqual(resource);
    await expect(client.deleteWebResource("example.com")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe("/siteVerification/v1/webResource/example.com");
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [{ id: "x" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWebResources()).resolves.toEqual({ items: [{ id: "x" }] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listWebResources().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getWebResource("example.com")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listWebResources()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listWebResources({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/webResource")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildUrl("//evil.test/webResource")).toThrow("URL origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /token",
      "GET /webResource",
      "POST /webResource",
      "DELETE /webResource/{id}",
      "GET /webResource/{id}",
      "PATCH /webResource/{id}",
      "PUT /webResource/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_web_resources handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ items: [{ id: "example.com" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_web_resources");
    if (!tool) {
      throw new Error("list_web_resources tool missing");
    }
    const result = await tool.handler({ params: { quotaUser: "user-1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"items\":[{\"id\":\"example.com\"}]}");
  });

  test("get_verification_token validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_verification_token", { site: { type: "WRONG" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_verification_token", {
      site: { identifier: "example.com", type: "INET_DOMAIN" },
      verificationMethod: "DNS",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("item tool handlers cover delete, get, patch and update", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ id: "example.com" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_web_resource", { id: "example.com" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":\"example.com\"}");
    const fetched = await server.callTool("get_web_resource", { id: "example.com" });
    expect(fetched.content[0]?.text).toBe("{\"id\":\"example.com\"}");
    const patched = await server.callTool("patch_web_resource", { id: "example.com", resource: { owners: ["a@b.c"] } });
    expect(patched.isError).toBeUndefined();
    const updated = await server.callTool("update_web_resource", { id: "example.com", resource: { owners: ["d@e.f"] } });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "GET", "PATCH", "PUT"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
