import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OsLoginClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { appendQuery, fillPath, sanitizeHeaderValue } from "../src/transport";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1beta/{name}",
      "GET /v1beta/{name}",
      "GET /v1beta/{name}/loginProfile",
      "PATCH /v1beta/{name}",
      "POST /v1beta/{parent}/sshPublicKeys",
      "POST /v1beta/{parent}:importSshPublicKey",
      "POST /v1beta/{parent}:signSshPublicKey",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("transport primitives", () => {
  test("fillPath substitutes and encodes segments while keeping slashes", () => {
    expect(fillPath("/v1beta/{name}/loginProfile", { name: "users/a b" })).toBe(
      "/v1beta/users/a%20b/loginProfile"
    );
    expect(fillPath("/v1beta/{parent}:signSshPublicKey", { parent: "users/1" })).toBe(
      "/v1beta/users/1:signSshPublicKey"
    );
    expect(() => fillPath("/v1beta/{name}", {})).toThrow("Missing path parameter: name");
  });

  test("appendQuery repeats arrays and skips empty values", () => {
    const url = new URL("https://example.test/");
    appendQuery(url, {
      regions: ["us-central1", "europe-west1"],
      view: "BASIC",
      prettyPrint: false,
      projectId: undefined,
      fields: "",
    });
    expect(url.searchParams.getAll("regions")).toEqual(["us-central1", "europe-west1"]);
    expect(url.searchParams.get("view")).toBe("BASIC");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.has("projectId")).toBe(false);
    expect(url.searchParams.has("fields")).toBe(false);
  });

  test("sanitizeHeaderValue rejects CRLF injection", () => {
    expect(sanitizeHeaderValue("Bearer abc")).toBe("Bearer abc");
    expect(() => sanitizeHeaderValue("Bearer abc\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("Bearer abc\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
  });
});

describe("OsLoginClient", () => {
  test("getLoginProfile hits the loginProfile path and forwards query params", async () => {
    const profile = { name: "users/1234", posixAccounts: [{ username: "alice" }] };
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OsLoginClient({ fetch });
    const result = await client.getLoginProfile("users/1234", { projectId: "proj-1", view: "BASIC" });
    expect(result).toEqual(profile);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://oslogin.googleapis.com");
    expect(url.pathname).toBe("/v1beta/users/1234/loginProfile");
    expect(url.searchParams.get("projectId")).toBe("proj-1");
    expect(url.searchParams.get("view")).toBe("BASIC");
  });

  test("importSshPublicKey posts JSON and repeats array query params", async () => {
    const response = { details: "imported", loginProfile: { name: "users/1234" } };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = createClient({ fetch });
    const result = await client.importSshPublicKey(
      "users/1234",
      { key: "ssh-rsa AAAA" },
      { regions: ["us-central1", "europe-west1"] }
    );
    expect(result).toEqual(response);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/users/1234:importSshPublicKey");
    expect(url.searchParams.getAll("regions")).toEqual(["us-central1", "europe-west1"]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ key: "ssh-rsa AAAA" });
  });

  test("patchSshPublicKey sends PATCH with updateMask and encoded path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ fingerprint: "abc" }));
    const client = new OsLoginClient({ fetch });
    await client.patchSshPublicKey(
      "users/a b/sshPublicKeys/abc",
      { key: "ssh-ed25519 BBB" },
      { updateMask: "key" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1beta/users/a%20b/sshPublicKeys/abc");
    expect(url.searchParams.get("updateMask")).toBe("key");
  });

  test("deleteSshPublicKey and getSshPublicKey use the shared {name} template", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OsLoginClient({ fetch });
    await client.getSshPublicKey("users/1/sshPublicKeys/fp");
    await client.deleteSshPublicKey("users/1/sshPublicKeys/fp");
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/users/1/sshPublicKeys/fp");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta/users/1/sshPublicKeys/fp");
  });

  test("createSshPublicKey and signSshPublicKey post to their parent collections", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":signSshPublicKey")
        ? json({ signedSshPublicKey: "signed" })
        : json({ name: "users/1/sshPublicKeys/fp" })
    );
    const client = new OsLoginClient({ fetch });
    await client.createSshPublicKey("users/1", { key: "ssh-rsa AAAA" });
    const signed = await client.signSshPublicKey("users/1/projects/p/zones/z", {
      sshPublicKey: "ssh-rsa AAAA",
    });
    expect(signed).toEqual({ signedSshPublicKey: "signed" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/users/1/sshPublicKeys");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v1beta/users/1/projects/p/zones/z:signSshPublicKey"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ name: "users/1" })
    );
    const client = new OsLoginClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLoginProfile("users/1")).resolves.toEqual({ name: "users/1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OsLoginClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSshPublicKey("users/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OsLoginClient({ fetch, maxRetries: 3 });
    await expect(client.getLoginProfile("users/1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OsLoginClient({ fetch, maxRetries: 0 });
    await expect(client.getSshPublicKey("users/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OsLoginClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getSshPublicKey("users/1", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and blocks CRLF header injection", async () => {
    const client = new OsLoginClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/users/1")).toThrow("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => json({}));
    const injectable = new OsLoginClient({ fetch, headers: { Authorization: "Bearer\r\nX-Evil: 1" } });
    await expect(injectable.getSshPublicKey("users/1")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta/{name}",
      "GET /v1beta/{name}",
      "GET /v1beta/{name}/loginProfile",
      "PATCH /v1beta/{name}",
      "POST /v1beta/{parent}/sshPublicKeys",
      "POST /v1beta/{parent}:importSshPublicKey",
      "POST /v1beta/{parent}:signSshPublicKey",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("login_profile_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "users/7" }));
    const tools = createMcpTools(new OsLoginClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "login_profile_get");
    if (!tool) {
      throw new Error("login_profile_get tool missing");
    }
    const result = await tool.handler({ name: "users/7", view: "SECURITY_KEY" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"users/7"}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("SECURITY_KEY");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OsLoginClient({ fetch }));
    const invalid = await server.callTool("ssh_public_key_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ssh_public_key_get", { name: "users/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OsLoginClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
