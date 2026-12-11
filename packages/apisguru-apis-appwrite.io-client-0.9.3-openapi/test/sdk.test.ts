import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { AppwriteApiError, AppwriteClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AppwriteClient {
  return new AppwriteClient({
    baseUrl: "https://appwrite.io/v1",
    projectId: "project-1",
    jwt: "test-jwt",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const USER = {
  $id: "user-1",
  name: "John Doe",
  registration: 1592981250,
  status: 1,
  passwordUpdate: 1592981250,
  email: "john@appwrite.io",
  emailVerification: true,
  prefs: { theme: "pink" },
};

describe("AppwriteClient", () => {
  test("accountGet issues an authenticated GET and returns the user", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, USER));
    const client = makeClient(fetch);
    const user = await client.accountGet();
    expect(user.email).toBe("john@appwrite.io");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/account");
    expect(calls[0]?.headers.get("X-Appwrite-JWT")).toBe("test-jwt");
    expect(calls[0]?.headers.get("X-Appwrite-Project")).toBe("project-1");
  });

  test("accountCreate sends a JSON body without the optional name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, USER));
    const client = makeClient(fetch);
    const user = await client.accountCreate({ email: "john@appwrite.io", password: "secret12" });
    expect(user.$id).toBe("user-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ email: "john@appwrite.io", password: "secret12" });
  });

  test("accountDelete accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.accountDelete()).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/account");
  });

  test("accountGetSession interpolates the sessionId path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { $id: "session-1", current: true }));
    const client = makeClient(fetch);
    const session = await client.accountGetSession("current");
    expect(session.current).toBe(true);
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/account/sessions/current");
  });

  test("accountCreateOAuth2Session encodes the provider and repeats array scopes", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.accountCreateOAuth2Session("github", {
      success: "https://example.com/ok",
      scopes: ["repo", "user"],
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/account/sessions/oauth2/github");
    expect(url.searchParams.get("success")).toBe("https://example.com/ok");
    expect(url.searchParams.getAll("scopes")).toEqual(["repo", "user"]);
  });

  test("databaseListDocuments forwards array filters and pagination", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sum: 1, documents: [] }));
    const client = makeClient(fetch);
    const list = await client.databaseListDocuments("movies", {
      filters: ["name=John Doe", "category.$id>=5bed2d152c362"],
      limit: 10,
      orderType: "DESC",
      offset: undefined,
    });
    expect(list.sum).toBe(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/database/collections/movies/documents");
    expect(url.searchParams.getAll("filters")).toHaveLength(2);
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("orderType")).toBe("DESC");
    expect(url.searchParams.has("offset")).toBe(false);
  });

  test("databaseUpdateDocument patches a nested document path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { $id: "doc-1", $collection: "movies" }));
    const client = makeClient(fetch);
    const doc = await client.databaseUpdateDocument("movies", "doc-1", { data: { title: "Heat" } });
    expect(doc.$id).toBe("doc-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/database/collections/movies/documents/doc-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ data: { title: "Heat" } });
  });

  test("storageCreateFile submits a multipart form with permission arrays", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { $id: "file-1", name: "Pink.png" }));
    const client = makeClient(fetch);
    await client.storageCreateFile({
      file: new Blob(["hello"], { type: "text/plain" }),
      read: ["user:1"],
      write: ["user:1", "role:all"],
    });
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/storage/files");
    const form = calls[0]?.body;
    expect(form instanceof FormData).toBe(true);
    expect((form as FormData).getAll("read[]")).toEqual(["user:1"]);
    expect((form as FormData).getAll("write[]")).toEqual(["user:1", "role:all"]);
  });

  test("storageGetFilePreview forwards every preview option", async () => {
    const { fetch, calls } = mockTransport(() => new Response("binary", { status: 200 }));
    const client = makeClient(fetch);
    await client.storageGetFilePreview("file-1", { width: 200, gravity: "top-left", output: "jpg", opacity: 0.5 });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/storage/files/file-1/preview");
    expect(url.searchParams.get("width")).toBe("200");
    expect(url.searchParams.get("gravity")).toBe("top-left");
    expect(url.searchParams.get("output")).toBe("jpg");
    expect(url.searchParams.get("opacity")).toBe("0.5");
  });

  test("teamsUpdateMembershipStatus patches the status sub-resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { $id: "member-1", confirm: true }));
    const client = makeClient(fetch);
    const membership = await client.teamsUpdateMembershipStatus("team-1", "member-1", {
      userId: "user-1",
      secret: "shh",
    });
    expect(membership.confirm).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/teams/team-1/memberships/member-1/status");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { sum: 0, teams: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const teams = await client.teamsList();
    expect(teams.sum).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { jwt: "issued" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const jwt = await client.accountCreateJWT();
    expect(jwt.jwt).toBe("issued");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AppwriteApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { message: "Document not found", code: "404", version: "0.9.3" })
    );
    const client = makeClient(fetch);
    const err = await client.databaseGetDocument("movies", "doc-1").catch((caught: unknown) => caught);
    expect(err instanceof AppwriteApiError).toBe(true);
    const apiError = err as AppwriteApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Document not found");
  });

  test("refreshes the JWT through getJwt for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AppwriteClient({
      fetch,
      projectId: "project-1",
      maxRetries: 0,
      getJwt: () => {
        counter += 1;
        return `jwt-${counter}`;
      },
    });
    await client.accountGetPrefs();
    await client.accountGetPrefs();
    expect(calls[0]?.headers.get("X-Appwrite-JWT")).toBe("jwt-1");
    expect(calls[1]?.headers.get("X-Appwrite-JWT")).toBe("jwt-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://appwrite.io/v1", "/teams/{teamId}", { teamId: "team 1" }, { limit: 10, search: undefined });
    expect(url).toBe("https://appwrite.io/v1/teams/team%201?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://appwrite.io/v1", "/teams/{teamId}", { teamId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/locale")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://appwrite.io/v1", "/teams/{teamId}/memberships")).toThrow(
      "Missing required path parameter: teamId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://appwrite.io/v1", "/locale", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("rejects header values containing CR or LF", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new AppwriteClient({ fetch, projectId: "bad\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.localeGet()).rejects.toThrow("CR or LF");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("account_get handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, USER));
    const client = makeClient(fetch);
    const result = await callMcpTool("account_get", {}, client);
    expect(result).toEqual(USER);
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/account");
  });

  test("database_create_document handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { $id: "doc-1", $collection: "movies" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "database_create_document",
      { collectionId: "movies", data: { title: "Heat" }, read: ["user:1"] },
      client
    );
    expect(result).toEqual({ $id: "doc-1", $collection: "movies" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ data: { title: "Heat" }, read: ["user:1"] });
  });

  test("avatars_get_qr handler forwards the encoded text and options", async () => {
    const { fetch, calls } = mockTransport(() => new Response("png", { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("avatars_get_qr", { text: "hello", size: 200, download: true }, client);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/avatars/qr");
    expect(url.searchParams.get("text")).toBe("hello");
    expect(url.searchParams.get("size")).toBe("200");
    expect(url.searchParams.get("download")).toBe("true");
  });

  test("teams_update_membership_status handler interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { $id: "member-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "teams_update_membership_status",
      { teamId: "team-1", membershipId: "member-1", userId: "user-1", secret: "shh" },
      client
    );
    expect(result).toEqual({ $id: "member-1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://appwrite.io/v1/teams/team-1/memberships/member-1/status");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("account_get_session");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ sessionId: "current", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ sessionId: "current" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("account_create_o_auth2_session rejects a non-alphanumeric provider", () => {
    const tool = MCP_TOOLS_BY_NAME.get("account_create_o_auth2_session");
    expect(tool?.inputSchema.safeParse({ provider: "../evil" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ provider: "github" }).success).toBe(true);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-appwrite.io-client-0.9.3-openapi", "test"))).toBe(true);
  });
});
