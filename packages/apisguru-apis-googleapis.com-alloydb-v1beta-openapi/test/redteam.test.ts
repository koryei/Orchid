import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type Method } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { isUnsafePathValue, sanitizeJson } from "../src/safety";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function sdk(client: OrchidClient, name: string): Method {
  const table = client as unknown as Record<string, Method>;
  const found = table[name];
  if (!found) {
    throw new Error(`missing SDK method ${name}`);
  }
  return found;
}

const PARENT = "projects/demo/locations/us-central1";
const INSTANCE = `${PARENT}/clusters/primary/instances/read-1`;
const ORIGIN = "https://alloydb.googleapis.com";

/** Build an attacker-controlled JSON value without a type suppression. */
function hostile(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

describe("redteam: SSRF and origin pinning", () => {
  test("a path cannot move the request to another host", () => {
    const client = new OrchidClient();
    for (const path of ["//evil.example/steal", "/v1beta/x@evil.example", "/v1beta/x?next=https://evil.example"]) {
      const url = client.buildUrl(path);
      expect(url.origin).toBe(ORIGIN);
      expect(url.host).toBe("alloydb.googleapis.com");
    }
  });

  test("non-HTTP API roots are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v1beta/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/v1beta/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments are refused in plain, encoded and double-encoded form", async () => {
    const { fetch } = mockFetch(() => json({}));
    const list = sdk(new OrchidClient({ fetch, maxRetries: 0 }), "projectsLocationsClustersList");
    for (const value of ["../../admin", "%2e%2e/secret", "%252e%252e%252fadmin", "projects/./locations"]) {
      await expect(list(value)).rejects.toThrow("Path traversal blocked");
    }
  });

  test("control characters and backslashes are refused in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const list = sdk(new OrchidClient({ fetch, maxRetries: 0 }), "projectsLocationsClustersList");
    await expect(list("projects\\..\\admin")).rejects.toThrow("Unsafe character");
    await expect(list("projects/demo\nlocations")).rejects.toThrow("Unsafe character");
    expect(isUnsafePathValue("projects/demo/locations/us-central1")).toBe(false);
  });

  test("ordinary resource names keep working", async () => {
    const { fetch, calls } = mockFetch(() => json({ clusters: [] }));
    await sdk(new OrchidClient({ fetch }), "projectsLocationsClustersList")(PARENT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${PARENT}/clusters`);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in a request body are refused and nothing leaks to Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const create = sdk(new OrchidClient({ fetch, maxRetries: 0 }), "projectsLocationsBackupsCreate");
    await expect(
      create(PARENT, hostile('{"__proto__":{"polluted":true}}'), { backupId: "b1" })
    ).rejects.toThrow("forbidden key");
    await expect(
      create(PARENT, hostile('{"a":{"constructor":{"prototype":{"polluted":true}}}}'), { backupId: "b1" })
    ).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitising drops polluting keys and keeps real data", () => {
    const cleaned = sanitizeJson(hostile('{"__proto__":{"x":1},"keep":2,"nested":[{"prototype":1},{"ok":true}]}'));
    expect(cleaned).toEqual({ keep: 2, nested: [{}, { ok: true }] });
    expect(Object.keys(cleaned as Record<string, unknown>)).not.toContain("__proto__");
  });

  test("a __proto__ query parameter is never put on the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await sdk(client, "projectsLocationsList")(PARENT, hostile('{"__proto__":"x","pageSize":2}'));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("pageSize")).toBe("2");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("redteam: header injection", () => {
  test("CRLF in a header name is refused", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace\r\nInjected": "1" }, maxRetries: 0 });
    await expect(sdk(client, "projectsLocationsList")(PARENT)).rejects.toThrow("Invalid header name");
  });

  test("CRLF in the bearer token is refused and the token is never echoed", async () => {
    const token = "abc\r\nX-Injected: 1";
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await sdk(client, "projectsLocationsList")(PARENT).catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).toContain("Invalid CRLF sequence");
    expect(message).not.toContain("X-Injected");
  });
});

describe("redteam: payload limits and schema abuse", () => {
  test("deeply nested bodies are refused before serialisation", async () => {
    const { fetch } = mockFetch(() => json({}));
    const create = sdk(new OrchidClient({ fetch, maxRetries: 0 }), "projectsLocationsBackupsCreate");
    let deep: unknown = { leaf: true };
    for (let level = 0; level < 40; level += 1) {
      deep = { child: deep };
    }
    await expect(create(PARENT, deep, { backupId: "b1" })).rejects.toThrow("nesting too deep");
  });

  test("oversized bodies are refused", async () => {
    const { fetch } = mockFetch(() => json({}));
    const create = sdk(new OrchidClient({ fetch, maxRetries: 0 }), "projectsLocationsBackupsCreate");
    await expect(create(PARENT, { displayName: "a".repeat(300_000) }, { backupId: "b1" })).rejects.toThrow(
      "Payload string too long"
    );
  });

  test("MCP schemas bound string length and reject polluting bodies", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const list = tools.find((tool) => tool.name === "backups_list");
    if (!list) {
      throw new Error("backups_list tool missing");
    }
    expect(list.inputSchema.safeParse({ parent: "a".repeat(5_000) }).success).toBe(false);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluted = await server.callTool("clusters_instances_restart", {
      name: INSTANCE,
      body: hostile('{"__proto__":{"polluted":true}}'),
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("forbidden key");
  });

  test("long adversarial path values are classified in linear time", () => {
    const started = Date.now();
    const samples = [`${".".repeat(20_000)}/`, `%2e${"%2e".repeat(20_000)}`, "a/".repeat(20_000)];
    for (const sample of samples) {
      expect(typeof isUnsafePathValue(sample)).toBe("boolean");
    }
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("transport errors never echo the access token", async () => {
    const token = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED while sending ${token}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await sdk(client, "projectsLocationsList")(PARENT).catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });

  test("MCP tool errors redact tokens echoed by the transport", async () => {
    const token = "leak-me-token-value";
    const fetchImpl: FetchLike = async (input) => {
      const url = new URL(String(input));
      throw new Error(`upstream rejected ${url.searchParams.get("access_token") ?? "none"}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("clusters_instances_restart", {
      name: INSTANCE,
      accessToken: token,
      body: { validateOnly: true },
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(token);
    expect(text).toContain("[redacted]");
  });

  test("concurrent calls each send exactly one bearer header and never leak it", async () => {
    const token = "concurrent-secret-token";
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: token });
    const list = sdk(client, "projectsLocationsList");
    const results = await Promise.allSettled([list(PARENT), list(PARENT), list(PARENT), list(PARENT)]);
    expect(results.every((entry) => entry.status === "fulfilled")).toBe(true);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${token}`);
      expect(call.headers.get("Authorization")?.split("Bearer")).toHaveLength(2);
    }
  });
});
