import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DataPolicyApiError, DataPolicyClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import type { DataPolicy } from "../src/types";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
): DataPolicyClient {
  return new DataPolicyClient({
    baseUrl: "https://bigquerydatapolicy.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const POLICY_NAME = "projects/123/locations/us/dataPolicies/policy_1";
const PARENT_NAME = "projects/123/locations/us";

describe("DataPolicyClient", () => {
  test("getDataPolicy issues a bearer-authenticated GET on the resource name", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: POLICY_NAME, dataPolicyType: "DATA_MASKING_POLICY" })
    );
    const client = makeClient(fetch);
    const policy = await client.getDataPolicy(POLICY_NAME);
    expect(policy.dataPolicyType).toBe("DATA_MASKING_POLICY");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createDataPolicy posts a JSON body to the parent collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: POLICY_NAME, dataPolicyId: "policy_1" }));
    const client = makeClient(fetch);
    const body: DataPolicy = { dataPolicyId: "policy_1", dataPolicyType: "COLUMN_LEVEL_SECURITY_POLICY" };
    const created = await client.createDataPolicy(PARENT_NAME, body);
    expect(created.dataPolicyId).toBe("policy_1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${PARENT_NAME}/dataPolicies`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("patchDataPolicy forwards the updateMask query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: POLICY_NAME }));
    const client = makeClient(fetch);
    await client.patchDataPolicy(POLICY_NAME, { dataPolicyId: "policy_1" }, { updateMask: "dataPolicyId" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      `https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}?updateMask=dataPolicyId`
    );
  });

  test("listDataPolicies appends filter, pageSize and pageToken", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { dataPolicies: [{ name: POLICY_NAME }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const page = await client.listDataPolicies(PARENT_NAME, {
      pageSize: 25,
      pageToken: "cursor",
      filter: "policy_tag:x",
    });
    expect(page.nextPageToken).toBe("next");
    expect(page.dataPolicies).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${PARENT_NAME}/dataPolicies`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("filter")).toBe("policy_tag:x");
  });

  test("renameDataPolicy targets the custom :rename verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: POLICY_NAME }));
    const client = makeClient(fetch);
    await client.renameDataPolicy(POLICY_NAME, { newDataPolicyId: "renamed" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}:rename`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ newDataPolicyId: "renamed" });
  });

  test("setIamPolicy and testIamPermissions hit their custom verbs", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { etag: "abc", version: 3 }) : jsonResponse(200, { permissions: ["a"] })
    );
    const client = makeClient(fetch);
    const policy = await client.setIamPolicy(POLICY_NAME, { policy: { version: 3 } });
    const perms = await client.testIamPermissions(POLICY_NAME, { permissions: ["a"] });
    expect(policy.version).toBe(3);
    expect(perms.permissions).toEqual(["a"]);
    expect(calls[0]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}:setIamPolicy`);
    expect(calls[1]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}:testIamPermissions`);
  });

  test("deleteDataPolicy accepts an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteDataPolicy(POLICY_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { name: POLICY_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const policy = await client.getDataPolicy(POLICY_NAME);
    expect(policy.name).toBe(POLICY_NAME);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: {} }, { "Retry-After": "0" }) : jsonResponse(200, { version: 1 })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const policy = await client.getIamPolicy(POLICY_NAME);
    expect(policy.version).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DataPolicyApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Data policy not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getDataPolicy(POLICY_NAME).catch((caught: unknown) => caught);
    expect(err instanceof DataPolicyApiError).toBe(true);
    const apiError = err as DataPolicyApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Data policy not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DataPolicyClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getDataPolicy(POLICY_NAME);
    await client.getDataPolicy(POLICY_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("merges client-level global query defaults with per-call overrides", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new DataPolicyClient({
      token: "t",
      fetch,
      maxRetries: 0,
      prettyPrint: true,
      quotaUser: "default-bucket",
    });
    await client.getDataPolicy(POLICY_NAME, { quotaUser: "call-bucket" });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("call-bucket");
  });
});

describe("buildUrl", () => {
  test("preserves resource-name slashes while encoding each segment", () => {
    const url = buildUrl("https://bigquerydatapolicy.googleapis.com", "/v1/{name}", { name: "projects/a b/x" });
    expect(url).toBe("https://bigquerydatapolicy.googleapis.com/v1/projects/a%20b/x");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://bigquerydatapolicy.googleapis.com", "/v1/{name}", { name: "projects/../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "a" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://bigquerydatapolicy.googleapis.com", "/v1/{name}")).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://bigquerydatapolicy.googleapis.com", "/v1/x", undefined, {
      filter: "a\r\nX-Injected: 1",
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

  test("get_data_policy handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: POLICY_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_data_policy", { name: POLICY_NAME }, client);
    expect(result).toEqual({ name: POLICY_NAME });
    expect(calls[0]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}`);
  });

  test("create_data_policy handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: POLICY_NAME }));
    const client = makeClient(fetch);
    const body = { dataPolicyId: "policy_1", dataPolicyType: "DATA_MASKING_POLICY" };
    await callMcpTool("create_data_policy", { parent: PARENT_NAME, body }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("set_iam_policy handler forwards the policy body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      { resource: POLICY_NAME, body: { policy: { version: 3, bindings: [{ role: "roles/viewer" }] } } },
      client
    );
    expect(result).toEqual({ version: 3 });
    expect(calls[0]?.url).toBe(`https://bigquerydatapolicy.googleapis.com/v1/${POLICY_NAME}:setIamPolicy`);
  });

  test("list_data_policies handler passes pagination through", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dataPolicies: [] }));
    const client = makeClient(fetch);
    await callMcpTool("list_data_policies", { parent: PARENT_NAME, pageSize: 10 }, client);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${PARENT_NAME}/dataPolicies`);
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_data_policy");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: POLICY_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/../x" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: POLICY_NAME }).success).toBe(true);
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi", "test"))
    ).toBe(true);
  });
});
