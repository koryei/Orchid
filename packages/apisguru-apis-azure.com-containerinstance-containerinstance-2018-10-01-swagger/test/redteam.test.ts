import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerInstanceClient,
  SDK_ENDPOINTS,
  assertSafePathValue,
  redactSecrets,
  stripPollution,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "demo";
const GROUP = "demo1";
const SECRET_TOKEN = "eyJhbGciOiJIUzI1NiJ9.super-secret-token-value.sig";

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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

function neverFetch(): FetchLike {
  return async () => {
    throw new Error("network must not be reached");
  };
}

describe("redteam: SSRF and origin override", () => {
  test("rejects scheme downgrades, embedded credentials and spoofed hosts in baseUrl", () => {
    expect(() => new ContainerInstanceClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new ContainerInstanceClient({ baseUrl: "gopher://evil.test" })).toThrow("Unsupported protocol");
    expect(() => new ContainerInstanceClient({ baseUrl: "https://user:pass@evil.test" })).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new ContainerInstanceClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("absolute-path override cannot escape the configured origin", () => {
    const client = new ContainerInstanceClient({ fetch: neverFetch() });
    const url = client.buildUrl("/providers/Microsoft.ContainerInstance/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
  });

  test("blocks Host/Origin/forwarded header overrides", () => {
    expect(() => new ContainerInstanceClient({ headers: { Host: "evil.test" } })).toThrow("Header override blocked");
    expect(() => new ContainerInstanceClient({ headers: { "X-Forwarded-Host": "evil.test" } })).toThrow(
      "Header override blocked"
    );
    expect(() => new ContainerInstanceClient({ headers: { Origin: "https://evil.test" } })).toThrow(
      "Header override blocked"
    );
  });
});

describe("redteam: path traversal", () => {
  const vectors = ["..", ".", "../", "..%2f", "%2e%2e%2f", "%252e%252e%252f", "a/b", "a\\b", "..\\"];

  test("rejects traversal and encoded-slash vectors without touching the network", async () => {
    const client = new ContainerInstanceClient({ fetch: neverFetch(), maxRetries: 0 });
    for (const vector of vectors) {
      await expect(client.getContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, vector)).rejects.toThrow();
    }
  });

  test("assertSafePathValue rejects traversal, encoded slashes and malformed encodings", () => {
    for (const vector of vectors) {
      expect(() => assertSafePathValue("containerGroupName", vector)).toThrow();
    }
    expect(() => assertSafePathValue("containerGroupName", "%zz")).toThrow("malformed percent-encoding");
    expect(() => assertSafePathValue("containerGroupName", "bad\nvalue")).toThrow("control characters");
    expect(() => assertSafePathValue("containerGroupName", "safe-name_1")).not.toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__/constructor/prototype from decoded responses", async () => {
    const payload = '{"ok":true,"__proto__":{"polluted":"yes"},"nested":{"constructor":{"prototype":{"x":1}}}}';
    const { fetch } = mockFetch(() => new Response(payload, { status: 200 }));
    const client = new ContainerInstanceClient({ fetch });
    const result = await client.listOperations();
    const record = result as Record<string, unknown>;
    expect(record.ok).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(record, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(record)).toBeNull();
    expect(JSON.stringify(record)).not.toContain("polluted");
  });

  test("stripPollution drops polluting keys recursively and refuses tampered prototypes", () => {
    const input = JSON.parse('{"a":[{"__proto__":{"bad":1},"keep":2}]}') as { a: Record<string, unknown>[] };
    const cleaned = stripPollution(input) as { a: { keep: number }[] };
    expect(cleaned.a[0]?.keep).toBe(2);
    expect(JSON.stringify(cleaned)).not.toContain("bad");

    const tampered = Object.create({ inherited: true }) as Record<string, unknown>;
    tampered.own = 1;
    expect(() => stripPollution(tampered)).toThrow("Prototype tampering rejected");

    const root: Record<string, unknown> = {};
    let deep = root;
    for (let i = 0; i < 70; i += 1) {
      const next: Record<string, unknown> = {};
      deep.inner = next;
      deep = next;
    }
    expect(() => stripPollution(root)).toThrow("Payload nesting too deep");
  });

  test("rejects polluting query keys and never serializes polluting body keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ContainerInstanceClient({ fetch });
    const pollutingQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers", pollutingQuery)).toThrow("Prototype pollution key rejected");
    expect(() => client.buildUrl("/providers", { "bad key": "x" })).toThrow("Invalid query parameter name");

    const payload = JSON.parse('{"name":"demo1","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await client.createOrUpdateContainerGroup(SUBSCRIPTION, RESOURCE_GROUP, GROUP, payload);
    expect(calls[0]?.body ?? "").not.toContain("__proto__");
    expect(calls[0]?.body ?? "").not.toContain("polluted");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and control characters in tokens and headers", () => {
    expect(() => new ContainerInstanceClient({ token: "abc\r\nX-Injected: 1" })).toThrow(
      "Invalid control character in header value"
    );
    expect(() => new ContainerInstanceClient({ token: "abc\u0000def" })).toThrow();
    expect(() => new ContainerInstanceClient({ token: "" })).toThrow("Invalid auth token");
    expect(() => new ContainerInstanceClient({ headers: { "X-Test": "a\r\nB: c" } })).toThrow(
      "Invalid control character in header value"
    );
    expect(() => new ContainerInstanceClient({ headers: { "Bad Header": "v" } })).toThrow("Invalid header name");
  });

  test("rejects CRLF in query values and request paths", () => {
    const client = new ContainerInstanceClient({ fetch: neverFetch() });
    expect(() => client.buildUrl("/providers", { tail: "1\r\nX: y" })).toThrow("control characters");
    expect(() => client.buildUrl("/providers\r\nX: y")).toThrow("Invalid request path");
    expect(() => client.buildUrl("/providers", { tail: "9".repeat(5000) })).toThrow("exceeds 4096 characters");
  });

  test("emits exactly one Authorization header without injected pairs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ContainerInstanceClient({ fetch, token: "clean-token", headers: { "X-Trace": "abc" } });
    await client.listOperations();
    const headers = calls[0]?.headers;
    expect(headers?.get("Authorization")).toBe("Bearer clean-token");
    expect(headers?.get("X-Trace")).toBe("abc");
    expect(headers?.get("X-Injected")).toBeNull();
  });
});

describe("redteam: ReDoS and oversized MCP payloads", () => {
  test("rejects oversized strings, deep nesting and huge maps in Zod schemas", () => {
    const tools = createMcpTools(new ContainerInstanceClient({ fetch: neverFetch() }));
    const get = tools.find((tool) => tool.name === "container_groups_get");
    if (!get) {
      throw new Error("container_groups_get tool missing");
    }
    expect(
      get.inputSchema.safeParse({
        subscriptionId: "s".repeat(300),
        resourceGroupName: "rg",
        containerGroupName: "g",
      }).success
    ).toBe(false);
    expect(
      get.inputSchema.safeParse({ subscriptionId: "sub", resourceGroupName: "rg", containerGroupName: "g\r\nX: y" })
        .success
    ).toBe(false);

    const create = tools.find((tool) => tool.name === "container_groups_create_or_update");
    if (!create) {
      throw new Error("container_groups_create_or_update tool missing");
    }
    const deepRoot: Record<string, unknown> = {};
    let cursor = deepRoot;
    for (let i = 0; i < 40; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    const polluted = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"rg","containerGroupName":"g","body":{"properties":{"__proto__":{"x":1}}}}'
    );
    expect(create.inputSchema.safeParse(polluted).success).toBe(false);
    expect(
      create.inputSchema.safeParse({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        containerGroupName: "g",
        body: { properties: deepRoot },
      }).success
    ).toBe(false);

    const hugeTags: Record<string, string> = {};
    for (let i = 0; i < 200; i += 1) {
      hugeTags[`k${i}`] = "v";
    }
    expect(
      create.inputSchema.safeParse({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        containerGroupName: "g",
        body: { tags: hugeTags },
      }).success
    ).toBe(false);
  });

  test("bounded regex work on adversarial input stays fast", () => {
    const start = Date.now();
    expect(() => assertSafePathValue("p", "%2e%2e%2f".repeat(50))).toThrow();
    expect(() => assertSafePathValue("p", "%2e".repeat(200))).not.toThrow();
    expect(() => assertSafePathValue("p", "a".repeat(250))).not.toThrow();
    expect(Date.now() - start).toBeLessThan(1000);
  });

  test("tool handlers never execute on invalid schemas", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new ContainerInstanceClient({ fetch }));
    const result = await server.callTool("container_groups_get", {
      subscriptionId: "sub",
      resourceGroupName: "../escape",
      containerGroupName: GROUP,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redacts bearer tokens and secrets from error bodies and messages", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: "denied", password: "hunter2", echo: `token=${SECRET_TOKEN}` }, 403)
    );
    const client = new ContainerInstanceClient({ fetch, token: SECRET_TOKEN, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const serialized = `${error.message} ${JSON.stringify(error.body)}`;
      expect(serialized).not.toContain(SECRET_TOKEN);
      expect(serialized).not.toContain("hunter2");
      expect(serialized).toContain("[REDACTED]");
    }
  });

  test("redactSecrets masks bearer headers and secret JSON fields", () => {
    const out = redactSecrets('Authorization: Bearer abc.def.ghi {"password":"p","token":"t"}', ["abc.def.ghi"]);
    expect(out).not.toContain("abc.def.ghi");
    expect(out).not.toContain('"password":"p"');
    expect(out).toContain("[REDACTED]");
  });

  test("concurrent calls share a single OAuth refresh (no token race)", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ContainerInstanceClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    expect(new Set(calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
  });

  test("malformed provider tokens are rejected instead of being sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ContainerInstanceClient({
      fetch,
      tokenProvider: async () => "bad\r\nInjected: 1",
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid control character in header value");
    expect(calls).toHaveLength(0);
  });

  test("full parity is preserved after hardening", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(MCP_TOOLS).toHaveLength(16);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});
