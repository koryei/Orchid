import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HubSpotFilesClient,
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

const sampleFile = {
  id: "12345",
  name: "logo.png",
  path: "/brand/logos/logo.png",
  access: "PUBLIC_INDEXABLE",
  archived: false,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-02T00:00:00.000Z",
  size: 2048,
  type: "IMG",
  extension: "png",
};

const sampleFolder = {
  id: "777",
  name: "logos",
  path: "/brand/logos",
  archived: false,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-02T00:00:00.000Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /files/v3/files",
      "POST /files/v3/files/import-from-url/async",
      "GET /files/v3/files/import-from-url/async/tasks/{taskId}/status",
      "GET /files/v3/files/search",
      "GET /files/v3/files/stat/{path}",
      "DELETE /files/v3/files/{fileId}",
      "GET /files/v3/files/{fileId}",
      "PATCH /files/v3/files/{fileId}",
      "PUT /files/v3/files/{fileId}",
      "DELETE /files/v3/files/{fileId}/gdpr-delete",
      "GET /files/v3/files/{fileId}/signed-url",
      "POST /files/v3/folders",
      "GET /files/v3/folders/search",
      "POST /files/v3/folders/update/async",
      "GET /files/v3/folders/update/async/tasks/{taskId}/status",
      "DELETE /files/v3/folders/{folderId}",
      "GET /files/v3/folders/{folderId}",
      "DELETE /files/v3/folders/{folderPath}",
      "GET /files/v3/folders/{folderPath}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("HubSpotFilesClient", () => {
  test("getFileById addresses the file path, sends auth and properties", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFile));
    const client = new HubSpotFilesClient({
      fetch,
      apiKey: "private-key",
      accessToken: "oauth-token",
    });
    const file = await client.getFileById("12345", { properties: ["name", "path"] });
    expect(file.name).toBe("logo.png");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.hubapi.com");
    expect(url.pathname).toBe("/files/v3/files/12345");
    expect(url.searchParams.getAll("properties")).toEqual(["name", "path"]);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("private-app-legacy")).toBe("private-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchFiles serializes scalar and array query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [sampleFile], paging: {} }));
    const client = createClient({ fetch });
    const result = await client.searchFiles({
      name: "logo",
      limit: 10,
      sort: ["name", "-createdAt"],
      isUsableInContent: true,
      extension: "",
    });
    expect(result.results).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/files/v3/files/search");
    expect(url.searchParams.get("name")).toBe("logo");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.getAll("sort")).toEqual(["name", "-createdAt"]);
    expect(url.searchParams.get("isUsableInContent")).toBe("true");
    expect(url.searchParams.has("extension")).toBe(false);
  });

  test("createFolder posts JSON and rejects conflicting parents", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFolder, 201));
    const client = new HubSpotFilesClient({ fetch });
    const folder = await client.createFolder({ name: "logos", parentPath: "/brand" });
    expect(folder.id).toBe("777");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "logos", parentPath: "/brand" });
    await expect(
      client.createFolder({ name: "x", parentPath: "/brand", parentFolderId: "1" })
    ).rejects.toThrow("cannot be set at the same time");
    await expect(client.createFolder({ name: "   " })).rejects.toThrow("must not be empty");
  });

  test("uploadFile sends multipart form data with the file fields", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFile, 201));
    const client = new HubSpotFilesClient({ fetch });
    const file = await client.uploadFile({
      file: new Blob(["hello"], { type: "text/plain" }),
      fileName: "hello.txt",
      folderPath: "/docs",
    });
    expect(file.id).toBe("12345");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/files/v3/files");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("fileName")).toBe("hello.txt");
    expect(form.get("folderPath")).toBe("/docs");
    expect(form.get("file") instanceof Blob).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("archiveFile accepts an empty 204 body and validates numeric ids", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new HubSpotFilesClient({ fetch });
    await expect(client.archiveFile("42")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/files/v3/files/42");
    await expect(client.archiveFile("not-an-id")).rejects.toThrow("Invalid fileId");
  });

  test("folder path operations keep slashes and reject traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFolder));
    const client = new HubSpotFilesClient({ fetch });
    const folder = await client.getFolderByPath("/brand/logos");
    expect(folder.path).toBe("/brand/logos");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/files/v3/folders/brand/logos");
    await expect(client.archiveFolderByPath("/brand/../secrets")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getMetadataByPath("")).rejects.toThrow("Empty path parameter");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ results: [], paging: {} })
    );
    const client = new HubSpotFilesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchFolders()).resolves.toEqual({ results: [], paging: {} });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError without retrying client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ category: "OBJECT_NOT_FOUND" }, 404));
    const client = new HubSpotFilesClient({ fetch, maxRetries: 3 });
    const error = await client.getFolderById("9").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ category: "OBJECT_NOT_FOUND" });
    }
    expect(calls).toHaveLength(1);
  });

  test("importFromUrl validates the URL and posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "task-1", links: { status: "https://api.hubapi.com/status" } }, 202)
    );
    const client = new HubSpotFilesClient({ fetch });
    const locator = await client.importFromUrl({
      access: "PRIVATE",
      url: "https://example.com/asset.png",
      overwrite: true,
    });
    expect(locator.id).toBe("task-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      access: "PRIVATE",
      url: "https://example.com/asset.png",
      overwrite: true,
    });
    await expect(client.importFromUrl({ access: "PRIVATE", url: "ftp://nope" })).rejects.toThrow(
      "Invalid import URL"
    );
  });

  test("getSignedUrl forwards the optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        url: "https://signed.example/logo.png",
        expiresAt: "2024-01-01T01:00:00.000Z",
        name: "logo.png",
        extension: "png",
        size: 10,
        type: "IMG",
      })
    );
    const client = new HubSpotFilesClient({ fetch });
    const signed = await client.getSignedUrl("12345", { size: "thumb", upscale: true });
    expect(signed.url).toBe("https://signed.example/logo.png");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/files/v3/files/12345/signed-url");
    expect(url.searchParams.get("size")).toBe("thumb");
    expect(url.searchParams.get("upscale")).toBe("true");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const client = new HubSpotFilesClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.searchFiles()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(() => new HubSpotFilesClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new HubSpotFilesClient().buildUrl("/files/v3/files/{fileId}")).toThrow(
      "Missing required path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_file_by_id handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFile));
    const tools = createMcpTools(new HubSpotFilesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_file_by_id");
    if (!tool) {
      throw new Error("get_file_by_id tool missing");
    }
    const result = await tool.handler({ fileId: "12345" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("logo.png");
    expect(calls).toHaveLength(1);
  });

    test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new HubSpotFilesClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_folder_by_path", { folderPath: "../etc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_folder_by_path", { folderPath: "/brand" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("archive_file and create_folder handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/folders") ? json(sampleFolder, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new HubSpotFilesClient({ fetch }));
    const created = await server.callTool("create_folder", { name: "logos" });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").id).toBe("777");
    const archived = await server.callTool("archive_file", { fileId: "42" });
    expect(archived.content[0]?.text).toBe("{\"archived\":\"42\"}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new HubSpotFilesClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-hubapi.com-files-v3-openapi");
    expect(server.version).toBe("v3");
  });
});
