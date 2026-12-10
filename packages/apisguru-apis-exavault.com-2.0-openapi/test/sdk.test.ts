import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExaVaultClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: BodyInit | null | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function bodyText(call: CapturedRequest | undefined): string {
  return typeof call?.body === "string" ? call.body : "";
}

describe("SDK endpoint manifest", () => {
  test("declares 59 unique operations with operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(59);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(59);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("builds URLs against the configured base and rejects traversal", () => {
    const url = buildUrl("https://example.exavault.test/api/v2", "/resources/{id}", { id: 42 }, {
      include: "share",
      "resources[]": ["/a.txt", "/b.txt"],
    });
    expect(url.pathname).toBe("/api/v2/resources/42");
    expect(url.searchParams.getAll("resources[]")).toEqual(["/a.txt", "/b.txt"]);
    expect(url.searchParams.get("include")).toBe("share");
    expect(() => buildUrl("https://example.exavault.test/api/v2", "/resources/{id}", { id: "../admin" })).toThrow();
  });
});

describe("ExaVaultClient", () => {
  test("gets account settings with include query and parses JSON", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ data: { id: 7, type: "account" }, responseStatus: 200 }) },
    ]);
    const client = createClient({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    const response = await client.getAccount({ include: "masterUser" });
    expect(response.responseStatus).toBe(200);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/account");
    expect(url.searchParams.get("include")).toBe("masterUser");
  });

  test("patches the account with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: 7 } }) }]);
    const client = new ExaVaultClient({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    await client.updateAccount({ secureOnly: true, quota: { noticeThreshold: 90 } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(bodyText(calls[0]))).toEqual({ secureOnly: true, quota: { noticeThreshold: 90 } });
  });

  test("sends API key and access token headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: [] }) }]);
    const client = createClient({
      baseUrl: "https://example.exavault.test/api/v2",
      fetch,
      apiKey: "exampleaccount-zwSuWUZ8S38h33qPS8v0s",
      accessToken: "token-value",
    });
    await client.getEmailLists();
    expect(calls[0]?.headers.get("ev-api-key")).toBe("exampleaccount-zwSuWUZ8S38h33qPS8v0s");
    expect(calls[0]?.headers.get("ev-access-token")).toBe("token-value");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("encodes path params for resource and email list routes", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ data: [] }) },
      { body: JSON.stringify({ data: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    await client.deleteEmailListById(27);
    await client.getSSHKey("key 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/email-lists/27");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v2/ssh-keys/key%201");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("lists resources with query params and pagination", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: [], totalResults: 0 }) }]);
    const client = createClient({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    await client.listResources({ resource: "/", name: "*.zip", offset: 100, limit: 10, sort: "-name" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/resources/list");
    expect(url.searchParams.get("resource")).toBe("/");
    expect(url.searchParams.get("name")).toBe("*.zip");
    expect(url.searchParams.get("offset")).toBe("100");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("-name");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ data: [{ id: 1 }], responseStatus: 200 }) },
    ]);
    const client = createClient({ baseUrl: "https://example.exavault.test/api/v2", fetch, baseDelayMs: 1 });
    const response = await client.listShares();
    expect(response.responseStatus).toBe(200);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ errors: [{ title: "Not Found" }] }) }]);
    const client = createClient({ baseUrl: "https://example.exavault.test/api/v2", fetch, baseDelayMs: 1 });
    const failure = client.getUserById(9999);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("downloads binary content as bytes", async () => {
    const { fetch, calls } = mockFetch([{ body: "zip-bytes" }]);
    const client = createClient({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    const bytes = await client.download({ "resources[]": ["/a.txt", "/b.txt"], downloadArchiveName: "all.zip" });
    expect(new TextDecoder().decode(bytes)).toBe("zip-bytes");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("resources[]")).toEqual(["/a.txt", "/b.txt"]);
    expect(url.searchParams.get("downloadArchiveName")).toBe("all.zip");
  });

  test("uploads a file as multipart form data with header offset", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: 2559471 } }) }]);
    const client = createClient({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    await client.uploadFile(
      { path: "/notes.txt", fileSize: 5, resume: true, allowOverwrite: true, offsetBytes: 2 },
      new Blob(["hello"], { type: "text/plain" }),
      "notes.txt"
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("path")).toBe("/notes.txt");
    expect(url.searchParams.get("fileSize")).toBe("5");
    expect(url.searchParams.get("resume")).toBe("true");
    expect(calls[0]?.headers.get("offsetBytes")).toBe("2");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    expect(calls[0]?.headers.get("content-type")).toBeNull();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://example.exavault.test/api/v2",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getWebhookLogs()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per endpoint with handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: [{ id: 1, type: "share" }] }) }]);
    const context = createToolContext({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    const result = await callTool("exavault_getShareById", { id: 10, include: "owner" }, context);
    expect(result).toEqual({ data: [{ id: 1, type: "share" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/shares/10");
    expect(url.searchParams.get("include")).toBe("owner");
  });

  test("creates a notification through the registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: 1143 } }) }]);
    const context = createToolContext({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    await callTool(
      "exavault_addNotification",
      { type: "folder", resource: "/Test", action: "upload", usernames: ["exavaultuser"], sendEmail: true },
      context
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/notifications");
    expect(JSON.parse(bodyText(calls[0])).resource).toBe("/Test");
  });

  test("uploads text through the tool handler as a blob", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: { id: 1 } }) }]);
    const context = createToolContext({ baseUrl: "https://example.exavault.test/api/v2", fetch });
    await callTool(
      "exavault_uploadFile",
      { path: "/hello.txt", fileSize: 5, content: "hello", filename: "hello.txt" },
      context
    );
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://example.exavault.test/api/v2",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("exavault_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("exavault_getUserById", { id: "abc" }, context)).rejects.toThrow();
    await expect(callTool("exavault_getAccount", { extra: 1 }, context)).rejects.toThrow();
  });
});
