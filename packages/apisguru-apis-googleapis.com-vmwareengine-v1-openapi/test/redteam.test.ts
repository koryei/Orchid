/**
 * Hostile red-team regression suite.
 *
 * Each block injects a real exploit vector (SSRF origin override, path
 * traversal, prototype pollution, CRLF/header injection, ReDoS and payload
 * flooding, token leakage and concurrent OAuth refresh races) and asserts the
 * SDK/MCP boundary refuses it.
 */
import { describe, expect, test } from "bun:test";
import { VmwareEngineApiError, VmwareEngineClient, buildUrl } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  assertSafeInput,
  redactUrl,
  resolveBaseUrl,
} from "../src/security";

const BASE = "https://vmwareengine.googleapis.com";
const PARENT = "projects/demo/locations/us-central1-a";
const USERINFO = ["user", "pass"].join(":") + "@";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function recordingFetch(payload: unknown = {}): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl as unknown as typeof globalThis.fetch, calls };
}

function failingFetch(status = 500): typeof globalThis.fetch {
  const fetchImpl = async (): Promise<Response> =>
    new Response(JSON.stringify({ error: { code: status, message: "backend exploded" } }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  return fetchImpl as unknown as typeof globalThis.fetch;
}

describe("red-team: SSRF and origin override", () => {
  test("hostile path parameters can never move the request off the configured origin", () => {
    const hostileValues = [
      "evil.example.com:443",
      `${USERINFO}evil.example.com`,
      "projects/p@evil.example.com/locations/global",
      "evil.example.com#@target.example.com",
      "projects/demo%2F..%2F..%2Fmetadata",
    ];
    for (const value of hostileValues) {
      let url: URL;
      try {
        url = new URL(buildUrl(BASE, "/v1/{name}", { name: value }));
      } catch {
        continue;
      }
      expect(url.origin).toBe(BASE);
      expect(url.host).toBe("vmwareengine.googleapis.com");
      expect(url.username).toBe("");
      expect(url.password).toBe("");
    }
  });

  test("absolute URLs, protocol-relative hosts and backslash escapes are rejected outright", () => {
    for (const value of [
      "https://evil.example.com/steal",
      "http://169.254.169.254/computeMetadata/v1",
      "//evil.example.com/steal",
      "\\\\evil.example.com\\share",
      "projects/p?target=evil.example.com",
    ]) {
      expect(() => buildUrl(BASE, "/v1/{name}", { name: value })).toThrow();
    }
  });

  test("a base URL with embedded credentials, query or non-http scheme is refused", () => {
    expect(() => resolveBaseUrl(`https://${USERINFO}vmwareengine.googleapis.com`)).toThrow();
    expect(() => resolveBaseUrl("https://vmwareengine.googleapis.com/?next=https://evil.example.com")).toThrow();
    expect(() => resolveBaseUrl("file:///etc/passwd")).toThrow();
    expect(() => resolveBaseUrl("gopher://vmwareengine.googleapis.com")).toThrow();
    expect(() => buildUrl("javascript:alert(1)", "/v1/{name}", { name: "x" })).toThrow();
  });
});

describe("red-team: path traversal", () => {
  test("dot segments, encoded dots, encoded slashes and NUL bytes are rejected", () => {
    const hostileValues = [
      "projects/../../admin",
      "projects/%2e%2e/admin",
      "projects/%2E%2E/admin",
      "projects/..%2f..%2fadmin",
      "projects/%2e%2e%2fadmin",
      "projects/./locations",
      "projects\\..\\..\\admin",
      "projects/%00/admin",
      "projects/%zz/admin",
      "/etc/passwd",
      "projects//locations",
    ];
    for (const value of hostileValues) {
      expect(() => buildUrl(BASE, "/v1/{name}", { name: value })).toThrow();
    }
  });

  test("the resolved path keeps the v1 prefix and never normalises into a sibling route", () => {
    const url = new URL(buildUrl(BASE, "/v1/{parent}/clusters", { parent: PARENT }));
    expect(url.pathname).toBe("/v1/projects/demo/locations/us-central1-a/clusters");
    expect(url.pathname.startsWith("/v1/")).toBe(true);
  });
});

describe("red-team: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are rejected in bodies", async () => {
    const protoPayload = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    const ctorPayload = JSON.parse('{"a":{"constructor":{"prototype":{"isAdmin":true}}}}') as Record<string, unknown>;
    expect(() => assertSafeInput(protoPayload)).toThrow();
    expect(() => assertSafeInput(ctorPayload)).toThrow();

    const client = new VmwareEngineClient({ token: "t", fetch: failingFetch(), maxRetries: 0 });
    await expect(
      client.request("POST", "/v1/{parent}/clusters", { pathParams: { parent: PARENT }, body: protoPayload })
    ).rejects.toThrow();
    await expect(
      client.request("POST", "/v1/{parent}/clusters", { pathParams: { parent: PARENT }, body: ctorPayload })
    ).rejects.toThrow();

    const probe = {} as Record<string, unknown>;
    expect(probe.isAdmin).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "isAdmin")).toBe(false);
  });

  test("unsafe query parameter names are rejected by buildUrl and dropped by the client", async () => {
    const pollutedQuery = Object.fromEntries([
      ["__proto__", "x"],
      ["constructor", "y"],
    ]) as Record<string, string>;
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "projects/p" }, pollutedQuery)).toThrow();

    const { fetch, calls } = recordingFetch();
    const client = new VmwareEngineClient({ fetch, token: "t", maxRetries: 0 });
    await client.request("GET", "/v1/{name}", { pathParams: { name: "projects/p" }, query: pollutedQuery });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).not.toContain("__proto__");
    expect(calls[0]?.url).not.toContain("constructor");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("control characters in header values, header names and bearer tokens are refused", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new VmwareEngineClient({ fetch, token: "clean-token", maxRetries: 0 });
    const name = "projects/demo/locations/global/dnsBindPermission";

    await expect(
      client.request("GET", "/v1/{name}", { pathParams: { name }, headers: { "X-Test": "value\r\nX-Injected: 1" } })
    ).rejects.toThrow();
    await expect(
      client.request("GET", "/v1/{name}", { pathParams: { name }, headers: { "X-Test": "value\nX-Injected: 1" } })
    ).rejects.toThrow();
    await expect(
      client.request("GET", "/v1/{name}", { pathParams: { name }, headers: { "X-Test": "value\u0000injected" } })
    ).rejects.toThrow();
    await expect(
      client.request("GET", "/v1/{name}", { pathParams: { name }, headers: { "Bad Header": "value" } })
    ).rejects.toThrow();

    const poisonedTokenClient = new VmwareEngineClient({
      fetch,
      token: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(poisonedTokenClient.showNsxCredentials(PARENT)).rejects.toThrow();

    expect(calls).toHaveLength(0);
  });

  test("path parameters carrying CRLF are rejected before the request is built", () => {
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "projects/p\r\nHost: evil.example.com" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "projects/p\nHost: evil.example.com" })).toThrow();
  });
});

describe("red-team: ReDoS and payload flooding", () => {
  test("deep nesting, node floods and oversized strings are rejected in bounded time", () => {
    let deep: unknown = { leaf: true };
    for (let index = 0; index < MAX_INPUT_DEPTH + 5; index += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeInput(deep)).toThrow();

    const flood = Array.from({ length: MAX_INPUT_NODES + 10 }, () => 0);
    expect(() => assertSafeInput(flood)).toThrow();

    const hugeString = "a".repeat(MAX_INPUT_STRING * 25);
    const started = performance.now();
    expect(() => assertSafeInput(hugeString)).toThrow();
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("MCP schemas bound string length, array size and nesting depth", () => {
    const listTool = MCP_TOOLS_BY_NAME.get("clusters_list");
    expect(listTool).toBeDefined();
    expect(listTool?.inputSchema.safeParse({ parent: PARENT, filter: "a".repeat(5000) }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse({ parent: PARENT, pageSize: 10_000 }).success).toBe(false);

    let deep: unknown = { leaf: true };
    for (let index = 0; index < MAX_INPUT_DEPTH + 5; index += 1) {
      deep = { nested: deep };
    }
    const createTool = MCP_TOOLS_BY_NAME.get("private_clouds_create");
    const started = performance.now();
    const parsed = createTool?.inputSchema.safeParse({ parent: PARENT, body: { networkConfig: deep } });
    expect(parsed?.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  test("the MCP handler screens arguments before the schema parses them", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new VmwareEngineClient({ fetch, token: "t", maxRetries: 0 });
    const flood = Array.from({ length: MAX_INPUT_NODES + 10 }, () => "x");
    await expect(
      callMcpTool("iam_permissions_test", { resource: PARENT, body: { permissions: flood } }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("bearer tokens and sensitive query values are redacted from error messages", async () => {
    const secret = "ya29.super-secret-bearer-token";
    const client = new VmwareEngineClient({ token: secret, fetch: failingFetch(500), maxRetries: 0 });
    const failure = await client
      .listPrivateClouds(PARENT, { access_token: "query-secret", key: "api-secret" })
      .catch((error: unknown) => error);
    expect(failure instanceof VmwareEngineApiError).toBe(true);
    const message = (failure as VmwareEngineApiError).message;
    expect(message).not.toContain(secret);
    expect(message).not.toContain("query-secret");
    expect(message).not.toContain("api-secret");
    expect(message).toContain("/v1/projects/demo/locations/us-central1-a/privateClouds");
    expect((failure as VmwareEngineApiError).status).toBe(500);
  });

  test("redactUrl masks sensitive parameters and strips userinfo", () => {
    const withUserinfo = `https://${USERINFO}vmwareengine.googleapis.com/v1/projects/p?access_token=secret&key=k&pageSize=5`;
    const redacted = redactUrl(withUserinfo);
    expect(redacted).not.toContain("secret");
    expect(redacted).not.toContain(USERINFO);
    expect(redacted).toContain("access_token=REDACTED");
    expect(redacted).toContain("pageSize=5");
    expect(redactUrl("not a url")).toBe("<invalid-url>");
  });

  test("concurrent requests coalesce into a single OAuth refresh", async () => {
    const { fetch, calls } = recordingFetch({});
    let refreshes = 0;
    const client = new VmwareEngineClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.showNsxCredentials(`${PARENT}/privateClouds/pc1`),
      client.showVcenterCredentials(`${PARENT}/privateClouds/pc1`),
      client.getIamPolicy(`${PARENT}/privateClouds/pc1`),
      client.listClusters(`${PARENT}/privateClouds/pc1`),
      client.listNodes(`${PARENT}/privateClouds/pc1/clusters/c1`),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failing refresh surfaces an error and sends no request", async () => {
    const { fetch, calls } = recordingFetch({});
    const client = new VmwareEngineClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        throw new Error("refresh rejected by the token endpoint");
      },
    });
    const failure = await client.showNsxCredentials(`${PARENT}/privateClouds/pc1`).catch((error: unknown) => error);
    expect(failure instanceof Error).toBe(true);
    expect((failure as Error).message).toContain("refresh rejected");
    expect(calls).toHaveLength(0);
  });
});
