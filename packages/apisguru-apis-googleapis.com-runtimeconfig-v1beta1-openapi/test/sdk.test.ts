import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { RuntimeConfigApiError, RuntimeConfigClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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
): RuntimeConfigClient {
  return new RuntimeConfigClient({
    baseUrl: "https://runtimeconfig.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const PROJECT = "projects/my-project";
const CONFIG = "projects/my-project/configs/my-config";

describe("RuntimeConfigClient", () => {
  test("listConfigs issues an authenticated GET on the project configs path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { configs: [{ name: CONFIG, description: "demo" }] })
    );
    const client = makeClient(fetch);
    const res = await client.listConfigs(PROJECT, { pageSize: 10 });
    expect(res.configs?.[0]?.name).toBe(CONFIG);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs?pageSize=10"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createConfig sends a JSON body and returns the created config", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: CONFIG, description: "new" }));
    const client = makeClient(fetch);
    const created = await client.createConfig(PROJECT, { description: "new" }, { requestId: "req-1" });
    expect(created.description).toBe("new");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "new" });
    expect(calls[0]?.url).toContain("requestId=req-1");
  });

  test("getWaiter interpolates the multi-segment waiter resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${CONFIG}/waiters/w1`, done: true }));
    const client = makeClient(fetch);
    const waiter = await client.getWaiter(`${CONFIG}/waiters/w1`);
    expect(waiter.done).toBe(true);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs/my-config/waiters/w1"
    );
  });

  test("deleteWaiter forwards the recursive query flag", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteWaiter(`${CONFIG}/waiters/w1`, { recursive: true })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs/my-config/waiters/w1?recursive=true"
    );
  });

  test("updateVariable uses PUT with the variable body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${CONFIG}/variables/v1`, text: "b" }));
    const client = makeClient(fetch);
    const updated = await client.updateVariable(`${CONFIG}/variables/v1`, { text: "b" });
    expect(updated.text).toBe("b");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ text: "b" });
  });

  test("watchVariable posts to the :watch custom method", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: `${CONFIG}/variables/v1`, state: "UPDATED" })
    );
    const client = makeClient(fetch);
    const watched = await client.watchVariable(CONFIG, { newerThan: "2024-01-01T00:00:00Z" });
    expect(watched.state).toBe("UPDATED");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs/my-config:watch"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ newerThan: "2024-01-01T00:00:00Z" });
  });

  test("listVariables forwards filter, paging and returnValues", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { variables: [], nextPageToken: "n" }));
    const client = makeClient(fetch);
    const res = await client.listVariables(CONFIG, {
      filter: "name=foo",
      pageSize: 5,
      pageToken: "t",
      returnValues: true,
    });
    expect(res.nextPageToken).toBe("n");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/my-project/configs/my-config/variables");
    expect(url.searchParams.get("filter")).toBe("name=foo");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
    expect(url.searchParams.get("returnValues")).toBe("true");
  });

  test("createVariable posts the variable body with a requestId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${CONFIG}/variables/v2`, text: "x" }));
    const client = makeClient(fetch);
    const created = await client.createVariable(CONFIG, { text: "x" }, { requestId: "rid" });
    expect(created.text).toBe("x");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/variables?requestId=rid");
  });

  test("listWaiters and createWaiter hit the waiters collection", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { waiters: [{ name: "w" }] }) : jsonResponse(200, { name: "op-1", done: false })
    );
    const client = makeClient(fetch);
    const listed = await client.listWaiters(CONFIG, { pageSize: 2 });
    expect(listed.waiters?.[0]?.name).toBe("w");
    const op = await client.createWaiter(CONFIG, { timeout: "60s" }, { requestId: "r2" });
    expect(op.name).toBe("op-1");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.url).toContain("/waiters?requestId=r2");
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy(CONFIG, { "options.requestedPolicyVersion": 3 });
    expect(policy.version).toBe(3);
    expect(calls[0]?.url).toBe(
      "https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs/my-config:getIamPolicy?options.requestedPolicyVersion=3"
    );
  });

  test("setIamPolicy and testIamPermissions post JSON bodies", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { version: 1 }) : jsonResponse(200, { permissions: ["get"] })
    );
    const client = makeClient(fetch);
    const policy = await client.setIamPolicy(CONFIG, { policy: { version: 1 } });
    expect(policy.version).toBe(1);
    const perms = await client.testIamPermissions(CONFIG, { permissions: ["get"] });
    expect(perms.permissions).toEqual(["get"]);
    expect(calls[1]?.url).toBe(
      "https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs/my-config:testIamPermissions"
    );
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ permissions: ["get"] });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { code: 503 } }) : jsonResponse(200, { configs: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listConfigs(PROJECT);
    expect(res.configs).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { code: 429 } }, { "Retry-After": "0" })
        : jsonResponse(200, { name: CONFIG })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const cfg = await client.getWaiter(CONFIG);
    expect(cfg.name).toBe(CONFIG);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a RuntimeConfigApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Waiter not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getWaiter(`${CONFIG}/waiters/missing`).catch((caught: unknown) => caught);
    expect(err instanceof RuntimeConfigApiError).toBe(true);
    const apiError = err as RuntimeConfigApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Waiter not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new RuntimeConfigClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getWaiter(CONFIG);
    await client.getWaiter(CONFIG);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("preserves resource name segments and appends query strings", () => {
    const url = buildUrl(
      "https://runtimeconfig.googleapis.com",
      "/v1beta1/{parent}/configs",
      { parent: "projects/p 1" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://runtimeconfig.googleapis.com/v1beta1/projects/p%201/configs?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{parent}/configs", { parent: "projects/../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/{name}", { name: "x" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}")).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("rejects CR/LF in a path parameter instead of leaking it into the URL", () => {
    expect(() =>
      buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}", {
        name: "projects/p/configs/c\r\nX-Injected: 1",
      })
    ).toThrow("Path parameter must not contain CR or LF");
    const url = buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}", {
      name: "projects/p/configs/c",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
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

  test("list_configs handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { configs: [{ name: CONFIG }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_configs", { parent: PROJECT }, client);
    expect(result).toEqual({ configs: [{ name: CONFIG }] });
    expect(calls[0]?.url).toBe("https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs");
  });

  test("create_variable handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${CONFIG}/variables/v`, text: "hi" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_variable",
      { parent: CONFIG, body: { text: "hi" }, requestId: "abc" },
      client
    );
    expect(result).toEqual({ name: `${CONFIG}/variables/v`, text: "hi" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ text: "hi" });
  });

  test("set_iam_policy handler interpolates the custom method path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      { resource: CONFIG, body: { policy: { version: 3 } } },
      client
    );
    expect(result).toEqual({ version: 3 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://runtimeconfig.googleapis.com/v1beta1/projects/my-project/configs/my-config:setIamPolicy"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_waiter");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: CONFIG, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: CONFIG }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-runtimeconfig-v1beta1-openapi", "test"))
    ).toBe(true);
  });
});
