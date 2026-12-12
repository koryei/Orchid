import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { hasUnsafeStructure } from "../src/guards";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SECRET = "super-secret-token-value";
const IMAGES_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images";
const RG_IMAGES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/images";

describe("redteam: SSRF and origin override", () => {
  test("rejects an absolute-URL path parameter that would swap the host", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    expect(() =>
      client.buildUrl(IMAGES_TEMPLATE, { path: { subscriptionId: "https://evil.test/steal" } })
    ).toThrow(/Invalid path parameter/);
  });

  test("rejects a protocol-relative host override in a path parameter", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    expect(() =>
      client.buildUrl(IMAGES_TEMPLATE, { path: { subscriptionId: "//evil.test/steal" } })
    ).toThrow(/Invalid path parameter/);
  });

  test("rejects cross-origin nextLink pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: ["a"], nextLink: "https://evil.test/next?page=2" }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAll("Images_List", { path: { subscriptionId: "s" } })).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects a non-http nextLink scheme", async () => {
    const { fetch } = mockFetch(() => json({ value: ["a"], nextLink: "ftp://evil.test/next" }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAll("Images_List", { path: { subscriptionId: "s" } })).rejects.toThrow(
      /Unsupported protocol/
    );
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-dot traversal and separators in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    for (const attack of ["../../subscriptions/other", "..%2f..%2fsecrets", "a/b", "a\\b", "%2e%2e", ".."]) {
      expect(() =>
        client.buildUrl(RG_IMAGES_TEMPLATE, { path: { subscriptionId: "s", resourceGroupName: attack } })
      ).toThrow(/Invalid path parameter/);
    }
  });

  test("keeps a benign value single-encoded inside its own segment", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    const url = client.buildUrl(RG_IMAGES_TEMPLATE, {
      path: { subscriptionId: "s", resourceGroupName: "my rg" },
    });
    expect(url.pathname).toBe("/subscriptions/s/resourceGroups/my%20rg/providers/Microsoft.Compute/images");
    expect(url.origin).toBe("https://management.azure.com");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype in a request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub" });
    const protoAttack = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const ctorAttack = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    for (const body of [protoAttack, ctorAttack]) {
      await expect(
        client.call("AvailabilitySets_CreateOrUpdate", {
          path: { resourceGroupName: "rg", availabilitySetName: "s" },
          body,
        })
      ).rejects.toThrow(/Unsafe property name rejected/);
    }
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects a polluted query parameter name", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations", { query })).toThrow(
      /Unsafe query parameter name rejected/
    );
  });

  test("the structural guard flags polluted and benign input correctly", () => {
    expect(hasUnsafeStructure(JSON.parse('{"__proto__":{"polluted":true}}'))).toBe(true);
    expect(hasUnsafeStructure(JSON.parse('{"a":{"constructor":{"prototype":{}}}}'))).toBe(true);
    expect(hasUnsafeStructure({ location: "westus", tags: { env: "dev" } })).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in the auth token", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, token: "abc\r\nX-Injected: 1" });
    await expect(client.call("Operations_List")).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in custom header keys and values", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const badValue = new OrchidClient({ fetch, headers: { "X-Trace": "a\nb" } });
    await expect(badValue.call("Operations_List")).rejects.toThrow(/CRLF/);
    const badKey = new OrchidClient({ fetch, headers: { "X-Trace\r\nX-Evil": "1" } });
    await expect(badKey.call("Operations_List")).rejects.toThrow(/CRLF/);
  });

  test("rejects control characters in query parameter names", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/providers/Microsoft.Compute/operations", { query: { "a\r\nb": "1" } })
    ).toThrow(/Invalid query parameter name/);
  });

  test("copies caller headers so later mutation cannot change requests", async () => {
    const headers: Record<string, string> = { "X-Trace": "1" };
    const client = new OrchidClient({ headers });
    headers["X-Trace"] = "2";
    const recorded: Headers[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      recorded.push(new Headers(init?.headers));
      return json({});
    };
    const other = new OrchidClient({ headers: { "X-Trace": "1" }, fetch: fetchImpl });
    await other.call("Operations_List");
    expect(recorded[0]?.get("X-Trace")).toBe("1");
    expect(client.buildUrl("/providers/Microsoft.Compute/operations").origin).toBe("https://management.azure.com");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("long adversarial path values are refused quickly", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    const started = Date.now();
    const evil = `${"a.".repeat(20000)}b`;
    expect(() => client.buildUrl(IMAGES_TEMPLATE, { path: { subscriptionId: evil } })).toThrow(
      /Invalid path parameter/
    );
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("oversized query values are rejected before reaching the network", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/providers/Microsoft.Compute/operations", { query: { $filter: "x".repeat(9000) } })
    ).toThrow(/exceeds the maximum length/);
  });

  test("deeply nested bodies are rejected rather than serialised", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "sub" });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.call("AvailabilitySets_CreateOrUpdate", {
        path: { resourceGroupName: "rg", availabilitySetName: "s" },
        body: deep,
      })
    ).rejects.toThrow(/maximum nesting depth/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage", () => {
  test("error messages and bodies never echo the bearer token", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { message: `bad token Bearer ${SECRET}`, access_token: SECRET } }, 401)
    );
    const client = new OrchidClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const serialized = `${String(error)} ${JSON.stringify((error as ApiError).body)}`;
    expect(serialized).not.toContain(SECRET);
    expect(serialized).toContain("[redacted]");
  });

  test("non-JSON error bodies are redacted as text", async () => {
    const { fetch } = mockFetch(() => new Response(`upstream said: Bearer ${SECRET}`, { status: 500 }));
    const client = new OrchidClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(JSON.stringify((error as ApiError).body)).not.toContain(SECRET);
  });

  test("network failures are rethrown with credentials redacted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed for https://user:${SECRET}@management.azure.com?token=${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, token: SECRET, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
    expect(String((error as Error).message)).toContain("[redacted]");
  });

  test("redirect responses are refused and flagged", async () => {
    const { fetch } = mockFetch(() => json({ location: "https://evil.test" }, 302));
    const client = new OrchidClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message)).toContain("redirect refused");
    expect(String((error as Error).message)).not.toContain(SECRET);
  });
});

describe("redteam: concurrent token use", () => {
  test("parallel calls all carry the same token and never cross-contaminate", async () => {
    const attempts: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      attempts.push(new Headers(init?.headers).get("Authorization"));
      await new Promise((resolve) => setTimeout(resolve, 1));
      return json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, token: SECRET, subscriptionId: "sub" });
    await Promise.all([
      client.call("Operations_List"),
      client.call("Images_List", { path: { subscriptionId: "other" } }),
      client.call("Operations_List"),
    ]);
    expect(attempts).toEqual([`Bearer ${SECRET}`, `Bearer ${SECRET}`, `Bearer ${SECRET}`]);
    expect(client.endpoints("GET").every((endpoint) => endpoint.method === "GET")).toBe(true);
  });

  test("a retried request never drops or swaps the configured token", async () => {
    const attempts: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      attempts.push(new Headers(init?.headers).get("Authorization"));
      return attempts.length === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, token: SECRET, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).resolves.toEqual({ ok: true });
    expect(attempts).toEqual([`Bearer ${SECRET}`, `Bearer ${SECRET}`]);
  });
});
