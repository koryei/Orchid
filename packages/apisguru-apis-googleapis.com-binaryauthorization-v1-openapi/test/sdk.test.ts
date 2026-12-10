import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  BinaryAuthorizationApiError,
  BinaryAuthorizationClient,
  SDK_ENDPOINTS,
  buildUrl,
  expandPath,
} from "../src/client";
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
  return { fetch: fetchImpl as unknown as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number; apiKey?: string } = {}
): BinaryAuthorizationClient {
  return new BinaryAuthorizationClient({
    baseUrl: "https://binaryauthorization.googleapis.com",
    token: "test-token",
    apiKey: extra.apiKey,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 5000,
  });
}

const BASE = "https://binaryauthorization.googleapis.com";

describe("BinaryAuthorizationClient", () => {
  test("getSystemPolicy issues a GET on /v1/{name} with the expanded resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "locations/global/policy", etag: "abc" }));
    const client = makeClient(fetch);
    const policy = await client.getSystemPolicy("locations/global/policy");
    expect(policy.name).toBe("locations/global/policy");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/locations/global/policy`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listAttestors sends pageSize and pageToken as query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { attestors: [{ name: "projects/p/attestors/a" }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const result = await client.listAttestors("projects/p", { pageSize: 25, pageToken: "cursor-1" });
    expect(result.attestors).toHaveLength(1);
    expect(result.nextPageToken).toBe("next");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/p/attestors");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor-1");
  });

  test("createAttestor posts a JSON body plus attestorId query parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "projects/p/attestors/a", description: "prod attestor" })
    );
    const client = makeClient(fetch);
    const created = await client.createAttestor(
      "projects/p",
      { userOwnedGrafeasNote: { noteReference: "projects/p/notes/n" } },
      { attestorId: "a" }
    );
    expect(created.name).toBe("projects/p/attestors/a");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(String(calls[0]?.url)).searchParams.get("attestorId")).toBe("a");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      userOwnedGrafeasNote: { noteReference: "projects/p/notes/n" },
    });
  });

  test("validateAttestationOccurrence targets the custom :validateAttestationOccurrence verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { result: "VERIFIED" }));
    const client = makeClient(fetch);
    const res = await client.validateAttestationOccurrence("projects/p/attestors/a", {
      occurrenceNote: "projects/p/notes/n",
      occurrenceResourceUri: "gcr.io/p/img@sha256:abc",
    });
    expect(res.result).toBe("VERIFIED");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/attestors/a:validateAttestationOccurrence`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("deletePlatformPolicy accepts an empty object response and uses DELETE", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.deletePlatformPolicy("projects/p/platforms/gke/policies/pol")).resolves.toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/platforms/gke/policies/pol`);
  });

  test("replacePlatformPolicy uses PUT with the platform policy body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/platforms/gke/policies/pol" }));
    const client = makeClient(fetch);
    const replaced = await client.replacePlatformPolicy("projects/p/platforms/gke/policies/pol", {
      description: "gke policy",
    });
    expect(replaced.name).toBe("projects/p/platforms/gke/policies/pol");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "gke policy" });
  });

  test("evaluateGkePolicy posts the Kubernetes resource to the :evaluate verb", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { verdict: "CONFORMANT", results: [{ podName: "web-1", verdict: "CONFORMANT" }] })
    );
    const client = makeClient(fetch);
    const res = await client.evaluateGkePolicy("projects/p/platforms/gke/policies/pol", {
      resource: { kind: "Pod", metadata: { name: "web-1" } },
    });
    expect(res.verdict).toBe("CONFORMANT");
    expect(res.results?.[0]?.podName).toBe("web-1");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/platforms/gke/policies/pol:evaluate`);
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy("projects/p/policy", { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    expect(new URL(String(calls[0]?.url)).searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("setIamPolicy and testIamPermissions post to their respective verbs", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { version: 1, etag: "e" }) : jsonResponse(200, { permissions: ["a.get"] })
    );
    const client = makeClient(fetch);
    const set = await client.setIamPolicy("projects/p/policy", { policy: { version: 1, bindings: [] } });
    expect(set.etag).toBe("e");
    const tested = await client.testIamPermissions("projects/p/policy", { permissions: ["a.get"] });
    expect(tested.permissions).toEqual(["a.get"]);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/policy:setIamPolicy`);
    expect(calls[1]?.url).toBe(`${BASE}/v1/projects/p/policy:testIamPermissions`);
  });

  test("appends the configured API key to every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "locations/global/policy" }));
    const client = makeClient(fetch, { apiKey: "k-123" });
    await client.getSystemPolicy("locations/global/policy");
    expect(new URL(String(calls[0]?.url)).searchParams.get("key")).toBe("k-123");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { name: "n" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const policy = await client.getSystemPolicy("locations/global/policy");
    expect(policy.name).toBe("n");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { attestors: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listAttestors("projects/p");
    expect(result.attestors).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and surfaces BinaryAuthorizationApiError", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { error: { message: "Policy not found" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    const err = await client
      .deletePlatformPolicy("projects/p/platforms/gke/policies/missing")
      .catch((caught: unknown) => caught);
    expect(err instanceof BinaryAuthorizationApiError).toBe(true);
    const apiError = err as BinaryAuthorizationApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Policy not found");
    expect(calls).toHaveLength(1);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = makeClient(hanging as typeof globalThis.fetch, { timeoutMs: 10, maxRetries: 0 });
    await expect(client.getSystemPolicy("locations/global/policy")).rejects.toThrow("aborted");
  });

  test("returns the raw text for a non-JSON response body", async () => {
    const { fetch } = mockTransport(() => new Response("plain text", { status: 200 }));
    const client = makeClient(fetch);
    const result: unknown = await client.getSystemPolicy("locations/global/policy");
    expect(result).toBe("plain text");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new BinaryAuthorizationClient({
      baseUrl: BASE,
      headers: { "X-Tenant": "evil\r\nX-Injected: 1" },
      fetch,
      maxRetries: 0,
    });
    await expect(client.getSystemPolicy("locations/global/policy")).rejects.toThrow("CR or LF");
  });
});

describe("buildUrl and expandPath", () => {
  test("joins the base URL with the API path", () => {
    expect(buildUrl(BASE, "/v1/projects/p")).toBe(`${BASE}/v1/projects/p`);
  });

  test("normalises trailing slashes on the base URL", () => {
    expect(buildUrl(`${BASE}/`, "/v1/projects/p/attestors")).toBe(`${BASE}/v1/projects/p/attestors`);
  });

  test("appends query parameters and skips undefined values", () => {
    const url = buildUrl(BASE, "/v1/projects/p/attestors", { pageSize: 5, pageToken: undefined });
    expect(url).toBe(`${BASE}/v1/projects/p/attestors?pageSize=5`);
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/projects/p")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl(BASE, "v1/projects/p")).toThrow();
  });

  test("keeps resource-name separators but encodes unsafe characters", () => {
    expect(expandPath("/v1/{name}", { name: "projects/a b/notes/c" })).toBe("/v1/projects/a%20b/notes/c");
  });

  test("throws when a required path parameter is missing", () => {
    expect(() => expandPath("/v1/{parent}/attestors", {})).toThrow("Missing required path parameter: parent");
  });

  test("rejects dot segments so values cannot traverse out of the resource", () => {
    expect(() => expandPath("/v1/{name}", { name: "../../evil" })).toThrow("relative path segment");
    expect(() => expandPath("/v1/{name}", { name: "projects/./policy" })).toThrow("relative path segment");
  });

  test("rejects a path that would normalise away from the requested resource", () => {
    expect(() => buildUrl(BASE, "/v1/%2E%2E/evil")).toThrow("escaped the configured origin");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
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

  test("get_system_policy handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "locations/global/policy" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_system_policy", { name: "locations/global/policy" }, client);
    expect(result).toEqual({ name: "locations/global/policy" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/locations/global/policy`);
  });

  test("create_attestor handler forwards the validated body and attestorId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/attestors/a" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_attestor",
      { parent: "projects/p", attestorId: "a", body: { description: "prod" } },
      client
    );
    expect(result).toEqual({ name: "projects/p/attestors/a" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(String(calls[0]?.url)).searchParams.get("attestorId")).toBe("a");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "prod" });
  });

  test("test_iam_permissions handler forwards the permission list", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { permissions: ["binaryauthorization.attestors.get"] })
    );
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "test_iam_permissions",
      { resource: "projects/p/policy", body: { permissions: ["binaryauthorization.attestors.get"] } },
      client
    );
    expect(result).toEqual({ permissions: ["binaryauthorization.attestors.get"] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/policy:testIamPermissions`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_system_policy");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "locations/global/policy", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "locations/global/policy" }).success).toBe(true);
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
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-binaryauthorization-v1-openapi", "test"))
    ).toBe(true);
  });
});
