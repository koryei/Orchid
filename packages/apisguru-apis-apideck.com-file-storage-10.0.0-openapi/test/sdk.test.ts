import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  RESOURCE_PATHS,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";
import { binary, json, mockFetch } from "./helpers";

describe("SDK endpoint manifest", () => {
  test("covers all 33 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(33);
    expect(keys).toContain("GET /file-storage/files");
    expect(keys).toContain("POST /file-storage/files/search");
    expect(keys).toContain("PUT /file-storage/upload-sessions/{id}");
    expect(keys).toContain("POST /file-storage/upload-sessions/{id}/finish");
    expect(keys).toContain("POST /file-storage/folders/{id}/copy");
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "GET")).toHaveLength(12);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "POST")).toHaveLength(9);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "PATCH")).toHaveLength(5);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "DELETE")).toHaveLength(6);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "PUT")).toHaveLength(1);
    expect(Object.keys(RESOURCE_PATHS)).toHaveLength(6);
  });
});

describe("OrchidClient", () => {
  test("files.all sends paging, filters, sorting and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
    });
    const result = await client.files.all({
      limit: 5,
      cursor: "abc",
      filter: { folder_id: "root" },
      sort: { by: "updated_at", direction: "desc" },
    });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/file-storage/files");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("filter[folder_id]")).toBe("root");
    expect(url.searchParams.get("sort[by]")).toBe("updated_at");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("drives.one interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "d1" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const drive = await client.drives.one("drive/2024", { fields: "id,name" });
    expect(drive.data).toEqual({ id: "d1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/file-storage/drives/drive%2F2024");
    expect(url.searchParams.get("fields")).toBe("id,name");
  });

  test("create, update and delete send JSON bodies with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "g1" } }));
    const client = new OrchidClient({ fetch });
    await client.driveGroups.add({ name: "accounting" });
    await client.driveGroups.update("g1", { name: "finance" });
    await client.driveGroups.remove("g1");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH", "DELETE"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/file-storage/drive-groups",
      "/file-storage/drive-groups/g1",
      "/file-storage/drive-groups/g1",
    ]);
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "accounting" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.body).toBe(JSON.stringify({ name: "finance" }));
    expect(calls[2]?.body).toBeNull();
    expect(calls[2]?.headers.get("Content-Type")).toBeNull();
  });

  test("header overrides are forwarded per call and fall back to client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, consumerId: "default-consumer" });
    await client.sharedLinks.all({ consumerId: "other-consumer", serviceId: "dropbox" });
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("other-consumer");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("dropbox");
    await client.sharedLinks.all();
    expect(calls[1]?.headers.get("x-apideck-consumer-id")).toBe("default-consumer");
    expect(calls[1]?.headers.get("x-apideck-service-id")).toBeNull();
  });

  test("download and export keep the raw body and negotiate binary content", async () => {
    const { fetch, calls } = mockFetch(() => binary("PDF-BYTES", "application/pdf"));
    const client = new OrchidClient({ fetch });
    const download = await client.files.download("f1");
    expect(download.body).toBe("PDF-BYTES");
    expect(download.contentType).toBe("application/pdf");
    const exported = await client.files.export("f1", "pdf", { fields: "id" });
    expect(exported.body).toBe("PDF-BYTES");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/file-storage/files/f1/download");
    expect(calls[0]?.headers.get("Accept")).toBe("*/*");
    const exportUrl = new URL(calls[1]?.url ?? "");
    expect(exportUrl.pathname).toBe("/file-storage/files/f1/export");
    expect(exportUrl.searchParams.get("format")).toBe("pdf");
    expect(exportUrl.searchParams.get("fields")).toBe("id");
  });

  test("upload endpoints target the upload host and forward metadata", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "u1" } }));
    const client = new OrchidClient({ fetch });
    await client.files.upload("file-bytes", { name: "a.jpg", parent_folder_id: "root" });
    await client.uploadSessions.add({ name: "a.jpg", parent_folder_id: "root", size: 10 });
    await client.uploadSessions.uploadPart("s1", 0, "part-bytes", { digest: "sha=abc" });
    await client.uploadSessions.finish("s1", {}, { digest: "sha=xyz" });
    await client.uploadSessions.remove("s1");
    await client.uploadSessions.one("s1", { fields: "id" });
    const urls = calls.map((call) => new URL(call.url));
    expect(urls.map((url) => url.origin)).toEqual([
      "https://upload.apideck.com",
      "https://upload.apideck.com",
      "https://upload.apideck.com",
      "https://upload.apideck.com",
      "https://upload.apideck.com",
      "https://upload.apideck.com",
    ]);
    expect(urls[2]?.searchParams.get("part_number")).toBe("0");
    expect(calls[0]?.headers.get("x-apideck-metadata")).toBe(
      JSON.stringify({ name: "a.jpg", parent_folder_id: "root" })
    );
    expect(calls[2]?.headers.get("digest")).toBe("sha=abc");
    expect(calls[2]?.body).toBe("part-bytes");
    expect(calls[3]?.headers.get("digest")).toBe("sha=xyz");
    expect(calls[3]?.body).toBe("{}");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.drives.all()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.folders.one("f1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.sharedLinks.one("s1")).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.files.all()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, non-HTTP protocols and header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/file-storage/drives/{id}")).toThrow("Missing path parameter: id");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(injected.drives.all()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(33);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(33);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(33);
    expect(MCP_SERVER.name).toBe("apisguru-apis-apideck.com-file-storage-10.0.0-openapi");
    expect(MCP_SERVER.version).toBe("10.0.0");
  });

  test("a files list tool handler calls the SDK and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [{ id: "f1" }] }));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "k" }));
    const result = await server.callTool("files_all", { limit: 2, filter: { shared: true } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({
      status_code: 200,
      data: [{ id: "f1" }],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/file-storage/files");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("filter[shared]")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer k");
  });

  test("a write tool handler forwards the body and an unknown tool is an error", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "l1" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("shared_links_add", { body: { target_id: "t1" } });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ target_id: "t1" }));
    const unknown = await server.callTool("missing_tool", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("handler validation failures and API errors become isError results", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("drives_one", { id: "" });
    expect(invalid.isError).toBe(true);
    const failed = await server.callTool("drives_one", { id: "d1" });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("500");
  });
});
