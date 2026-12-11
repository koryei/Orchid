import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  RefreshLock,
  SDK_ENDPOINTS,
  SecurityError,
  assertSafePath,
  buildInputSchema,
  createMcpServer,
  fillPathParams,
  pathParams,
  redactSecrets,
  type FetchLike,
} from "../src/index";

interface Recorded {
  url: string;
  headers: Headers;
  body: string;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SECRET = "sandbox-secret-do-not-leak-0123456789";

describe("redteam: SSRF / origin override", () => {
  test("refuses absolute, protocol-relative and backslash origin overrides", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, baseUrl: "https://production.plaid.com" });
    for (const hostile of [
      "https://evil.test/accounts/get",
      "//evil.test/accounts/get",
      "/\\evil.test/accounts/get",
      "/accounts/../admin/get",
    ]) {
      await expect(client.callPath("POST", hostile, {})).rejects.toBeInstanceOf(Error);
    }
    expect(calls).toHaveLength(0);
    expect(() => client.buildUrl("//evil.test/item/get")).toThrow(SecurityError);
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@production.plaid.com" }).buildUrl("/item/get")).toThrow(
      SecurityError
    );
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments and encoded separators", () => {
    for (const hostile of ["/a/../../etc/passwd", "/a/%2e%2e/b", "/a%2fb", "/a%5c..%5cb", "/a/./b/../.."]) {
      expect(() => assertSafePath(hostile)).toThrow(SecurityError);
    }
    expect(assertSafePath("/item/get")).toBe("/item/get");
  });

  test("path parameters are validated, encoded and required", () => {
    for (const hostile of ["../../etc/passwd", "..%2fadmin", "a%5cb", "https://evil.test", "bad\u0000value"]) {
      expect(() => fillPathParams("/institutions/{institution_id}/item", { institution_id: hostile })).toThrow(
        SecurityError
      );
    }
    expect(() => fillPathParams("/institutions/{institution_id}/item", {})).toThrow(/Missing path parameter/);
    expect(fillPathParams("/institutions/{institution_id}/item", { institution_id: "ins 1" })).toBe(
      "/institutions/ins%201/item"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON.parse payload with __proto__ is refused before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.call("itemGet", polluted as never)).rejects.toThrow(/Forbidden key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    await expect(client.call("itemGet", ctor as never)).rejects.toThrow(/Forbidden key/);
  });

  test("MCP body schema rejects __proto__ and constructor.prototype", () => {
    const schema = buildInputSchema("/item/get");
    const bad = JSON.parse('{"body":{"__proto__":{"x":1}}}');
    expect(schema.safeParse(bad).success).toBe(false);
    const nested = JSON.parse('{"body":{"a":{"constructor":{"prototype":{"x":1}}}}}');
    expect(schema.safeParse(nested).success).toBe(false);
    expect(schema.safeParse({ body: { access_token: "tok" } }).success).toBe(true);
  });
});

describe("redteam: CRLF / header injection", () => {
  test("refuses CRLF in custom headers and in credentials", async () => {
    const { fetch, calls } = mockFetch();
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(injected.call("itemGet", {})).rejects.toThrow(/Invalid CRLF sequence/);
    const secretInjected = new OrchidClient({ fetch, secret: "s\r\nX-Evil: 1" });
    await expect(secretInjected.call("itemGet", {})).rejects.toThrow(/Invalid CRLF sequence/);
    const badName = new OrchidClient({ fetch, headers: { "X Bad\r\n": "v" } });
    await expect(badName.call("itemGet", {})).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS / oversized payload and deep nesting", () => {
  test("refuses deeply nested and oversized documents quickly", () => {
    const schema = buildInputSchema("/item/get");
    let deep: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(schema.safeParse({ body: deep }).success).toBe(false);
    const wide = JSON.parse(`{"a":"${"x".repeat(9 * 1024 * 1024)}"}`) as Record<string, unknown>;
    expect(schema.safeParse({ body: wide }).success).toBe(false);
    const cyclic: Record<string, unknown> = { ok: true };
    cyclic.self = cyclic;
    expect(schema.safeParse({ body: cyclic }).success).toBe(false);
  });

  test("path parameter schemas bound length and refuse traversal values", () => {
    const schema = buildInputSchema("/institutions/{institution_id}/item/{item_id}");
    expect(pathParams("/institutions/{institution_id}/item/{item_id}")).toEqual([
      "institution_id",
      "item_id",
    ]);
    const ok = schema.safeParse({
      body: {},
      params: { institution_id: "ins_1", item_id: "item_1" },
    });
    expect(ok.success).toBe(true);
    const traversal = schema.safeParse({
      body: {},
      params: { institution_id: "..%2f..%2fadmin", item_id: "item_1" },
    });
    expect(traversal.success).toBe(false);
    const huge = schema.safeParse({
      body: {},
      params: { institution_id: "i".repeat(4096), item_id: "item_1" },
    });
    expect(huge.success).toBe(false);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("error messages never contain the secret", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected secret ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: failing, secret: SECRET, maxRetries: 0 });
    const error = await client.call("itemGet", {}).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    const message = error instanceof Error ? error.message : String(error);
    expect(message.includes(SECRET)).toBe(false);
    expect(message.includes("[REDACTED]")).toBe(true);
    expect(redactSecrets(`token=${SECRET}`, [SECRET]).includes(SECRET)).toBe(false);
  });

  test("concurrent refreshes coalesce into one call and recover after failure", async () => {
    const lock = new RefreshLock();
    let started = 0;
    let release: (value: string) => void = () => undefined;
    const factory = (): Promise<string> => {
      started += 1;
      return new Promise<string>((resolve) => {
        release = resolve;
      });
    };
    const pending = [lock.refresh(factory), lock.refresh(factory), lock.refresh(factory)];
    expect(started).toBe(1);
    release("fresh-token");
    expect(await Promise.all(pending)).toEqual(["fresh-token", "fresh-token", "fresh-token"]);

    const client = new OrchidClient({});
    let attempts = 0;
    const failing = (): Promise<string> => {
      attempts += 1;
      return Promise.reject(new Error(`refresh failed for ${SECRET}`));
    };
    const raced = await Promise.allSettled([client.refreshToken(failing), client.refreshToken(failing)]);
    expect(attempts).toBe(1);
    for (const outcome of raced) {
      expect(outcome.status).toBe("rejected");
      if (outcome.status === "rejected") {
        expect(String(outcome.reason).includes(SECRET)).toBe(false);
      }
    }
    const recovered = await client.refreshToken(() => Promise.resolve("next-token"));
    expect(recovered).toBe("next-token");
  });

  test("MCP tool errors are redacted and unknown tools do not echo input", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`boom ${SECRET}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: failing, secret: SECRET, maxRetries: 0 }));
    const tool = server.listTools().find((entry) => entry.name === "post_item_get");
    expect(tool).toBeDefined();
    const result = await server.callTool("post_item_get", { body: { access_token: "tok" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(SECRET)).toBe(false);
    const unknown = await server.callTool(`missing-${SECRET}`, {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text.includes(SECRET)).toBe(false);
  });
});

describe("redteam: manifest integrity", () => {
  test("every manifest path passes the traversal filter", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(assertSafePath(endpoint.path)).toBe(endpoint.path);
    }
  });
});
