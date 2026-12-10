import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OsLoginClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ImportSshPublicKeyResponse,
  type LoginProfile,
  type SshPublicKey,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://oslogin.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every specification operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1alpha/{name}",
      "GET /v1alpha/{name}",
      "PATCH /v1alpha/{name}",
      "GET /v1alpha/{name}/loginProfile",
      "POST /v1alpha/{parent}/sshPublicKeys",
      "POST /v1alpha/{parent}:importSshPublicKey",
      "POST /v1alpha/{parent}:signSshPublicKey",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(7);
  });

  test("declares query parameters and bodies for the right operations", () => {
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("oslogin.users.getLoginProfile")?.query).toEqual([
      "operatingSystemType",
      "projectId",
      "systemId",
      "view",
    ]);
    expect(byId.get("oslogin.users.importSshPublicKey")?.query).toEqual(["projectId", "regions", "view"]);
    expect(byId.get("oslogin.users.sshPublicKeys.get")?.body).toBeUndefined();
    expect(byId.get("oslogin.users.projects.zones.signSshPublicKey")?.body).toBe(true);
  });
});

describe("OsLoginClient", () => {
  test("getLoginProfile calls the typed endpoint with query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "users/demo", posixAccounts: [{ username: "demo" }] })
    );
    const client = new OsLoginClient({ fetch });
    const profile = await client.getLoginProfile("users/demo", {
      operatingSystemType: "LINUX",
      projectId: "proj-1",
      view: "SECURITY_KEY",
    });
    expect(profile.name).toBe("users/demo");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1alpha/users/demo/loginProfile");
    expect(url.searchParams.get("operatingSystemType")).toBe("LINUX");
    expect(url.searchParams.get("projectId")).toBe("proj-1");
    expect(url.searchParams.get("view")).toBe("SECURITY_KEY");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("multi-segment resource names are preserved and encoded per segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "users/a@example.com/sshPublicKeys/b" }));
    const client = createClient({ fetch });
    await client.getSshPublicKey("users/a@example.com/sshPublicKeys/7d3f");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1alpha/users/a%40example.com/sshPublicKeys/7d3f"
    );
  });

  test("call() forwards query parameters, arrays and JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ details: "ok" }));
    const client = new OsLoginClient({ fetch, accessToken: "test-token" });
    await client.call<ImportSshPublicKeyResponse>("oslogin.users.importSshPublicKey", {
      path: { parent: "users/demo" },
      query: { projectId: "p1", regions: ["us-east1", "europe-west1"], view: undefined },
      body: { key: "ssh-rsa AAAA" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/users/demo:importSshPublicKey");
    expect(url.searchParams.getAll("regions")).toEqual(["us-east1", "europe-west1"]);
    expect(url.searchParams.has("view")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ key: "ssh-rsa AAAA" });
  });

  test("typed key methods hit create, patch, delete and sign endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":signSshPublicKey")) {
        return json({ signedSshPublicKey: "ssh-rsa SIGNED" });
      }
      if (url.pathname.endsWith("/sshPublicKeys")) {
        return json({ name: "users/demo/sshPublicKeys/abc", key: "ssh-rsa NEW" });
      }
      if (url.searchParams.has("operatingSystemType")) {
        return json({});
      }
      return json({ name: "users/demo/sshPublicKeys/abc", key: "ssh-rsa PATCHED" });
    });
    const client = new OsLoginClient({ fetch });
    const created: SshPublicKey = await client.createSshPublicKey("users/demo", { key: "ssh-rsa NEW" });
    expect(created.key).toBe("ssh-rsa NEW");
    const patched = await client.patchSshPublicKey(
      "users/demo/sshPublicKeys/abc",
      { key: "ssh-rsa PATCHED" },
      { updateMask: "key" }
    );
    expect(patched.key).toBe("ssh-rsa PATCHED");
    const deleted = await client.deleteSshPublicKey("users/demo/sshPublicKeys/abc", {
      operatingSystemType: "WINDOWS",
    });
    expect(deleted).toEqual({});
    const signed = await client.signSshPublicKey("users/demo/projects/p/zones/z", { sshPublicKey: "ssh-rsa A" });
    expect(signed.signedSshPublicKey).toBe("ssh-rsa SIGNED");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH", "DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("updateMask")).toBe("key");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("operatingSystemType")).toBe("WINDOWS");
  });

  test("rejects path traversal, empty segments and unknown operations", async () => {
    const client = new OsLoginClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getSshPublicKey("users/../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSshPublicKey("users//key")).rejects.toThrow("Empty path segment");
    await expect(client.getSshPublicKey("users/a\r\nX: 1")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("oslogin.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha/{name}/loginProfile", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps foreign base paths", () => {
    expect(() => new OsLoginClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha/x")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new OsLoginClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha/x").toString()
    ).toBe("https://example.test/api/v1alpha/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ name: "users/demo" })
    );
    const client = new OsLoginClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLoginProfile("users/demo")).resolves.toEqual({ name: "users/demo" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OsLoginClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLoginProfile("users/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new OsLoginClient({ fetch, maxRetries: 3 });
    await expect(client.getSshPublicKey("users/demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OsLoginClient({ fetch, maxRetries: 0 });
    await expect(client.getSshPublicKey("users/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OsLoginClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).getSshPublicKey("users/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new OsLoginClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getSshPublicKey("users/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OsLoginClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSshPublicKey("users/demo", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one strict tool per endpoint with executable handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const loginTool = MCP_TOOLS.find((tool) => tool.operationId === "oslogin.users.getLoginProfile");
    expect(loginTool?.inputSchema.safeParse({ path: { name: "users/demo" } }).success).toBe(true);
    expect(loginTool?.inputSchema.safeParse({}).success).toBe(false);
    expect(loginTool?.inputSchema.safeParse({ path: { name: "users/demo", extra: 1 } }).success).toBe(false);
    expect(loginTool?.inputSchema.safeParse({ path: { name: "users/../x" } }).success).toBe(false);
    expect(toolNameFor("oslogin.users.sshPublicKeys.get")).toBe("users_ssh_public_keys_get");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "users/demo", securityKeys: [] }));
    const tools = createMcpTools(new OsLoginClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "oslogin.users.getLoginProfile");
    if (!tool) {
      throw new Error("getLoginProfile tool missing");
    }
    const result = await tool.handler({ path: { name: "users/demo" }, query: { view: "BASIC" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}") as LoginProfile).toEqual({
      name: "users/demo",
      securityKeys: [],
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/users/demo/loginProfile");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OsLoginClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("oslogin.users.sshPublicKeys.get");
    const invalid = await server.callTool(name, { path: { name: "users/../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "users/demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OsLoginClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-oslogin-v1alpha-openapi");
    expect(server.version).toBe("v1alpha");
  });
});
