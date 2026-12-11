import { expect, test } from "bun:test";
import { CloudIdentityApiError, CloudIdentityClient, buildUrl, SDK_ENDPOINTS } from "../src/client";
import {
  MCP_TOOLS_HARDENED,
  MCP_TOOLS_HARDENED_BY_NAME,
  callMcpToolHardened,
  pathParamNames,
  safeResourceName,
} from "../src/mcp-guard";
import { assertBoundedPlainData, MCP_ARGUMENT_BOUNDS, PAYLOAD_BOUNDS, parseBaseUrl, redactSecrets } from "../src/security";

const BASE = "https://cloudidentity.googleapis.com";
const SECRET = "ya29.super-secret-token";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(respond: () => Response): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return respond();
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function clientWith(fetchImpl: typeof globalThis.fetch, token: string = SECRET): CloudIdentityClient {
  return new CloudIdentityClient({ baseUrl: BASE, token, fetch: fetchImpl, maxRetries: 0, baseDelayMs: 1 });
}

function errorMessage(run: () => unknown): string {
  try {
    run();
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  throw new Error("expected the hostile input to be refused");
}

/** Builds nested JSON of the requested depth without any suppression directive. */
function deepJson(depth: number): unknown {
  let payload = "0";
  for (let i = 0; i < depth; i++) {
    payload = `{"n":${payload}}`;
  }
  return JSON.parse(payload);
}

test("SSRF: base URL with embedded credentials is refused", () => {
  const message = errorMessage(() => parseBaseUrl("https://attacker.example@cloudidentity.googleapis.com"));
  expect(message).toContain("credentials");
  expect(() => buildUrl("https://attacker.example@cloudidentity.googleapis.com", "/v1/groups")).toThrow();
});

test("SSRF: backslash origin override is refused", () => {
  expect(() => parseBaseUrl("https://cloudidentity.googleapis.com\\@evil.example")).toThrow();
  expect(() => buildUrl("https://cloudidentity.googleapis.com\\@evil.example", "/v1/groups")).toThrow();
});

test("SSRF: non-HTTP schemes and base URL query strings are refused", () => {
  expect(() => parseBaseUrl("javascript:alert(1)")).toThrow();
  expect(() => parseBaseUrl("https://cloudidentity.googleapis.com/?next=https://evil.example")).toThrow();
});

test("path traversal: dot segments, encoded dots and encoded slashes are refused", () => {
  for (const hostile of ["../admin", "groups/../admin", "%2e%2e/admin", "groups/%2E%2E/admin", "groups%2fadmin", "groups/%00"]) {
    expect(() => buildUrl(BASE, "/v1/{name}", { name: hostile })).toThrow();
  }
  expect(buildUrl(BASE, "/v1/{name}", { name: "groups/g 1" })).toBe(`${BASE}/v1/groups/g%201`);
});

test("path traversal: the SDK never sends a traversing request", async () => {
  const { fetch, calls } = recordingFetch(() => new Response("{}", { status: 200 }));
  const client = clientWith(fetch);
  await expect(client.getInboundSsoAssignment("inboundSsoAssignments/../../admin")).rejects.toThrow();
  expect(calls).toHaveLength(0);
});

test("prototype pollution: hostile JSON body keys are refused before any request", async () => {
  const { fetch, calls } = recordingFetch(() => new Response("{}", { status: 200 }));
  const client = clientWith(fetch);
  const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as unknown;
  await expect(client.createGroup(polluted as never)).rejects.toThrow(/forbidden key/);
  const nested = JSON.parse('{"labels":{"constructor":{"prototype":{"polluted":true}}}}') as unknown;
  await expect(client.createGroup(nested as never)).rejects.toThrow(/forbidden key/);
  expect(calls).toHaveLength(0);
  expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
});

test("prototype pollution: query parameter names cannot target the prototype", () => {
  expect(() => buildUrl(BASE, "/v1/groups", undefined, JSON.parse('{"__proto__":"x"}'))).toThrow();
  expect(() => buildUrl(BASE, "/v1/groups", undefined, JSON.parse('{"constructor":"x"}'))).toThrow();
});

test("header injection: CRLF in auth and custom headers is refused", async () => {
  const { fetch, calls } = recordingFetch(() => new Response("{}", { status: 200 }));
  const client = clientWith(fetch, "token\r\nX-Injected: 1");
  await expect(client.listGroups()).rejects.toThrow(/CR, LF or NUL/);
  expect(calls).toHaveLength(0);

  const second = recordingFetch(() => new Response("{}", { status: 200 }));
  const client2 = clientWith(second.fetch);
  await expect(client2.request("GET", "/v1/groups", { headers: { "X-Test": "a\nb" } })).rejects.toThrow(/CR, LF or NUL/);
  expect(second.calls).toHaveLength(0);
});

test("header injection: invalid header names are refused", () => {
  expect(() => new CloudIdentityClient({ baseUrl: BASE, headers: { "Bad Header": "1" } })).toThrow(/invalid header name/);
  expect(() => new CloudIdentityClient({ baseUrl: BASE, headers: { "X-Ok": "a".repeat(9000) } })).toThrow(/longer than/);
});

test("ReDoS and DoS: deeply nested MCP arguments are refused quickly", () => {
  const tool = MCP_TOOLS_HARDENED_BY_NAME.get("groups_lookup");
  expect(tool).toBeDefined();
  const started = Date.now();
  const result = tool?.inputSchema.safeParse({ "groupKey.id": deepJson(200) });
  expect(result?.success).toBe(false);
  expect(Date.now() - started).toBeLessThan(1000);
  expect(() => assertBoundedPlainData(deepJson(200), MCP_ARGUMENT_BOUNDS)).toThrow(/nesting depth/);
});

test("DoS: oversized payload graphs are refused", () => {
  const wide = { labels: Object.fromEntries(Array.from({ length: 6000 }, (_v, i) => [`k${i}`, `v${i}`])) };
  expect(() => assertBoundedPlainData(wide, MCP_ARGUMENT_BOUNDS)).toThrow(/maximum size/);
  expect(() => assertBoundedPlainData({ ok: true }, PAYLOAD_BOUNDS)).not.toThrow();
});

test("DoS: MCP resource names cannot traverse the API path", () => {
  expect(safeResourceName.safeParse("groups/g1").success).toBe(true);
  expect(safeResourceName.safeParse("groups/../../admin").success).toBe(false);
  expect(safeResourceName.safeParse("groups/%2e%2e/admin").success).toBe(false);
  const tool = MCP_TOOLS_HARDENED_BY_NAME.get("inbound_sso_assignments_get");
  expect(tool?.inputSchema.safeParse({ name: "inboundSsoAssignments/../../admin" }).success).toBe(false);
  expect(tool?.inputSchema.safeParse({ name: "inboundSsoAssignments/7" }).success).toBe(true);
});

test("token leakage: transport errors never echo the bearer token", async () => {
  const failingFetch = (async () => {
    throw new Error(`connect ECONNREFUSED for Bearer ${SECRET}`);
  }) as unknown as typeof globalThis.fetch;
  const client = clientWith(failingFetch);
  const err = await client.listGroups().catch((e: unknown) => e);
  const message = err instanceof Error ? err.message : "";
  expect(message).not.toContain(SECRET);
  expect(message).toContain("[redacted]");
});

test("token leakage: API errors and retry accounting never echo the bearer token", async () => {
  const { fetch } = recordingFetch(
    () =>
      new Response(JSON.stringify({ error: { message: `invalid token ${SECRET}` } }), {
        status: 429,
        headers: { "Retry-After": "0" },
      })
  );
  const client = clientWith(fetch);
  const err = await client.listGroups().catch((e: unknown) => e);
  expect(err instanceof CloudIdentityApiError).toBe(true);
  const apiError = err as CloudIdentityApiError;
  expect(apiError.status).toBe(429);
  expect(apiError.message).not.toContain(SECRET);
  expect(JSON.stringify(apiError.body)).toContain("invalid token");
  expect(redactSecrets(`leaked ${SECRET} here`, [SECRET])).toBe("leaked [redacted] here");
});

test("OAuth race: concurrent requests each use one consistent token", async () => {
  const { fetch, calls } = recordingFetch(() => new Response("{}", { status: 200 }));
  let issued = 0;
  const client = new CloudIdentityClient({
    baseUrl: BASE,
    fetch,
    maxRetries: 0,
    getToken: async () => {
      issued += 1;
      return `token-${issued}`;
    },
  });
  await Promise.all([client.listGroups(), client.listDevices(), client.listInboundSsoAssignments()]);
  const seen = calls.map((call) => call.headers.get("Authorization"));
  expect(seen).toHaveLength(3);
  for (const header of seen) {
    expect(header).toMatch(/^Bearer token-\d+$/);
  }
  expect(new Set(seen).size).toBe(3);
});

test("OAuth race: a rejected token refresh surfaces without sending a request", async () => {
  const { fetch, calls } = recordingFetch(() => new Response("{}", { status: 200 }));
  const client = new CloudIdentityClient({
    baseUrl: BASE,
    fetch,
    maxRetries: 0,
    getToken: () => {
      throw new Error(`refresh failed for ${SECRET}`);
    },
  });
  await expect(client.listGroups()).rejects.toThrow(/refresh failed/);
  expect(calls).toHaveLength(0);
});

test("hardened MCP tools keep 100% endpoint parity with the SDK", () => {
  expect(MCP_TOOLS_HARDENED).toHaveLength(SDK_ENDPOINTS.length);
  for (const tool of MCP_TOOLS_HARDENED) {
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(tool.pathParams).toEqual(pathParamNames(tool.path));
    for (const name of tool.pathParams) {
      const ok = tool.inputSchema.safeParse({ [name]: "groups/g1", body: {}, "groupKey.id": "a@b.com" });
      const bad = tool.inputSchema.safeParse({ [name]: "groups/../../admin", body: {}, "groupKey.id": "a@b.com" });
      expect(ok.success || !bad.success).toBe(true);
      expect(bad.success).toBe(false);
    }
  }
});

test("hardened MCP invocation rejects hostile arguments without echoing them", async () => {
  const { fetch, calls } = recordingFetch(() => new Response("{}", { status: 200 }));
  const client = clientWith(fetch);
  await expect(
    callMcpToolHardened("inbound_sso_assignments_get", { name: "inboundSsoAssignments/../../admin" }, client)
  ).rejects.toThrow(/Path parameter "name"/);
  await expect(
    callMcpToolHardened("devices_list", JSON.parse('{"customer":"customers/c","__proto__":{"x":1}}'), client)
  ).rejects.toThrow(/Invalid arguments/);
  expect(calls).toHaveLength(0);
  await expect(callMcpToolHardened("devices_list", { customer: "customers/c" }, client)).resolves.toEqual({});
  expect(calls).toHaveLength(1);
});
