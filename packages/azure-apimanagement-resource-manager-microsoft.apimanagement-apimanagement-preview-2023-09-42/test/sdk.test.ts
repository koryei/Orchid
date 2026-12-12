import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
  readonly body: string;
}

interface Reply {
  readonly status: number;
  readonly body: unknown;
  readonly headers?: Record<string, string>;
}

const recorded: Recorded[] = [];
let replies: Reply[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      });
      const reply = replies.shift();
      if (!reply) {
        return new Response(JSON.stringify({ error: { code: "Unexpected", message: "no reply queued" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
      const payload = reply.body === undefined ? "" : JSON.stringify(reply.body);
      return new Response(payload, {
        status: reply.status,
        headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function reset(queue: readonly Reply[]): void {
  recorded.length = 0;
  replies = [...queue];
}

const scope = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const accessScope = { ...scope, accessName: "access" };
const configScope = { ...scope, configurationName: "configuration" };
const servicePath =
  "/subscriptions/sub-123/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const templateServicePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the tenant resource", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(`HEAD ${templateServicePath}/tenant/{accessName}`);
    expect(keys).toContain(`GET ${templateServicePath}/tenant/{configurationName}/syncState`);
    expect(keys).toContain(`POST ${templateServicePath}/tenant/{accessName}/git/regenerateSecondaryKey`);
    expect(keys).toContain(`PATCH ${templateServicePath}/tenant/{accessName}`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("path expansion and URL building", () => {
  test("expandPath encodes segments and rejects missing params", () => {
    expect(expandPath("/a/{id}/b", { id: "x y" })).toBe("/a/x%20y/b");
    expect(() => expandPath("/a/{id}", {})).toThrow("Missing path parameter: id");
  });

  test("buildUrl adds the API version and rejects bad protocols", () => {
    const client = new OrchidClient({ baseUrl });
    const url = client.buildUrl("/tenant", { "api-version": "2023-09-01-preview" });
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/tenant")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("OrchidClient against a local mock server", () => {
  test("tenantAccessListByService sends GET with api-version and $filter", async () => {
    reset([{ status: 200, body: { value: [{ name: "access" }], count: 1 } }]);
    const client = createClient({ baseUrl, accessToken: "token-abc" });
    const page = await client.tenantAccessListByService(scope, { filter: "name eq 'access'" });
    expect(page.count).toBe(1);
    expect(page.value?.[0]?.name).toBe("access");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(`${servicePath}/tenant`);
    expect(recorded[0]?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(recorded[0]?.search.get("$filter")).toBe("name eq 'access'");
    expect(recorded[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("tenantAccessGetEntityTag reads the ETag header from a HEAD response", async () => {
    reset([{ status: 200, body: undefined, headers: { ETag: "\"abc123\"" } }]);
    const client = new OrchidClient({ baseUrl });
    const result = await client.tenantAccessGetEntityTag(accessScope);
    expect(result.etag).toBe("\"abc123\"");
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.path).toBe(`${servicePath}/tenant/access`);
  });

  test("tenantAccessGet decodes the access contract", async () => {
    reset([{ status: 200, body: { id: "1", name: "access", properties: { enabled: true } } }]);
    const client = new OrchidClient({ baseUrl });
    const contract = await client.tenantAccessGet(accessScope);
    expect(contract.properties?.enabled).toBe(true);
    expect(recorded[0]?.method).toBe("GET");
  });

  test("tenantAccessCreate sends JSON body and If-Match header", async () => {
    reset([{ status: 200, body: { id: "1", properties: { enabled: false } } }]);
    const client = new OrchidClient({ baseUrl });
    const result = await client.tenantAccessCreate(
      accessScope,
      { properties: { enabled: false } },
      { ifMatch: "*" }
    );
    expect(result.properties?.enabled).toBe(false);
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("If-Match")).toBe("*");
    expect(recorded[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ properties: { enabled: false } });
  });

  test("tenantAccessUpdate uses PATCH without If-Match when omitted", async () => {
    reset([{ status: 200, body: { id: "1" } }]);
    const client = new OrchidClient({ baseUrl });
    await client.tenantAccessUpdate(accessScope, { properties: { enabled: true } });
    expect(recorded[0]?.method).toBe("PATCH");
    expect(recorded[0]?.headers.get("If-Match")).toBeNull();
  });

  test("key regeneration operations accept 204 No Content", async () => {
    reset([
      { status: 204, body: undefined },
      { status: 204, body: undefined },
      { status: 204, body: undefined },
      { status: 204, body: undefined },
    ]);
    const client = new OrchidClient({ baseUrl });
    await client.tenantAccessRegeneratePrimaryKey(accessScope);
    await client.tenantAccessRegenerateSecondaryKey(accessScope);
    await client.tenantAccessGitRegeneratePrimaryKey(accessScope);
    await client.tenantAccessGitRegenerateSecondaryKey(accessScope);
    expect(recorded.map((r) => r.path)).toEqual([
      `${servicePath}/tenant/access/regeneratePrimaryKey`,
      `${servicePath}/tenant/access/regenerateSecondaryKey`,
      `${servicePath}/tenant/access/git/regeneratePrimaryKey`,
      `${servicePath}/tenant/access/git/regenerateSecondaryKey`,
    ]);
    expect(recorded.every((r) => r.method === "POST")).toBe(true);
  });

  test("tenantAccessListSecrets returns the secrets contract", async () => {
    reset([{ status: 200, body: { properties: { primaryKey: "p", secondaryKey: "s" } } }]);
    const client = new OrchidClient({ baseUrl });
    const secrets = await client.tenantAccessListSecrets(accessScope);
    expect(secrets.properties?.primaryKey).toBe("p");
    expect(recorded[0]?.path).toBe(`${servicePath}/tenant/access/listSecrets`);
  });

  test("configuration deploy, save, validate and syncState hit their paths", async () => {
    reset([
      { status: 200, body: { status: "Succeeded" } },
      { status: 202, body: { status: "Started" }, headers: { location: "/poll/1" } },
      { status: 200, body: { status: "Failed", error: { code: "E", message: "bad" } } },
      { status: 200, body: { properties: { isSynced: true, branch: "main" } } },
    ]);
    const client = new OrchidClient({ baseUrl });
    const deployed = await client.tenantConfigurationDeploy(configScope, { branch: "main" });
    expect(deployed.status).toBe("Succeeded");
    const saved = await client.tenantConfigurationSave(configScope, { branch: "main", force: true });
    expect(saved.status).toBe("Started");
    const validated = await client.tenantConfigurationValidate(configScope, { branch: "main" });
    expect(validated.error?.code).toBe("E");
    const sync = await client.tenantConfigurationGetSyncState(configScope);
    expect(sync.properties?.isSynced).toBe(true);
    expect(recorded.map((r) => `${r.method} ${r.path}`)).toEqual([
      `POST ${servicePath}/tenant/configuration/deploy`,
      `POST ${servicePath}/tenant/configuration/save`,
      `POST ${servicePath}/tenant/configuration/validate`,
      `GET ${servicePath}/tenant/configuration/syncState`,
    ]);
    expect(JSON.parse(recorded[1]?.body ?? "{}")).toEqual({ branch: "main", force: true });
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    reset([
      { status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { status: 200, body: { value: [] } },
    ]);
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.tenantAccessListByService(scope);
    expect(page.value).toEqual([]);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError with status and body for 4xx without retry", async () => {
    reset([{ status: 401, body: { error: { code: "Unauthorized" } } }]);
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    const error = await client.tenantAccessGet(accessScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ error: { code: "Unauthorized" } });
    }
    expect(recorded).toHaveLength(1);
  });

  test("retries 503 then throws when retries are exhausted", async () => {
    reset([
      { status: 503, body: { message: "down" } },
      { status: 503, body: { message: "down" } },
    ]);
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.tenantAccessGet(accessScope)).rejects.toThrow("HTTP 503");
    expect(recorded).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const badServer = Bun.serve({
      port: 0,
      fetch: () => new Response("{not-json", { status: 200 }),
    });
    try {
      const client = new OrchidClient({ baseUrl: `http://127.0.0.1:${badServer.port}`, maxRetries: 0 });
      await expect(client.tenantAccessGet(accessScope)).rejects.toThrow("Malformed JSON response");
    } finally {
      badServer.stop(true);
    }
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tenantAccessGet(accessScope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF injection in header values", async () => {
    reset([{ status: 200, body: {} }]);
    const client = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.tenantAccessGet(accessScope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_access_get handler executes the SDK call", async () => {
    reset([{ status: 200, body: { id: "1", name: "access" } }]);
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "tenant_access_get");
    if (!tool) {
      throw new Error("tenant_access_get tool missing");
    }
    const result = await tool.handler(accessScope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ id: "1", name: "access" });
  });

  test("tenant_access_create validates input and forwards body and If-Match", async () => {
    reset([{ status: 200, body: { id: "1" } }]);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await server.callTool("tenant_access_create", { ...accessScope, body: { branch: "x" } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("tenant_access_create", {
      ...accessScope,
      ifMatch: "*",
      body: { properties: { enabled: true } },
    });
    expect(ok.isError).toBeUndefined();
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("If-Match")).toBe("*");
  });

  test("tenant_access_list_secrets and configuration tools run handlers", async () => {
    reset([
      { status: 200, body: { properties: { primaryKey: "p" } } },
      { status: 200, body: { status: "Succeeded" } },
    ]);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const secrets = await server.callTool("tenant_access_list_secrets", accessScope);
    expect(secrets.isError).toBeUndefined();
    const deploy = await server.callTool("tenant_configuration_deploy", {
      ...configScope,
      body: { branch: "main" },
    });
    expect(deploy.isError).toBeUndefined();
    expect(recorded.map((r) => r.path)).toEqual([
      `${servicePath}/tenant/access/listSecrets`,
      `${servicePath}/tenant/configuration/deploy`,
    ]);
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    reset([{ status: 403, body: { error: { code: "Forbidden" } } }]);
    const server = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const failure = await server.callTool("tenant_access_get", accessScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

describe("edge cases and optional parameters", () => {
  test("HEAD without an ETag header yields a null entity tag", async () => {
    reset([{ status: 200, body: undefined }]);
    const client = new OrchidClient({ baseUrl });
    const result = await client.tenantAccessGetEntityTag(accessScope);
    expect(result.etag).toBeNull();
  });

  test("empty 200 body decodes to undefined data", async () => {
    reset([{ status: 200, body: undefined }]);
    const client = new OrchidClient({ baseUrl });
    const contract = await client.tenantAccessGet(accessScope);
    expect(contract).toBeUndefined();
  });

  test("non-JSON error bodies are surfaced verbatim on ApiError", async () => {
    reset([{ status: 400, body: "bad request text" }]);
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.tenantAccessGet(accessScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("bad request text");
    }
  });

  test("a slow server trips the per-attempt timeout", async () => {
    const slowServer = Bun.serve({
      port: 0,
      async fetch() {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return new Response("{}", { status: 200 });
      },
    });
    try {
      const client = new OrchidClient({
        baseUrl: `http://127.0.0.1:${slowServer.port}`,
        timeoutMs: 5,
        maxRetries: 0,
      });
      const error = await client.tenantAccessGet(accessScope).catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect((error as Error).name).toBe("AbortError");
    } finally {
      slowServer.stop(true);
    }
  });

  test("list operation omits $filter when not supplied", async () => {
    reset([{ status: 200, body: { value: [] } }]);
    const client = new OrchidClient({ baseUrl });
    await client.tenantAccessListByService(scope);
    expect(recorded[0]?.search.has("$filter")).toBe(false);
  });

  test("path segments with spaces are percent-encoded on the wire", async () => {
    reset([{ status: 200, body: {} }]);
    const client = new OrchidClient({ baseUrl });
    await client.tenantAccessGet({ ...scope, accessName: "tenant access" });
    expect(recorded[0]?.path).toBe(`${servicePath}/tenant/tenant%20access`);
  });

  test("extra query parameters merge with the API version", async () => {
    reset([{ status: 200, body: {} }]);
    const client = new OrchidClient({ baseUrl, apiVersion: "2099-01-01" });
    await client.tenantAccessGet(accessScope, { query: { "top": 10 } });
    expect(recorded[0]?.search.get("api-version")).toBe("2099-01-01");
    expect(recorded[0]?.search.get("top")).toBe("10");
  });

  test("per-call headers override client headers", async () => {
    reset([{ status: 200, body: {} }]);
    const client = new OrchidClient({ baseUrl, headers: { "X-Trace": "client" } });
    await client.tenantAccessGet(accessScope, { headers: { "X-Trace": "call" } });
    expect(recorded[0]?.headers.get("X-Trace")).toBe("call");
  });
});

describe("MCP input validation boundaries", () => {
  test("rejects empty and oversized identifiers", async () => {
    reset([]);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const empty = await server.callTool("tenant_access_get", { ...accessScope, subscriptionId: "" });
    expect(empty.isError).toBe(true);
    const oversized = await server.callTool("tenant_access_get", {
      ...accessScope,
      serviceName: "s".repeat(257),
    });
    expect(oversized.isError).toBe(true);
    const wrongName = await server.callTool("tenant_access_get", { ...accessScope, accessName: "other" });
    expect(wrongName.isError).toBe(true);
    expect(recorded).toHaveLength(0);
  });

  test("configuration tools reject an unknown configuration name", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("tenant_configuration_get_sync_state", {
      ...configScope,
      configurationName: "unknown",
    });
    expect(result.isError).toBe(true);
  });

  test("list tool forwards the optional filter and serialises the page", async () => {
    reset([{ status: 200, body: { value: [{ name: "git" }], nextLink: "https://next" } }]);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("tenant_access_list_by_service", { ...scope, filter: "name eq 'git'" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "git" }], nextLink: "https://next" });
    expect(recorded[0]?.search.get("$filter")).toBe("name eq 'git'");
  });

  test("update tool uses PATCH and forwards the body", async () => {
    reset([{ status: 200, body: { id: "1" } }]);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("tenant_access_update", {
      ...accessScope,
      body: { properties: { enabled: false } },
    });
    expect(result.isError).toBeUndefined();
    expect(recorded[0]?.method).toBe("PATCH");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ properties: { enabled: false } });
  });

  test("key regeneration tools report the regenerated key kind", async () => {
    reset([{ status: 204, body: undefined }]);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("tenant_access_git_regenerate_secondary_key", accessScope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ regenerated: "git-secondary" });
    expect(recorded[0]?.path).toBe(`${servicePath}/tenant/access/git/regenerateSecondaryKey`);
  });

  test("save tool sends the force flag", async () => {
    reset([{ status: 200, body: { status: "Started" } }]);
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server.callTool("tenant_configuration_save", {
      ...configScope,
      body: { branch: "main", force: true },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ branch: "main", force: true });
  });
});
