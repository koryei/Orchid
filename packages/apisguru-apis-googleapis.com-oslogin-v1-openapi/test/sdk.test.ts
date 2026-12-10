import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OsLoginClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoginProfile,
  type SshPublicKey,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const sampleKey: SshPublicKey = {
  name: "users/me/sshPublicKeys/abc123",
  key: "ssh-rsa AAAA test@example",
  fingerprint: "abc123",
  expirationTimeUsec: "1700000000000000",
};

const sampleProfile: LoginProfile = {
  name: "users/me",
  posixAccounts: [
    {
      accountId: "1",
      username: "user",
      uid: "1000",
      gid: "1000",
      homeDirectory: "/home/user",
      shell: "/bin/bash",
      primary: true,
      operatingSystemType: "LINUX",
    },
  ],
  sshPublicKeys: { abc123: sampleKey },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/loginProfile",
      "POST /v1/{parent}/sshPublicKeys",
      "POST /v1/{parent}:importSshPublicKey",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("oslogin.users."))).toBe(true);
  });
});

describe("OsLoginClient", () => {
  test("getLoginProfile hits the loginProfile path with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProfile));
    const client = new OsLoginClient({ fetch });
    const profile = await client.getLoginProfile("users/me", { projectId: "demo", systemId: "sys" });
    expect(profile.name).toBe("users/me");
    expect(profile.posixAccounts?.[0]?.username).toBe("user");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://oslogin.googleapis.com");
    expect(url.pathname).toBe("/v1/users/me/loginProfile");
    expect(url.searchParams.get("projectId")).toBe("demo");
    expect(url.searchParams.get("systemId")).toBe("sys");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSshPublicKey and deleteSshPublicKey share /v1/{name}", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json({}) : json(sampleKey)
    );
    const client = createClient({ fetch });
    const key = await client.getSshPublicKey("users/me/sshPublicKeys/abc123");
    expect(key.fingerprint).toBe("abc123");
    const empty = await client.deleteSshPublicKey("users/me/sshPublicKeys/abc123");
    expect(empty).toEqual({});
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/users/me/sshPublicKeys/abc123",
      "DELETE /v1/users/me/sshPublicKeys/abc123",
    ]);
  });

  test("patchSshPublicKey sends the JSON body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const client = new OsLoginClient({ fetch, baseUrl: "https://example.test/oslogin/" });
    await client.patchSshPublicKey(
      "users/me/sshPublicKeys/abc123",
      { key: "ssh-rsa AAAA new" },
      { updateMask: "key" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/oslogin/v1/users/me/sshPublicKeys/abc123");
    expect(url.searchParams.get("updateMask")).toBe("key");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ key: "ssh-rsa AAAA new" });
  });

  test("createSshPublicKey posts to /v1/{parent}/sshPublicKeys", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const client = new OsLoginClient({ fetch });
    const created = await client.createSshPublicKey("users/me", {
      key: "ssh-rsa AAAA test@example",
    });
    expect(created.name).toBe("users/me/sshPublicKeys/abc123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/users/me/sshPublicKeys");
    expect(calls[0]?.method).toBe("POST");
  });

  test("importSshPublicKey repeats array query values and keeps the colon verb", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ details: "ok", loginProfile: sampleProfile })
    );
    const client = new OsLoginClient({ fetch, accessToken: "token-123" });
    const result = await client.importSshPublicKey(
      "users/me",
      { key: "ssh-rsa AAAA test@example" },
      { projectId: "demo", regions: ["us-central1", "europe-west1"] }
    );
    expect(result.details).toBe("ok");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/users/me:importSshPublicKey");
    expect(url.searchParams.getAll("regions")).toEqual(["us-central1", "europe-west1"]);
    expect(url.searchParams.get("projectId")).toBe("demo");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("rejects path traversal and empty path parameters", async () => {
    const client = new OsLoginClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getSshPublicKey("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSshPublicKey("users//me")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSshPublicKey("users/%2e%2e")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSshPublicKey("")).rejects.toThrow("Empty path parameter");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new OsLoginClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/users")).toThrow(
      "Unsupported protocol"
    );
    const client = new OsLoginClient({ baseUrl: "https://example.test/oslogin" });
    expect(client.buildUrl("/v1/users/me").toString()).toBe(
      "https://example.test/oslogin/v1/users/me"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleProfile)
    );
    const client = new OsLoginClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLoginProfile("users/me")).resolves.toEqual(sampleProfile);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OsLoginClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSshPublicKey("users/me").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OsLoginClient({ fetch, maxRetries: 3 });
    await expect(client.deleteSshPublicKey("users/me")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OsLoginClient({ fetch, maxRetries: 0 });
    await expect(client.getLoginProfile("users/me")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new OsLoginClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.getLoginProfile("users/me", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const headerClient = new OsLoginClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(headerClient.getLoginProfile("users/me")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const tokenClient = new OsLoginClient({
      fetch: mockFetch(() => json({})).fetch,
      accessToken: "a\r\nInjected: 1",
      maxRetries: 0,
    });
    await expect(tokenClient.getLoginProfile("users/me")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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
      expect(tool.inputSchema.safeParse({ unexpected: true, name: "users/me" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ name: "users/../me" }).success).toBe(false);
    }
  });

  test("get_login_profile handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProfile));
    const tools = createMcpTools(new OsLoginClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_login_profile");
    if (!tool) {
      throw new Error("get_login_profile tool missing");
    }
    const result = await tool.handler({ name: "users/me", projectId: "demo" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleProfile);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("projectId")).toBe("demo");
  });

  test("create_ssh_public_key validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new OsLoginClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_ssh_public_key", { parent: "users/me" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("create_ssh_public_key", {
      parent: "users/../../etc",
      sshPublicKey: { key: "ssh-rsa AAAA" },
    });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_ssh_public_key", {
      parent: "users/me",
      sshPublicKey: { key: "ssh-rsa AAAA" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("import_ssh_public_key forwards regions and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ details: "imported" }));
    const server = createMcpServer(new OsLoginClient({ fetch }));
    const result = await server.callTool("import_ssh_public_key", {
      parent: "users/me",
      regions: ["us-central1"],
      sshPublicKey: { key: "ssh-rsa AAAA" },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("regions")).toEqual(["us-central1"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("listTools covers every endpoint and the server is named after the package", () => {
    const server = createMcpServer(new OsLoginClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-oslogin-v1-openapi");
    expect(server.version).toBe("v1");
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
