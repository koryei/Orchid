import { describe, expect, it } from "bun:test";
import {
  ApiError,
  ConnectClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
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

const vaultId = "hfnjvi6aymbsnfc2xeeoheizda";
const itemId = "6r65pjq33banznomn7q22sj44e";

const vault = { id: vaultId, name: "Development", items: 3, type: "USER_CREATED" };
const fullItem = {
  id: itemId,
  title: "Database",
  category: "LOGIN",
  vault: { id: vaultId },
  fields: [{ id: "username", type: "STRING", value: "admin" }],
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /activity",
      "GET /health",
      "GET /heartbeat",
      "GET /metrics",
      "GET /vaults",
      "GET /vaults/{vaultUuid}",
      "GET /vaults/{vaultUuid}/items",
      "POST /vaults/{vaultUuid}/items",
      "DELETE /vaults/{vaultUuid}/items/{itemUuid}",
      "GET /vaults/{vaultUuid}/items/{itemUuid}",
      "PATCH /vaults/{vaultUuid}/items/{itemUuid}",
      "PUT /vaults/{vaultUuid}/items/{itemUuid}",
      "GET /vaults/{vaultUuid}/items/{itemUuid}/files",
      "GET /vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}",
      "GET /vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}/content",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("ConnectClient", () => {
  it("lists vaults with a SCIM filter and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse([vault]));
    const client = createClient({ baseUrl: "http://connect.example.test:8080", token: "connect-jwt", fetch });

    const vaults = await client.getVaults({ filter: 'name eq "Development"' });

    expect(vaults).toHaveLength(1);
    expect(vaults[0]?.name).toBe("Development");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "http://connect.example.test:8080/vaults?filter=name+eq+%22Development%22",
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer connect-jwt");
  });

  it("interpolates and encodes path parameters for a single vault", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(vault));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const result = await client.getVaultById(vaultId);

    expect(result.id).toBe(vaultId);
    expect(calls[0]?.url).toBe(`http://connect.example.test/vaults/${vaultId}`);
  });

  it("creates an item with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(fullItem));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const created = await client.createVaultItem(vaultId, {
      category: "LOGIN",
      vault: { id: vaultId },
      title: "Database",
    });

    expect(created.id).toBe(itemId);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`http://connect.example.test/vaults/${vaultId}/items`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      category: "LOGIN",
      vault: { id: vaultId },
      title: "Database",
    });
  });

  it("patches an item with an RFC6902 document", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ ...fullItem, title: "Renamed" }));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const patched = await client.patchVaultItem(vaultId, itemId, [
      { op: "replace", path: "/title", value: "Renamed" },
    ]);

    expect(patched.title).toBe("Renamed");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([
      { op: "replace", path: "/title", value: "Renamed" },
    ]);
  });

  it("deletes an item and resolves on the 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const result = await client.deleteVaultItem(vaultId, itemId);

    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`http://connect.example.test/vaults/${vaultId}/items/${itemId}`);
  });

  it("downloads raw file content as bytes", async () => {
    const payload = new Uint8Array([104, 101, 108, 108, 111]);
    const { fetch, calls } = mockFetch(
      () =>
        new Response(payload, {
          status: 200,
          headers: { "Content-Type": "application/octet-stream", "Content-Disposition": 'attachment; filename="a.txt"' },
        }),
    );
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const raw = await client.downloadFileById(vaultId, itemId, "file-1");

    expect(raw.status).toBe(200);
    expect(raw.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(new TextDecoder().decode(new Uint8Array(raw.content))).toBe("hello");
    expect(calls[0]?.url).toBe(
      `http://connect.example.test/vaults/${vaultId}/items/${itemId}/files/file-1/content`,
    );
  });

  it("returns plain text for heartbeat and metrics", async () => {
    const { fetch } = mockFetch((req) =>
      req.url.endsWith("/heartbeat")
        ? new Response(".", { status: 200, headers: { "Content-Type": "text/plain" } })
        : new Response("# HELP go_gc_duration_seconds\n", { status: 200, headers: { "Content-Type": "text/plain" } }),
    );
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    expect(await client.getHeartbeat()).toBe(".");
    expect(await client.getPrometheusMetrics()).toContain("go_gc_duration_seconds");
  });

  it("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ message: "unavailable", status: 503 }), { status: 503 })
        : jsonResponse([vault]),
    );
    const client = createClient({ baseUrl: "http://connect.example.test", fetch, baseDelayMs: 1 });

    const vaults = await client.getVaults();

    expect(vaults).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse(fullItem),
    );
    const client = createClient({ baseUrl: "http://connect.example.test", fetch, baseDelayMs: 1 });

    const item = await client.getVaultItemById(vaultId, itemId);

    expect(item.id).toBe(itemId);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ message: "Invalid token signature", status: 401 }), { status: 401 }),
    );
    const client = createClient({ baseUrl: "http://connect.example.test", fetch, baseDelayMs: 1 });

    const error = await client.getVaults().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("Invalid token signature");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new ConnectClient({
      baseUrl: "http://connect.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.getServerHealth().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs and path parameters", async () => {
    const ssrf = createClient({ baseUrl: "ftp://connect.example.test" });
    const ssrfError = await ssrf.getVaults().catch((err: unknown) => err);
    expect((ssrfError as Error).message).toContain("Unsupported protocol");

    const traversal = createClient({ baseUrl: "http://connect.example.test" });
    const traversalError = await traversal.getVaultById("../secrets").catch((err: unknown) => err);
    expect((traversalError as Error).message).toContain("Unsafe path parameter");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and an executable handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(vault));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("get_vault_by_id", { vaultUuid: vaultId });

    expect(result).toEqual(vault);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`http://connect.example.test/vaults/${vaultId}`);
  });

  it("encodes downloaded file content as base64 through the MCP tool", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([104, 105]), { status: 200 }));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const result = (await callTool(client, "download_file_by_id", {
      vaultUuid: vaultId,
      itemUuid: itemId,
      fileUuid: "file-1",
    })) as { size: number; contentBase64: string };

    expect(result.size).toBe(2);
    expect(result.contentBase64).toBe("aGk=");
  });

  it("deletes an item through the MCP tool", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const result = await callTool(client, "delete_vault_item", { vaultUuid: vaultId, itemUuid: itemId });

    expect(result).toEqual({ deleted: true });
    expect(calls[0]?.method).toBe("DELETE");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "http://connect.example.test", fetch });

    const error = await callTool(client, "get_api_activity", { limit: 5000 }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "http://connect.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
