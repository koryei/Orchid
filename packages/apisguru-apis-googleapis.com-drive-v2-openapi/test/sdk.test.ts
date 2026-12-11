import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  fillPath,
  pathParams,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let retryHits = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });

      if (url.pathname === "/drive/v2/files/retry-me") {
        retryHits += 1;
        if (retryHits === 1) {
          return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
        }
      }
      if (url.pathname === "/drive/v2/broken") {
        return new Response("nope", { status: 404 });
      }
      if (url.pathname === "/drive/v2/files/malformed") {
        return new Response("{not json", { status: 200 });
      }
      return Response.json({
        ok: true,
        kind: "drive#file",
        method: request.method,
        path: url.pathname,
        search: url.search,
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/drive/v2`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, accessToken: "test-token", baseDelayMs: 1, maxRetries: 2 });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS covers every operation of the table exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    const keys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /files/{fileId}")).toBe(true);
    expect(keys.has("POST /changes/watch")).toBe(true);
    expect(keys.has("PUT /teamdrives/{teamDriveId}")).toBe(true);
  });

  test("pathParams extracts template placeholders and fillPath encodes them", () => {
    expect(pathParams("/files/{fileId}/comments/{commentId}")).toEqual(["fileId", "commentId"]);
    expect(fillPath("/files/{fileId}", { fileId: "a b/c" })).toBe("/files/a%20b%2Fc");
    expect(() => fillPath("/files/{fileId}", {})).toThrow("Missing path parameter");
  });
});

describe("SDK client", () => {
  test("GET /files sends the bearer token and query parameters", async () => {
    const client = makeClient();
    const result = await client.call<{ ok: boolean; search: string }>("GET", "/files", {
      query: { maxResults: 5, q: "trashed=false", fields: "id,title" },
    });
    expect(result.ok).toBe(true);
    expect(result.search).toContain("maxResults=5");
    expect(result.search).toContain("q=trashed%3Dfalse");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/drive/v2/files");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("path parameters are substituted before the request is sent", async () => {
    const client = makeClient();
    const result = await client.call<{ path: string }>("GET", "/files/{fileId}/comments/{commentId}", {
      path: { fileId: "file-1", commentId: "comment-2" },
    });
    expect(result.path).toBe("/drive/v2/files/file-1/comments/comment-2");
  });

  test("POST bodies are serialized as JSON and sent with the right content type", async () => {
    const client = makeClient();
    await client.call("POST", "/files/{fileId}/comments", {
      path: { fileId: "file-1" },
      body: { content: "hello" },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe('{"content":"hello"}');
  });

  test("callOperation resolves an operationId from the table", async () => {
    const client = makeClient();
    await client.callOperation("drive.drives.get", { path: { driveId: "drive-9" } });
    expect(recorded[recorded.length - 1]?.path).toBe("/drive/v2/drives/drive-9");
    await expect(client.callOperation("drive.missing.op")).rejects.toThrow("Unknown operationId");
  });

  test("503 responses are retried and then succeed", async () => {
    const client = makeClient();
    const before = retryHits;
    const result = await client.call<{ ok: boolean }>("GET", "/files/{fileId}", {
      path: { fileId: "retry-me" },
    });
    expect(result.ok).toBe(true);
    expect(retryHits).toBe(before + 2);
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const client = makeClient();
    const failure = client.call("GET", "/broken");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await failure.catch((error: ApiError) => {
      expect(error.status).toBe(404);
    });
  });

  test("malformed JSON on a 2xx response raises ApiError", async () => {
    const client = makeClient();
    await expect(
      client.call("GET", "/files/{fileId}", { path: { fileId: "malformed" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("unsupported base URL protocols are rejected", () => {
    const client = new OrchidClient({ baseUrl: "ftp://files.example.com/drive/v2" });
    expect(() => client.buildUrl("/files")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes one strict schema and one handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "drive.files.get");
    expect(tool?.name).toBe("drive_files_get");
    const parsed = tool?.inputSchema.safeParse({ fileId: "abc", query: { fields: "id" } });
    expect(parsed?.success).toBe(true);
    const rejected = tool?.inputSchema.safeParse({ unknownField: 1 });
    expect(rejected?.success).toBe(false);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("tool handlers call the SDK and return text content", async () => {
    const server2 = createMcpServer(makeClient());
    const result = await server2.callTool("drive_about_get", { query: { prettyPrint: true } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.path).toBe("/drive/v2/about");
    expect(payload.search).toContain("prettyPrint=true");
  });

  test("tool handlers report validation and transport errors as isError results", async () => {
    const server2 = createMcpServer(makeClient());
    const invalid = await server2.callTool("drive_files_get", {});
    expect(invalid.isError).toBe(true);
    const transport = await server2.callTool("drive_nope", {});
    expect(transport.isError).toBe(true);
    const missingPath = await server2.callTool("drive_permissions_get_id_for_email", {});
    expect(missingPath.isError).toBe(true);
  });
});
