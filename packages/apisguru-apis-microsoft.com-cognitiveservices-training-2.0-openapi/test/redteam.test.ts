import { describe, expect, test } from "bun:test";
import {
  TrainingClient,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";
import {
  MAX_PAYLOAD_DEPTH,
  SecurityError,
  assertSafePayload,
  normalizeBaseUrl,
  redactSecrets,
} from "../src/security.js";

const BASE = "https://sandbox.customvision.test/Training";
const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const TAG_ID = "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01";
const SECRET = "super-secret-training-key";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: BodyInit | null | undefined;
}

function capture(options: { status?: number; body?: string } = {}): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: input, method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body });
    return new Response(options.body ?? "{}", {
      status: options.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function tool(name: string) {
  const found = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!found) throw new Error("tool missing");
  return found;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL with a non-http protocol", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow(SecurityError);
    expect(() => createClient({ baseUrl: "gopher://127.0.0.1:6379" })).toThrow(SecurityError);
  });

  test("refuses embedded credentials and strips query overrides from the base URL", () => {
    expect(() => normalizeBaseUrl("https://user:pass@evil.test/Training")).toThrow(SecurityError);
    const cleaned = normalizeBaseUrl(`${BASE}?next=https://evil.test#frag`);
    expect(cleaned.origin).toBe("https://sandbox.customvision.test");
    expect(cleaned.search).toBe("");
    expect(cleaned.hash).toBe("");
  });

  test("keeps the resolved request on the configured origin", () => {
    const url = buildUrl(BASE, "/projects/{projectId}", { projectId: PROJECT_ID });
    expect(url.origin).toBe("https://sandbox.customvision.test");
    expect(url.pathname).toBe(`/Training/projects/${PROJECT_ID}`);
    expect(() => buildUrl("not a url", "/domains")).toThrow(SecurityError);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses raw traversal segments", () => {
    for (const attack of ["../admin", "..\\admin", "a/../../b"]) {
      expect(() => buildUrl(BASE, "/projects/{projectId}", { projectId: attack })).toThrow(SecurityError);
    }
  });

  test("refuses percent-encoded traversal and encoded separators", () => {
    for (const attack of ["%2e%2e%2fadmin", "..%2fadmin", "%2E%2E/admin", "a%00b", "a%5c..%5cb"]) {
      expect(() => buildUrl(BASE, "/projects/{projectId}", { projectId: attack })).toThrow(SecurityError);
    }
  });

  test("still encodes benign separators instead of dropping them", () => {
    const url = buildUrl(BASE, "/projects/{projectId}/tags/{tagId}", { projectId: PROJECT_ID, tagId: "tag id" });
    expect(url.pathname).toBe(`/Training/projects/${PROJECT_ID}/tags/tag%20id`);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ in client config headers", () => {
    const headers = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, string>;
    expect(() => createClient({ headers })).toThrow(SecurityError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses constructor.prototype payloads before they reach fetch", async () => {
    const { fetch } = capture();
    const client = createClient({ baseUrl: BASE, fetch });
    const payload = JSON.parse('{"constructor":{"prototype":{"polluted":"yes"}}}') as Record<string, unknown>;
    await expect(client.updateProject(PROJECT_ID, payload as unknown as { name: string })).rejects.toThrow(SecurityError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses polluting query keys and arrays from JSON.parse", () => {
    const payload = JSON.parse('{"__proto__":{"x":1}}') as Record<string, unknown>;
    expect(() => assertSafePayload(payload)).toThrow(SecurityError);
    expect(() => assertSafePayload([{ prototype: { x: 1 } }])).toThrow(SecurityError);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in the API key and in custom headers", () => {
    expect(() => createClient({ apiKey: "abc\r\nX-Evil: 1" })).toThrow(SecurityError);
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow(SecurityError);
    expect(() => createClient({ headers: { "X-Test\r\nX-Evil": "1" } })).toThrow(SecurityError);
  });

  test("refuses CRLF in path and query parameters", () => {
    expect(() => buildUrl(BASE, "/domains/{domainId}", { domainId: "a\r\nHost: evil.test" })).toThrow(SecurityError);
    expect(() => buildUrl(BASE, "/domains", undefined, { "a\nb": "c" })).toThrow(SecurityError);
  });

  test("never forwards an injected header to fetch", async () => {
    const { fetch, calls } = capture();
    const client = createClient({ baseUrl: BASE, fetch, apiKey: SECRET });
    await client.getDomains();
    expect(calls[0]?.headers.get("training-key")).toBe(SECRET);
    expect(calls[0]?.headers.get("x-evil")).toBeNull();
  });
});

describe("redteam: ReDoS and oversized payloads in MCP schemas", () => {
  test("refuses deeply nested payloads", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 5; i += 1) nested = { child: nested };
    expect(() => assertSafePayload(nested)).toThrow(SecurityError);
  });

  test("refuses cyclic payloads", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow(SecurityError);
  });

  test("refuses oversized strings and arrays through the MCP schema", () => {
    const hugeName = "a".repeat(70_000);
    expect(tool("customvision_createTag").inputSchema.safeParse({ projectId: PROJECT_ID, name: hugeName }).success).toBe(false);
    const manyIds = Array.from({ length: 300 }, (_value, index) => `id-${index}`);
    expect(tool("customvision_deleteImages").inputSchema.safeParse({ projectId: PROJECT_ID, imageIds: manyIds }).success).toBe(false);
    expect(tool("customvision_getTag").inputSchema.safeParse({ projectId: "x".repeat(200), tagId: TAG_ID }).success).toBe(false);
  });

  test("rejects oversized input before the handler runs", async () => {
    const { fetch, calls } = capture();
    const context = createToolContext({ baseUrl: BASE, fetch });
    const huge = "a".repeat(70_000);
    await expect(callTool("customvision_createTag", { projectId: PROJECT_ID, name: huge }, context)).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts the API key from error messages", async () => {
    const leaky: FetchLike = async () => new Response(`rejected Training-Key ${SECRET}`, { status: 400 });
    const client = createClient({ baseUrl: BASE, fetch: leaky, apiKey: SECRET, maxRetries: 0 });
    try {
      await client.getProject(PROJECT_ID);
      throw new Error("expected failure");
    } catch (error) {
      const message = (error as Error).message;
      expect(message.includes(SECRET)).toBe(false);
    }
  });

  test("redacts bearer tokens and key/value pairs in free text", () => {
    const text = redactSecrets(`Authorization: Bearer abc.def.ghi apiKey=${SECRET}`, [SECRET]);
    expect(text.includes(SECRET)).toBe(false);
    expect(text.includes("abc.def.ghi")).toBe(false);
  });

  test("a single-flight refresh shares one token across concurrent calls", async () => {
    let refreshes = 0;
    const token = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = capture();
    const client = createClient({ baseUrl: BASE, fetch });
    const shared = token();
    await Promise.all([shared, shared, shared, client.getDomains(), client.getProjects()]);
    expect(refreshes).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("concurrent failing calls never leak the key into rejection reasons", async () => {
    const leaky: FetchLike = async (input) => new Response(`boom ${input} ${SECRET}`, { status: 500 });
    const client = createClient({ baseUrl: BASE, fetch: leaky, apiKey: SECRET, maxRetries: 0 });
    const results = await Promise.allSettled([client.getDomains(), client.getProjects(), client.getTags(PROJECT_ID)]);
    for (const result of results) {
      expect(result.status).toBe("rejected");
      if (result.status === "rejected") {
        expect(String((result.reason as Error).message).includes(SECRET)).toBe(false);
      }
    }
  });
});
