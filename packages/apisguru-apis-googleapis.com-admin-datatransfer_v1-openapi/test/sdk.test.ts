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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /admin/datatransfer/v1/applications",
      "GET /admin/datatransfer/v1/applications/{applicationId}",
      "GET /admin/datatransfer/v1/transfers",
      "POST /admin/datatransfer/v1/transfers",
      "GET /admin/datatransfer/v1/transfers/{dataTransferId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applicationsList forwards paging and common query parameters", async () => {
    const payload = { applications: [{ id: "1", name: "Drive" }], kind: "admin#datatransfer#applicationsList" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "server-key" });
    const result = await client.applicationsList({
      customerId: "C0123456",
      maxResults: 25,
      pageToken: "next",
      prettyPrint: true,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://admin.googleapis.com");
    expect(url.pathname).toBe("/admin/datatransfer/v1/applications");
    expect(url.searchParams.get("customerId")).toBe("C0123456");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("server-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationsGet encodes the path parameter and rejects traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", name: "Calendar" }));
    const client = createClient({ fetch });
    const app = await client.applicationsGet({ applicationId: "42" });
    expect(app).toEqual({ id: "42", name: "Calendar" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/admin/datatransfer/v1/applications/42");
    await expect(client.applicationsGet({ applicationId: "../secrets" })).rejects.toThrow(
      "Invalid path parameter"
    );
  });

  test("transfersList forwards filter parameters", async () => {
    const payload = { dataTransfers: [{ id: "t1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "oauth-token" });
    const result = await client.transfersList({
      customerId: "C0123456",
      newOwnerUserId: "new-user",
      oldOwnerUserId: "old-user",
      status: "completed",
      maxResults: 10,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/admin/datatransfer/v1/transfers");
    expect(url.searchParams.get("newOwnerUserId")).toBe("new-user");
    expect(url.searchParams.get("oldOwnerUserId")).toBe("old-user");
    expect(url.searchParams.get("status")).toBe("completed");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("access_token")).toBe("oauth-token");
  });

  test("transfersInsert posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "t9", overallTransferStatusCode: "inProgress" }));
    const client = new OrchidClient({ fetch, headers: { "X-Goog-Api-Client": "orchid" } });
    const body = {
      oldOwnerUserId: "old",
      newOwnerUserId: "new",
      applicationDataTransfers: [{ applicationId: "1", applicationTransferParams: [{ key: "PRIVACY_LEVEL", value: ["SHARED"] }] }],
    };
    const created = await client.transfersInsert({ body });
    expect(created.id).toBe("t9");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Goog-Api-Client")).toBe("orchid");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("transfersGet retrieves a transfer by id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "t1", kind: "admin#datatransfer#DataTransfer" }));
    const client = new OrchidClient({ fetch });
    const transfer = await client.transfersGet({ dataTransferId: "t1" });
    expect(transfer.kind).toBe("admin#datatransfer#DataTransfer");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/admin/datatransfer/v1/transfers/t1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ applications: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.applicationsList()).resolves.toEqual({ applications: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "backend down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.transfersList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "backend down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.applicationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.transfersGet({ dataTransferId: "t1" })).rejects.toThrow(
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
    await expect(client.applicationsList({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/admin/datatransfer/v1/transfers")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nX-Evil: 1" } });
    await expect(injected.applicationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /admin/datatransfer/v1/applications",
      "GET /admin/datatransfer/v1/applications/{applicationId}",
      "GET /admin/datatransfer/v1/transfers",
      "POST /admin/datatransfer/v1/transfers",
      "GET /admin/datatransfer/v1/transfers/{dataTransferId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("applications_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "7", name: "Drive" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datatransfer_applications_get");
    if (!tool) {
      throw new Error("datatransfer_applications_get tool missing");
    }
    const result = await tool.handler({ applicationId: "7" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "7", name: "Drive" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/admin/datatransfer/v1/applications/7");
  });

  test("transfers_insert handler validates the body and posts it", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "t5" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("datatransfer_transfers_insert", {
      body: { oldOwnerUserId: "old", newOwnerUserId: "new" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ id: "t5" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      oldOwnerUserId: "old",
      newOwnerUserId: "new",
    });
  });

  test("handlers report validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("datatransfer_transfers_list", { maxResults: 900 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("datatransfer_transfers_list", { customerId: "C1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
