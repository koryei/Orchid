import { describe, expect, test } from "bun:test";
import { type AccessTokenProvider } from "../src/auth";
import { DriveClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Seen {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recording(handler?: (call: number) => Response): { fetch: FetchLike; calls: Seen[] } {
  const calls: Seen[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler ? handler(calls.length) : new Response(JSON.stringify({ ok: true }));
  };
  return { fetch: fetchImpl, calls };
}

function tool(operationId: string) {
  const found = createMcpTools(createClient({ fetch: recording().fetch })).find(
    (entry) => entry.operationId === operationId
  );
  if (!found) {
    throw new Error(`tool missing: ${operationId}`);
  }
  return found;
}

describe("endpoint parity depth", () => {
  test("every endpoint has exactly one MCP tool with the same method and path", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("every tool name is unique and derived from its operation id", () => {
    const names = MCP_TOOLS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("drive_files_list");
    expect(names).toContain("drive_replies_update");
  });

  test("path parameters are required by every generated schema", () => {
    expect(tool("drive.replies.update").inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool("drive.replies.update").inputSchema.safeParse({ fileId: "f", commentId: "c" }).success
    ).toBe(false);
    expect(
      tool("drive.replies.update").inputSchema.safeParse({ fileId: "f", commentId: "c", replyId: "r" })
        .success
    ).toBe(true);
  });

  test("required query parameters are enforced while optional ones stay optional", () => {
    const exportTool = tool("drive.files.export");
    expect(exportTool.inputSchema.safeParse({ fileId: "f" }).success).toBe(false);
    expect(exportTool.inputSchema.safeParse({ fileId: "f", mimeType: "text/plain" }).success).toBe(true);

    const createDrive = tool("drive.drives.create");
    expect(createDrive.inputSchema.safeParse({}).success).toBe(false);
    expect(createDrive.inputSchema.safeParse({ requestId: "r-1" }).success).toBe(true);

    const listFiles = tool("drive.files.list");
    expect(listFiles.inputSchema.safeParse({}).success).toBe(true);
  });

  test("boolean and integer query parameters keep their wire types", () => {
    const listFiles = tool("drive.files.list");
    expect(listFiles.inputSchema.safeParse({ supportsAllDrives: "true" }).success).toBe(false);
    expect(listFiles.inputSchema.safeParse({ supportsAllDrives: true }).success).toBe(true);
    expect(listFiles.inputSchema.safeParse({ pageSize: 10.5 }).success).toBe(false);
    expect(listFiles.inputSchema.safeParse({ pageSize: 10 }).success).toBe(true);
  });
});

describe("request depth", () => {
  test("rejects unsupported HTTP methods", async () => {
    const client = createClient({ fetch: recording().fetch });
    await expect(client.request("TRACE", "/files")).rejects.toThrow("Unsupported HTTP method");
  });

  test("empty 204 responses resolve to undefined", async () => {
    const client = createClient({
      fetch: recording(() => new Response(null, { status: 204 })).fetch,
    });
    await expect(client.filesEmptyTrash()).resolves.toBeUndefined();
  });

  test("multiple path placeholders are all substituted and encoded", async () => {
    const { fetch, calls } = recording();
    const client = new DriveClient({ fetch });
    await client.permissionsGet({ fileId: "f 1", permissionId: "p/2" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/drive/v3/files/f%201/permissions/p%2F2");
  });

  test("write operations carry the JSON body and the DELETE verb", async () => {
    const { fetch, calls } = recording();
    const client = createClient({ fetch });
    await client.teamdrivesUpdate({ teamDriveId: "td1", useDomainAdminAccess: true, body: { name: "n" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.searchParams.get("useDomainAdminAccess")).toBe("true");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "n" }));

    await client.filesDelete({ fileId: "f1", supportsAllDrives: true });
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.body).toBeUndefined();
  });

  test("token provider supplies the bearer token and is invalidated on 401", async () => {
    let invalidated = 0;
    const provider: AccessTokenProvider = {
      getToken: async () => "provider-token",
      invalidate: () => {
        invalidated += 1;
      },
    };
    const { fetch, calls } = recording(
      () => new Response(JSON.stringify({ error: "nope" }), { status: 401 })
    );
    const client = new DriveClient({ fetch, tokenProvider: provider, maxRetries: 0 });
    await expect(client.drivesList()).rejects.toThrow("HTTP 401");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer provider-token");
    expect(invalidated).toBe(1);
  });

  test("network failures are retried and then surfaced", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("socket hang up");
    };
    const client = new DriveClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.aboutGet()).rejects.toThrow("socket hang up");
    expect(attempts).toBe(3);
  });

  test("base URL override stays same-origin for every request", async () => {
    const { fetch, calls } = recording();
    const client = createClient({ fetch, baseUrl: "https://drive.example.test/drive/v3/" });
    await client.aboutGet();
    expect(calls[0]?.url.origin).toBe("https://drive.example.test");
    expect(calls[0]?.url.pathname).toBe("/drive/v3/about");
  });
});
