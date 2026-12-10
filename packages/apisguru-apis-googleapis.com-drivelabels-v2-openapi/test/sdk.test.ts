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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /v2/labels");
    expect(keys).toContain("POST /v2/labels");
    expect(keys).toContain("GET /v2/limits/label");
    expect(keys).toContain("DELETE /v2/{name}");
    expect(keys).toContain("GET /v2/{name}");
    expect(keys).toContain("POST /v2/{name}:delta");
    expect(keys).toContain("POST /v2/{name}:disable");
    expect(keys).toContain("POST /v2/{name}:enable");
    expect(keys).toContain("POST /v2/{name}:publish");
    expect(keys).toContain("POST /v2/{name}:updateLabelCopyMode");
    expect(keys).toContain("GET /v2/{parent}/locks");
    expect(keys).toContain("GET /v2/{parent}/permissions");
    expect(keys).toContain("PATCH /v2/{parent}/permissions");
    expect(keys).toContain("POST /v2/{parent}/permissions");
    expect(keys).toContain("POST /v2/{parent}/permissions:batchDelete");
    expect(keys).toContain("POST /v2/{parent}/permissions:batchUpdate");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listLabels sends filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ labels: [{ id: "abc", name: "labels/abc" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listLabels({ pageSize: 10, publishedOnly: true, view: "LABEL_VIEW_FULL" });
    expect(result.labels?.[0]?.id).toBe("abc");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://drivelabels.googleapis.com");
    expect(url.pathname).toBe("/v2/labels");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("publishedOnly")).toBe("true");
    expect(url.searchParams.get("view")).toBe("LABEL_VIEW_FULL");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createLabel posts a JSON body and forwards the language code", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "labels/abc", labelType: "SHARED" }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const created = await client.createLabel(
      { labelType: "SHARED", properties: { title: "Team" } },
      { languageCode: "en", useAdminAccess: true }
    );
    expect(created.name).toBe("labels/abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/labels");
    expect(url.searchParams.get("languageCode")).toBe("en");
    expect(url.searchParams.get("useAdminAccess")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      labelType: "SHARED",
      properties: { title: "Team" },
    });
  });

  test("getUserCapabilities expands the {name} path template with slashes preserved", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "users/me/capabilities", canApply: true }));
    const client = new OrchidClient({ fetch });
    const caps = await client.getUserCapabilities({ name: "users/me/capabilities" });
    expect(caps.name).toBe("users/me/capabilities");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/users/me/capabilities");
  });

  test("deleteLabelPermission issues a DELETE with write control query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteLabelPermission({
      name: "labels/abc/permissions/def",
      useAdminAccess: false,
      requiredRevisionId: "rev-1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v2/labels/abc/permissions/def");
    expect(url.searchParams.get("writeControl.requiredRevisionId")).toBe("rev-1");
    expect(url.searchParams.get("useAdminAccess")).toBe("false");
  });

    test("deltaUpdateLabel targets the :delta custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [{ createField: { id: "f1" } }] }));
    const client = new OrchidClient({ fetch });
    const response = await client.deltaUpdateLabel(
      { name: "labels/abc" },
      { requests: [{ updateLabel: { properties: { title: "New" } } }] }
    );
    expect(response.responses).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/labels/abc:delta");
    expect(calls[0]?.method).toBe("POST");
  });

  test("listLabelPermissions and createLabelPermission share the parent path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.toString().includes(":batchUpdate")
        ? json({ permissions: [] })
        : json({ labelPermissions: [{ name: "labels/abc/permissions/def", role: "READER" }] })
    );
    const client = new OrchidClient({ fetch });
    await client.listLabelPermissions({ parent: "labels/abc", pageSize: 5 });
    await client.createLabelPermission(
      { parent: "labels/abc", useAdminAccess: true },
      { email: "user@example.com", role: "READER" }
    );
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/v2/labels/abc/permissions");
    expect(second.searchParams.get("useAdminAccess")).toBe("true");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      email: "user@example.com",
      role: "READER",
    });
  });

  test("batchUpdateLabelPermissions hits the custom method suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: [{ role: "EDITOR" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.batchUpdateLabelPermissions(
      { parent: "labels/abc" },
      { requests: [{ labelPermission: { role: "EDITOR" } }] }
    );
    expect(result.permissions?.[0]?.role).toBe("EDITOR");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/labels/abc/permissions:batchUpdate");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ labels: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLabels()).resolves.toEqual({ labels: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLabels().catch((err: unknown) => err);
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
    await expect(client.getLabelLimits({ name: "limits/label" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLabelLocks({ parent: "labels/abc" })).rejects.toThrow(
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
      client.listLabels({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/labels")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => safe.buildUrl("/v2/{name}", {})).toThrow("Missing path parameter: name");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listLabels()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_labels handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ labels: [{ id: "abc" }], nextPageToken: "next" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_labels");
    if (!tool) {
      throw new Error("list_labels tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"labels":[{"id":"abc"}],"nextPageToken":"next"}');
  });

  test("get_user_capabilities handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_user_capabilities", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_user_capabilities", {
      name: "users/me/capabilities",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_label handler forwards a validated label payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "labels/new" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_label", {
      label: { labelType: "SHARED", properties: { title: "Projects" } },
      languageCode: "en",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"labels/new"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/labels");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
