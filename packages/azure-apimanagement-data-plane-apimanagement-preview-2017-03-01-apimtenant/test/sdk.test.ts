import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationResultContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const ACCESS = { accessName: "access" as const };
const CONFIGURATION = { configurationName: "configuration" as const };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /tenant/{accessName}",
      "PATCH /tenant/{accessName}",
      "GET /tenant/{accessName}/git",
      "POST /tenant/{accessName}/git/regeneratePrimaryKey",
      "POST /tenant/{accessName}/git/regenerateSecondaryKey",
      "POST /tenant/{accessName}/regeneratePrimaryKey",
      "POST /tenant/{accessName}/regenerateSecondaryKey",
      "POST /tenant/{configurationName}/deploy",
      "POST /tenant/{configurationName}/save",
      "GET /tenant/{configurationName}/syncState",
      "POST /tenant/{configurationName}/validate",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("tenantAccessGet targets the access path with api-version and Authorization", async () => {
    const payload = { enabled: true, id: "access", primaryKey: "p", secondaryKey: "s" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await expect(client.tenantAccessGet(ACCESS)).resolves.toEqual(payload);
    expect(calls).toHaveLength(1);
    const recorded = calls[0];
    if (!recorded) {
      throw new Error("no request recorded");
    }
    const url = new URL(recorded.url);
    expect(url.pathname).toBe("/tenant/access");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(recorded.method).toBe("GET");
    expect(recorded.headers.get("Authorization")).toBe("secret-key");
    expect(recorded.headers.get("Accept")).toBe("application/json");
  });

  test("tenantAccessUpdate sends PATCH with If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.tenantAccessUpdate({ ...ACCESS, ifMatch: "*", body: { enabled: false } })
    ).resolves.toBeUndefined();
    const recorded = calls[0];
    expect(recorded?.method).toBe("PATCH");
    expect(recorded?.headers.get("If-Match")).toBe("*");
    expect(recorded?.headers.get("Content-Type")).toBe("application/json");
    expect(recorded?.body).toBe(JSON.stringify({ enabled: false }));
  });

  test("tenantAccessGitGet uses the git sub-path on a custom origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ enabled: true, id: "git" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await expect(client.tenantAccessGitGet(ACCESS)).resolves.toEqual({ enabled: true, id: "git" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/tenant/access/git");
  });

  test("regenerate key operations issue POST requests to their own paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.tenantAccessRegeneratePrimaryKey(ACCESS);
    await client.tenantAccessRegenerateSecondaryKey(ACCESS);
    await client.tenantAccessGitRegeneratePrimaryKey(ACCESS);
    await client.tenantAccessGitRegenerateSecondaryKey(ACCESS);
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /tenant/access/regeneratePrimaryKey",
      "POST /tenant/access/regenerateSecondaryKey",
      "POST /tenant/access/git/regeneratePrimaryKey",
      "POST /tenant/access/git/regenerateSecondaryKey",
    ]);
  });

  test("tenantConfigurationSave posts the branch payload", async () => {
    const payload: OperationResultContract = { id: "op1", status: "Succeeded", resultInfo: "saved" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.tenantConfigurationSave({ ...CONFIGURATION, body: { branch: "master", force: true } })
    ).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tenant/configuration/save");
    expect(calls[0]?.body).toBe(JSON.stringify({ branch: "master", force: true }));
  });

  test("tenantConfigurationDeploy and tenantConfigurationValidate hit their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Failed", resultInfo: "validation" }));
    const client = new OrchidClient({ fetch });
    const deploy = await client.tenantConfigurationDeploy({
      ...CONFIGURATION,
      body: { branch: "master" },
    });
    expect(deploy.resultInfo).toBe("validation");
    await client.tenantConfigurationValidate({ ...CONFIGURATION, body: { branch: "master" } });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/tenant/configuration/deploy",
      "/tenant/configuration/validate",
    ]);
  });

  test("tenantConfigurationGetSyncState decodes the sync state", async () => {
    const payload = { branch: "master", isGitEnabled: true, isSynced: false };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.tenantConfigurationGetSyncState(CONFIGURATION)).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tenant/configuration/syncState");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ branch: "master" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tenantConfigurationGetSyncState(CONFIGURATION)).resolves.toEqual({
      branch: "master",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tenantAccessGet(ACCESS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tenantAccessGet(ACCESS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tenantAccessGet(ACCESS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tenant/access")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => httpClient.expandPath("/tenant/{accessName}", { accessName: "" })).toThrow(
      "Missing path parameter: accessName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.tenantAccessGet(ACCESS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tenantAccessGet(ACCESS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_access_get handler executes the SDK call", async () => {
    const payload = { enabled: true, id: "access" };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_access_get");
    if (!tool) {
      throw new Error("tenant_access_get tool missing");
    }
    const result = await tool.handler(ACCESS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("tenant_access_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tenant_access_update", { ...ACCESS, ifMatch: "*" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_access_update", {
      ...ACCESS,
      ifMatch: "*",
      body: { enabled: true },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("tenant_configuration_deploy handler returns the operation result", async () => {
    const payload = { id: "op1", status: "Succeeded" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tenant_configuration_deploy", {
      ...CONFIGURATION,
      body: { branch: "master" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tenant/configuration/deploy");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
