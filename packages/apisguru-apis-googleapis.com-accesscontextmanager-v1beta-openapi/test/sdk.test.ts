import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const BASE = "https://accesscontextmanager.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1beta/accessPolicies",
      "POST /v1beta/accessPolicies",
      "DELETE /v1beta/{name}",
      "GET /v1beta/{name}",
      "PATCH /v1beta/{name}",
      "GET /v1beta/{parent}/accessLevels",
      "POST /v1beta/{parent}/accessLevels",
      "GET /v1beta/{parent}/servicePerimeters",
      "POST /v1beta/{parent}/servicePerimeters",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccessPolicies sends query parameters to /v1beta/accessPolicies", async () => {
    const payload = { accessPolicies: [{ name: "accessPolicies/1", title: "One" }], nextPageToken: "n" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAccessPolicies({ parent: "organizations/42", pageSize: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1beta/accessPolicies");
    expect(url.searchParams.get("parent")).toBe("organizations/42");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAccessPolicy posts a JSON body and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: false }));
    const client = createClient({ fetch, accessToken: "tok-123" });
    const op = await client.createAccessPolicy({ parent: "organizations/42", title: "Policy" });
    expect(op.name).toBe("operations/abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ parent: "organizations/42", title: "Policy" });
  });

  test("listAccessLevels expands the parent path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessLevels: [] }));
    const client = new OrchidClient({ fetch });
    await client.listAccessLevels("accessPolicies/7", { accessLevelFormat: "CEL" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/accessPolicies/7/accessLevels");
    expect(url.searchParams.get("accessLevelFormat")).toBe("CEL");
  });

  test("createAccessLevel and listServicePerimeters hit their endpoints", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ servicePerimeters: [{ name: "accessPolicies/7/servicePerimeters/p1" }], nextPageToken: "" })
    );
    const client = new OrchidClient({ fetch });
    await client.createAccessLevel("accessPolicies/7", { title: "Level" });
    const list = await client.listServicePerimeters("accessPolicies/7", { pageSize: 10 });
    expect(list.servicePerimeters?.[0]?.name).toBe("accessPolicies/7/servicePerimeters/p1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/accessPolicies/7/accessLevels");
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta/accessPolicies/7/servicePerimeters");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("getOperation, deleteServicePerimeter and patchServicePerimeter use /v1beta/{name}", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = new OrchidClient({ fetch });
    const name = "accessPolicies/7/servicePerimeters/p1";
    await client.getOperation(name, { accessLevelFormat: "AS_DEFINED" });
    await client.deleteServicePerimeter(name);
    await client.patchServicePerimeter(name, { title: "Updated" }, { updateMask: "title" });
    expect(calls.map((c) => c.method)).toEqual(["GET", "DELETE", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe("/v1beta/accessPolicies/7/servicePerimeters/p1");
    }
    expect(new URL(calls[0]?.url ?? "").searchParams.get("accessLevelFormat")).toBe("AS_DEFINED");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("updateMask")).toBe("title");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ title: "Updated" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ accessPolicies: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccessPolicies()).resolves.toEqual({ accessPolicies: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccessPolicies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAccessPolicies()).rejects.toThrow("Malformed JSON response");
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
      client.listServicePerimeters("accessPolicies/1", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/accessPolicies")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://example.test" });
    await expect(ok.getOperation("")).rejects.toThrow("Path parameter must not be empty");
    await expect(ok.getOperation("a/../b")).rejects.toThrow("Path traversal segment rejected");
    await expect(ok.getOperation("a\r\nb")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("sends the configured API key as the key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "api-key-1" });
    await client.listAccessPolicies();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("api-key-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1beta/accessPolicies",
      "POST /v1beta/accessPolicies",
      "GET /v1beta/{parent}/accessLevels",
      "POST /v1beta/{parent}/accessLevels",
      "GET /v1beta/{parent}/servicePerimeters",
      "POST /v1beta/{parent}/servicePerimeters",
      "GET /v1beta/{name}",
      "DELETE /v1beta/{name}",
      "PATCH /v1beta/{name}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("access_policies_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessPolicies: [{ name: "accessPolicies/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "access_policies_list");
    if (!tool) {
      throw new Error("access_policies_list tool missing");
    }
    const result = await tool.handler({ parent: "organizations/9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"accessPolicies":[{"name":"accessPolicies/1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("parent")).toBe("organizations/9");
  });

  test("service_perimeters_patch handler forwards updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/9", done: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("service_perimeters_patch", {
      name: "accessPolicies/1/servicePerimeters/p",
      updateMask: "title",
      body: { title: "New" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("title");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "New" });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("operations_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("operations_get", { name: "operations/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
