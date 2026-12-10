import { describe, expect, it } from "bun:test";
import {
  ApiError,
  DriveLabelsClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  labelBodySchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const labelsPage = {
  labels: [{ id: "abc123", name: "labels/abc123", properties: { title: "Priority" } }],
  nextPageToken: "next-page",
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /v2beta/labels",
      "POST /v2beta/labels",
      "GET /v2beta/limits/label",
      "DELETE /v2beta/{name}",
      "GET /v2beta/{name}",
      "POST /v2beta/{name}:delta",
      "POST /v2beta/{name}:disable",
      "POST /v2beta/{name}:enable",
      "POST /v2beta/{name}:publish",
      "POST /v2beta/{name}:updateLabelCopyMode",
      "GET /v2beta/{parent}/locks",
      "GET /v2beta/{parent}/permissions",
      "PATCH /v2beta/{parent}/permissions",
      "POST /v2beta/{parent}/permissions",
      "POST /v2beta/{parent}/permissions:batchDelete",
      "POST /v2beta/{parent}/permissions:batchUpdate",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("DriveLabelsClient", () => {
  it("lists labels with query parameters and returns the page", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(labelsPage));
    const client = createClient({ baseUrl: "https://labels.example.test", accessToken: "oauth-token", fetch });

    const page = await client.listLabels({ pageSize: 50, publishedOnly: true, view: "LABEL_VIEW_FULL" });

    expect(page.nextPageToken).toBe("next-page");
    expect(page.labels?.[0]?.properties?.title).toBe("Priority");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://labels.example.test");
    expect(url.pathname).toBe("/v2beta/labels");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("publishedOnly")).toBe("true");
    expect(url.searchParams.get("view")).toBe("LABEL_VIEW_FULL");
    expect(call?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  it("posts a label body and encodes the resource name path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ updatedLabel: { id: "abc123", name: "labels/abc123" } }));
    const client = new DriveLabelsClient({ baseUrl: "https://labels.example.test", fetch });

    const result = await client.deltaUpdateLabel(
      { name: "labels/abc123" },
      { requests: [{ updateLabel: { properties: { title: "Renamed" } } }] },
    );

    expect(result.updatedLabel?.id).toBe("abc123");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://labels.example.test/v2beta/labels/abc123:delta");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requests: [{ updateLabel: { properties: { title: "Renamed" } } }],
    });
  });

  it("sends write control revision ids as dotted query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://labels.example.test", fetch });

    await client.deleteLabelPermission({
      name: "labels/abc123/permissions/user@example.com",
      useAdminAccess: true,
      writeControlRequiredRevisionId: "rev-9",
    });

    const url = new URL(calls[0]?.url ?? "");
    expect(decodeURIComponent(url.pathname)).toBe("/v2beta/labels/abc123/permissions/user@example.com");
    expect(url.searchParams.get("useAdminAccess")).toBe("true");
    expect(url.searchParams.get("writeControl.requiredRevisionId")).toBe("rev-9");
    expect(calls[0]?.method).toBe("DELETE");
  });

  it("awaits an async token provider for each request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "users/me/capabilities" }));
    const client = new DriveLabelsClient({
      baseUrl: "https://labels.example.test",
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
      fetch,
    });

    const caps = await client.getUserCapabilities({ name: "users/me/capabilities" });

    expect(caps.name).toBe("users/me/capabilities");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://labels.example.test/v2beta/users/me/capabilities");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { message: "unavailable" } }), { status: 503 })
        : jsonResponse({ maxFields: 100, name: "limits/label" }),
    );
    const client = createClient({ baseUrl: "https://labels.example.test", fetch, baseDelayMs: 1 });

    const limits = await client.getLabelLimits({ name: "limits/label" });

    expect(limits.maxFields).toBe(100);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe("https://labels.example.test/v2beta/limits/label?name=limits%2Flabel");
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ labelLocks: [], nextPageToken: "" }),
    );
    const client = createClient({ baseUrl: "https://labels.example.test", fetch, baseDelayMs: 1 });

    const locks = await client.listLabelLocks({ parent: "labels/abc123" });

    expect(locks.labelLocks).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { message: "Permission denied", code: 403 } }), { status: 403 }),
    );
    const client = createClient({ baseUrl: "https://labels.example.test", fetch, baseDelayMs: 1 });

    const error = await client.publishLabel({ name: "labels/abc123" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe("Permission denied");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://labels.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listLabels().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs and path traversal segments", async () => {
    const ftpClient = createClient({ baseUrl: "ftp://labels.example.test" });
    const protocolError = await ftpClient.listLabels().catch((err: unknown) => err);
    expect((protocolError as Error).message).toContain("Unsupported protocol");

    const client = createClient({ baseUrl: "https://labels.example.test" });
    const traversalError = await client.getUserCapabilities({ name: "users/../admin" }).catch((err: unknown) => err);
    expect((traversalError as Error).message).toContain("Unsafe path parameter");
  });

  it("sends an API key when configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ labels: [] }));
    const client = createClient({ baseUrl: "https://labels.example.test", apiKey: "k-123", fetch });

    await client.listLabels();

    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k-123");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.slice().sort()).toEqual(sdkKeys.slice().sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ labelLocks: [{ name: "labels/a/locks/1" }] }));
    const client = createClient({ baseUrl: "https://labels.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("list_label_locks", { parent: "labels/abc123", pageSize: 10 });

    expect(result).toEqual({ labelLocks: [{ name: "labels/a/locks/1" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2beta/labels/abc123/locks");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  it("routes batch permission updates to their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ permissions: [{ role: "READER" }] }));
    const client = createClient({ baseUrl: "https://labels.example.test", fetch });

    const result = await callTool(client, "batch_update_label_permissions", {
      parent: "labels/abc123",
      body: { requests: [{ parent: "labels/abc123", labelPermission: { role: "READER" } }] },
    });

    expect(result).toEqual({ permissions: [{ role: "READER" }] });
    expect(calls[0]?.url).toBe("https://labels.example.test/v2beta/labels/abc123/permissions:batchUpdate");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requests: [{ parent: "labels/abc123", labelPermission: { role: "READER" } }],
    });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://labels.example.test", fetch });

    const error = await callTool(client, "list_labels", { minimumRole: "OWNER" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://labels.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates label bodies strictly", () => {
    expect(labelBodySchema.safeParse({ properties: { title: "T" } }).success).toBe(true);
    expect(labelBodySchema.safeParse({ properties: { title: "T" }, bogus: 1 }).success).toBe(false);
  });
});
