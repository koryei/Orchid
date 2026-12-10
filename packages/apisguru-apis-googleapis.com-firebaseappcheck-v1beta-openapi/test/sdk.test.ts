import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
      url,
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

const BASE = "https://firebaseappcheck.googleapis.com";
const APP = "projects/123/apps/1:1234567890:ios:abcdef";
const PARENT = "projects/123";

describe("SDK endpoint manifest", () => {
  test("declares exactly the 30 operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(30);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("firebaseappcheck."))).toBe(true);
  });

  test("covers every (METHOD, path) pair of the spec", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("GET /v1beta/{name}")).toBe(true);
    expect(keys.has("DELETE /v1beta/{name}")).toBe(true);
    expect(keys.has("PATCH /v1beta/{name}")).toBe(true);
    expect(keys.has("POST /v1beta/{parent}/services:batchUpdate")).toBe(true);
    expect(keys.has("POST /v1beta/{project}:verifyAppCheckToken")).toBe(true);
    expect(keys.has("GET /v1beta/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("exchangeDebugToken posts JSON to the app path with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "jwt", ttl: "3600s" }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.exchangeDebugToken(APP, { debugToken: "debug-uuid" });
    expect(result).toEqual({ token: "jwt", ttl: "3600s" });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url.toString()).toBe(`${BASE}/v1beta/${APP}:exchangeDebugToken`);
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ debugToken: "debug-uuid" });
  });

  test("listDebugTokens forwards pagination and extra query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ debugTokens: [], nextPageToken: "next" }));
    const client = createClient({ fetch, apiKey: "api-key" });
    const result = await client.listDebugTokens(
      PARENT,
      { pageSize: 5, pageToken: "cursor" },
      { query: { prettyPrint: true, quotaUser: "tester" } }
    );
    expect(result.nextPageToken).toBe("next");
    const url = calls[0]?.url;
    expect(url?.pathname).toBe(`/v1beta/${PARENT}/debugTokens`);
    expect(url?.searchParams.get("pageSize")).toBe("5");
    expect(url?.searchParams.get("pageToken")).toBe("cursor");
    expect(url?.searchParams.get("prettyPrint")).toBe("true");
    expect(url?.searchParams.get("quotaUser")).toBe("tester");
    expect(url?.searchParams.get("key")).toBe("api-key");
  });

  test("batchGetAppAttestConfigs repeats the names query parameter", async () => {
    const configs = [{ name: `${PARENT}/apps/a/appAttestConfig` }];
    const { fetch, calls } = mockFetch(() => json({ configs }));
    const client = new OrchidClient({ fetch });
    const result = await client.batchGetAppAttestConfigs(PARENT, [
      `${PARENT}/apps/a/appAttestConfig`,
      `${PARENT}/apps/b/appAttestConfig`,
    ]);
    expect(result.configs).toEqual(configs);
    expect(calls[0]?.url.searchParams.getAll("names")).toEqual([
      `${PARENT}/apps/a/appAttestConfig`,
      `${PARENT}/apps/b/appAttestConfig`,
    ]);
  });

  test("patchResourcePolicy sends PATCH with the updateMask query", async () => {
    const policy = { name: `${PARENT}/services/s/resourcePolicies/p`, enforcementMode: "ENFORCED" };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    const result = await client.patchResourcePolicy(
      policy.name,
      { enforcementMode: "ENFORCED" },
      { updateMask: "enforcement_mode" }
    );
    expect(result.enforcementMode).toBe("ENFORCED");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.searchParams.get("updateMask")).toBe("enforcement_mode");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enforcementMode: "ENFORCED" });
  });

  test("deleteResourcePolicy sends DELETE with the etag query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteResourcePolicy(`${PARENT}/services/s/resourcePolicies/p`, { etag: "abc" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.searchParams.get("etag")).toBe("abc");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices(PARENT)).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.verifyAppCheckToken(PARENT, { appCheckToken: "jwt" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServices(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listServices(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/projects/123/services")).toThrow("Unsupported protocol");
    const plain = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(plain.getResourcePolicy("")).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listServices(PARENT)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("the batchGet tool validates and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ configs: [{ name: "cfg" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "projects_apps_play_integrity_config_batch_get");
    if (!tool) {
      throw new Error("play integrity batchGet tool missing");
    }
    const result = await tool.handler({ parent: PARENT, names: ["a", "b"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"configs\":[{\"name\":\"cfg\"}]}");
    expect(calls[0]?.url.searchParams.getAll("names")).toEqual(["a", "b"]);
  });

  test("exchange tools build the request body and report HTTP failures", async () => {
    const ok = mockFetch(() => json({ token: "jwt" }));
    const server = createMcpServer(new OrchidClient({ fetch: ok.fetch }));
    const success = await server.callTool("projects_apps_exchange_play_integrity_token", {
      app: APP,
      body: { playIntegrityToken: "verdict" },
    });
    expect(success.isError).toBeUndefined();
    expect(JSON.parse(ok.calls[0]?.body ?? "{}")).toEqual({ playIntegrityToken: "verdict" });

    const failing = mockFetch(() => json({ error: "denied" }, 403));
    const failingServer = createMcpServer(new OrchidClient({ fetch: failing.fetch }));
    const failure = await failingServer.callTool("projects_apps_exchange_custom_token", {
      app: APP,
      body: { customToken: "abc" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("invalid input is rejected before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_apps_debug_tokens_list", { parent: "" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("returns an error result for unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
