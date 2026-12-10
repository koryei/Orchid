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
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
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

const TENANT = "YOUR_XERO_TENANT_ID";
const FILE_ID = "4ff1e5cc-9835-40d5-bb18-09fdb118db9c";
const OBJECT_ID = "1270bf7c-5d18-473a-9231-1e36c4bd33ed";

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /Files/{FileId}/Content");
    expect(keys).toContain("DELETE /Files/{FileId}/Associations/{ObjectId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient requests", () => {
  test("getFiles sends the tenant header, bearer token and pagination query", async () => {
    const payload = { TotalCount: 2, Page: 1, PerPage: 50, Items: [{ Id: FILE_ID, Name: "helo-heros.jpg" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "tok", tenantId: TENANT });
    const files = await client.getFiles({ pagesize: 50, page: 1, sort: "CreatedDateUTC" });
    expect(files.TotalCount).toBe(2);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.xero.com");
    expect(url.pathname).toBe("/files.xro/1.0/Files");
    expect(url.searchParams.get("pagesize")).toBe("50");
    expect(url.searchParams.get("sort")).toBe("CreatedDateUTC");
    expect(call?.headers.get("xero-tenant-id")).toBe(TENANT);
    expect(call?.headers.get("Authorization")).toBe("Bearer tok");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and getFile hits the right URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: FILE_ID, Name: "doc.pdf" }));
    const client = createClient({ fetch, tenantId: TENANT });
    const file = await client.getFile(FILE_ID);
    expect(file.Name).toBe("doc.pdf");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/files.xro/1.0/Files/${FILE_ID}`);
  });

  test("updateFolder sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: FILE_ID, Name: "Your Docs" }));
    const client = new OrchidClient({ fetch, tenantId: TENANT });
    const folder = await client.updateFolder(FILE_ID, { Name: "Your Docs" });
    expect(folder.Name).toBe("Your Docs");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ Name: "Your Docs" });
  });

  test("createFileAssociation posts the association payload", async () => {
    const association = { ObjectId: OBJECT_ID, ObjectGroup: "Contact", ObjectType: "Business" };
    const { fetch, calls } = mockFetch(() => json({ ...association, FileId: FILE_ID }, 201));
    const client = new OrchidClient({ fetch, tenantId: TENANT });
    const created = await client.createFileAssociation(FILE_ID, association);
    expect(created.FileId).toBe(FILE_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/files.xro/1.0/Files/${FILE_ID}/Associations`
    );
  });

  test("getFileContent returns raw bytes with an octet-stream accept header", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const { fetch, calls } = mockFetch(
      () =>
        new Response(bytes, {
          status: 200,
          headers: { "Content-Type": "application/octet-stream" },
        })
    );
    const client = new OrchidClient({ fetch, tenantId: TENANT });
    const content = await client.getFileContent(FILE_ID);
    expect(Array.from(content)).toEqual([1, 2, 3, 4]);
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream");
  });

  test("deleteFile resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, tenantId: TENANT });
    await expect(client.deleteFile(FILE_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json([{ Id: FILE_ID }])
    );
    const client = new OrchidClient({ fetch, tenantId: TENANT, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFolders()).resolves.toEqual([{ Id: FILE_ID }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "boom" }, 503));
    const client = new OrchidClient({ fetch, tenantId: TENANT, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInbox().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "boom" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "unauthorised" }, 401));
    const client = new OrchidClient({ fetch, tenantId: TENANT, maxRetries: 3 });
    await expect(client.getFolders()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, tenantId: TENANT, maxRetries: 0 });
    await expect(client.getInbox()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://api.xero.com/files.xro/1.0/" });
    expect(() => client.buildUrl("/Files/{FileId}")).toThrow("Missing path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://api.xero.com" }).buildUrl("/Inbox")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      headers: { "x-evil": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getInbox()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getInbox({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_inbox handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Name: "Inbox", IsInbox: true, Id: FILE_ID }));
    const tools = createMcpTools(new OrchidClient({ fetch, tenantId: TENANT }));
    const tool = tools.find((entry) => entry.name === "get_inbox");
    if (!tool) {
      throw new Error("get_inbox tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"IsInbox\":true");
  });

  test("get_file handler validates its path parameter as a uuid", async () => {
    const { fetch } = mockFetch(() => json({ Id: FILE_ID }));
    const server = createMcpServer(new OrchidClient({ fetch, tenantId: TENANT }));
    const invalid = await server.callTool("get_file", { FileId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_file", { FileId: FILE_ID });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain(FILE_ID);
  });

  test("HTTP failures are reported as MCP tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ detail: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, tenantId: TENANT }));
    const failure = await server.callTool("get_folders", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reflects the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-xero.com-xero_files-2.9.4-openapi");
  });
});
