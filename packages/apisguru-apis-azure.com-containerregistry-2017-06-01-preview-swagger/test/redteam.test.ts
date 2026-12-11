import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createClient,
  type FetchLike,
  type Registry,
  type RegistryScope,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MAX_INPUT_DEPTH, sanitizeJson } from "../src/security";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function record(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SCOPE: RegistryScope = { subscriptionId: "sub", resourceGroupName: "rg", registryName: "myRegistry" };

function deepJson(depth: number): string {
  return `${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative path cannot retarget the request host", () => {
    const client = createClient({ fetch: record().fetch });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("absolute attacker URL is rejected as an origin mismatch", () => {
    const client = createClient({ fetch: record().fetch });
    expect(() => client.buildUrl("https://169.254.169.254/latest/meta-data")).toThrow("SSRF blocked");
  });

  test("non-http(s) base URL and credential-bearing base URL are rejected", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/registries")).toThrow(
      "Unsupported protocol"
    );
    expect(() => createClient({ baseUrl: "https://user:secret@management.azure.com" }).buildUrl("/registries")).toThrow(
      "must not embed credentials"
    );
  });

  test("attacker-supplied api-version cannot inject headers or extra query pairs", async () => {
    const { fetch, calls } = record();
    const client = createClient({ fetch });
    await expect(client.registriesGet({ ...SCOPE, apiVersion: "1.0\r\nX-Injected: evil" })).rejects.toThrow(
      "Unsafe query parameter rejected"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal in path parameters", () => {
  const vectors: readonly string[] = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "%2E%2E%5Cadmin", "a\\..\\b"];

  for (const vector of vectors) {
    test(`registryName ${JSON.stringify(vector)} is refused`, async () => {
      const { fetch, calls } = record();
      const client = createClient({ fetch });
      await expect(client.registriesGet({ ...SCOPE, registryName: vector })).rejects.toThrow(
        "Unsafe path parameter rejected: registryName"
      );
      expect(calls).toHaveLength(0);
    });
  }

  test("benign separators stay percent-encoded inside one path segment", async () => {
    const { fetch, calls } = record();
    const client = createClient({ fetch });
    await client.registriesListByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg/one" });
    const pathname = calls[0]?.url.pathname ?? "";
    expect(pathname).toContain("/subscriptions/sub%20id/resourceGroups/rg%2Fone/");
    expect(pathname.includes("/one/")).toBe(false);
    expect(pathname.split("/").includes("..")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__ / constructor / prototype keys", () => {
    const attack = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":1}');
    const clean = sanitizeJson(attack) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean).toEqual({ ok: 1 });
  });

  test("request body sent on the wire never carries prototype keys", async () => {
    const { fetch, calls } = record();
    const client = createClient({ fetch });
    const body = JSON.parse('{"location":"westus","sku":{"name":"Basic"},"__proto__":{"isAdmin":true}}') as Registry;
    await client.registriesCreate({ ...SCOPE, body });
    const sent = calls[0]?.body ?? "";
    expect(sent.includes("__proto__")).toBe(false);
    expect(sent.includes("isAdmin")).toBe(false);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(JSON.parse(sent)).toEqual({ location: "westus", sku: { name: "Basic" } });
  });

  test("MCP tags record refuses prototype-polluting keys", async () => {
    const server = createMcpServer(createClient({ fetch: record().fetch }));
    const tags = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    const result = await server.callTool("registries_update", { ...SCOPE, body: { tags } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("custom header value with CRLF is rejected before any request", async () => {
    const { fetch, calls } = record();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nSet-Cookie: pwned=1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("custom header name with separators or spaces is rejected", async () => {
    const { fetch, calls } = record();
    const client = new OrchidClient({ fetch, headers: { "X Bad\r\nInjected": "value" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("bearer token containing CRLF cannot split the Authorization header", async () => {
    const { fetch, calls } = record();
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("MCP customHeaders rejects CRLF values and keeps serviceUri absolute", async () => {
    const server = createMcpServer(createClient({ fetch: record().fetch }));
    const bad = await server.callTool("webhooks_create", {
      ...SCOPE,
      webhookName: "myWebhook",
      body: {
        location: "westus",
        properties: {
          actions: ["push"],
          serviceUri: "https://example.test/hook",
          customHeaders: { "X-Test": "a\r\nB: c" },
        },
      },
    });
    expect(bad.isError).toBe(true);
    const relative = await server.callTool("webhooks_create", {
      ...SCOPE,
      webhookName: "myWebhook",
      body: { location: "westus", properties: { actions: ["push"], serviceUri: "/relative" } },
    });
    expect(relative.isError).toBe(true);
    expect(relative.content[0]?.text).toContain("absolute http(s) URI");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested MCP input is rejected without exhausting the stack", async () => {
    const server = createMcpServer(createClient({ fetch: record().fetch }));
    const nested = JSON.parse(deepJson(MAX_INPUT_DEPTH + 5)) as unknown;
    const result = await server.callTool("registries_get", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Input nesting too deep");
  });

  test("oversized MCP input is rejected by the payload bound", async () => {
    const server = createMcpServer(createClient({ fetch: record().fetch }));
    const huge = { ...SCOPE, apiVersion: "x".repeat(70_000) };
    const result = await server.callTool("registries_get", huge);
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes("Input payload too large") || text.includes("too_big") || text.includes("Invalid input")).toBe(
      true
    );
  });

  test("long adversarial strings fail fast on bounded schemas", async () => {
    const server = createMcpServer(createClient({ fetch: record().fetch }));
    const started = Date.now();
    const result = await server.callTool("registries_get", { ...SCOPE, subscriptionId: "a".repeat(500_000) });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: credential leakage and concurrent refresh", () => {
  test("access token never appears in an HTTP error message", async () => {
    const token = "supersecret-token-value";
    const fetchImpl: FetchLike = async () => new Response("Bearer supersecret-token-value leaked", { status: 400 });
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.registriesGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error instanceof Error ? error.message : error).includes(token)).toBe(false);
  });

  test("MCP error text redacts bearer credentials echoed from a tool name", async () => {
    const server = createMcpServer(createClient({ fetch: record().fetch }));
    const result = await server.callTool("leak Bearer abc.def.ghi", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes("abc.def.ghi")).toBe(false);
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent calls share no mutable client state", async () => {
    let inflight = 0;
    let peak = 0;
    const fetchImpl: FetchLike = async (input) => {
      inflight += 1;
      peak = Math.max(peak, inflight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      inflight -= 1;
      return new Response(JSON.stringify({ nextLink: String(input) }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: "tok" });
    const results: readonly unknown[] = await Promise.all([
      client.registriesGet(SCOPE),
      client.webhooksList(SCOPE),
      client.replicationsList(SCOPE),
    ]);
    expect(results).toHaveLength(3);
    expect(peak).toBeGreaterThan(1);
    expect(new Set(results.map((entry) => JSON.stringify(entry))).size).toBe(3);
  });
});

describe("redteam: response and retry hardening", () => {
  test("malformed JSON on a success response is surfaced, never silently parsed", async () => {
    const fetchImpl: FetchLike = async () => new Response("[" + "1,".repeat(1_000) + "x", { status: 200 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("a hostile Retry-After header never yields a negative or stalling delay", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      calls.push(String(input));
      return calls.length === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "-999999" } })
        : new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});
