import { describe, expect, test } from "bun:test";
import { createAuthFetch, createTokenSource } from "../src/auth";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { assertSafeJson } from "../src/security";

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const SECRET = "super-secret-training-key";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: RequestInit["body"];
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  return { fetch: fetchImpl, calls };
}

/** A failing transport, used to prove errors never echo the credential. */
function failingFetch(message: string): FetchLike {
  return async () => {
    throw new Error(message);
  };
}

function jsonObject(text: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(text);
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("expected a JSON object");
  }
  return parsed as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("path parameters that smuggle an absolute url are refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.getProject("https://evil.test/collect")).rejects.toThrow("absolute urls are not allowed");
    await expect(client.getProject("//evil.test/collect")).rejects.toThrow("path traversal is not allowed");
    expect(calls).toHaveLength(0);
  });

  test("base url with embedded credentials is refused before any request", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@example.test/customvision" });
    expect(() => client.buildUrl("/domains")).toThrow("URL credentials are not allowed");
    const good = new OrchidClient({ baseUrl: "https://example.test/customvision" });
    expect(good.buildUrl("/domains").origin).toBe("https://example.test");
  });
});

describe("redteam: path traversal", () => {
  const vectors = ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fsecret", "a/b", "a\\b", "a%00b"];

  test("every traversal vector is rejected by the client", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    for (const vector of vectors) {
      await expect(client.getTag(PROJECT_ID, vector)).rejects.toThrow("Invalid path parameter");
    }
    expect(calls).toHaveLength(0);
  });

  test("legitimate uuids still round-trip unchanged", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await client.getProject(PROJECT_ID);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/projects/${PROJECT_ID}`)).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a JSON body is refused", () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const payload = jsonObject('{"__proto__":{"polluted":true}}');
    expect(() => client.updateProject(PROJECT_ID, payload)).toThrow("unsafe key __proto__");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("constructor.prototype nesting is refused and the prototype stays clean", () => {
    const payload = jsonObject('{"constructor":{"prototype":{"polluted":"yes"}}}');
    expect(() => assertSafeJson(payload)).toThrow("unsafe key");
    const query = jsonObject('{"__proto__":"x"}');
    expect(Object.getPrototypeOf(query)).toBe(Object.prototype);
    expect((Object.prototype as unknown as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("cyclic payloads are refused instead of hanging", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic["self"] = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow("cyclic reference");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.getDomains()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("malformed header names and CRLF query values are refused", async () => {
    const { fetch, calls } = mockFetch();
    const bad = new OrchidClient({ fetch, headers: { "Bad Header": "x" } });
    await expect(bad.getDomains()).rejects.toThrow("Invalid header name");
    const query = new OrchidClient({ fetch });
    await expect(query.createProject({ name: "p\r\nSet-Cookie: a=b" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("a CRLF credential is refused and never reaches the transport", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, apiKey: "key\r\nX-Injected: 1" });
    await expect(client.getDomains()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested tool input is rejected quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    const deep: unknown = JSON.parse(`${"[".repeat(400)}${"]".repeat(400)}`);
    const started = Date.now();
    const result = await server.callTool("update_project", { projectId: PROJECT_ID, project: { name: deep } });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("oversized strings and arrays are rejected by the Zod schemas", () => {
    const train = MCP_TOOLS.find((tool) => tool.name === "train_project");
    const images = MCP_TOOLS.find((tool) => tool.name === "delete_images");
    if (!train || !images) {
      throw new Error("expected tools missing");
    }
    const longEmail = { projectId: PROJECT_ID, notificationEmailAddress: "a".repeat(5_000) };
    const manyIds = { projectId: PROJECT_ID, imageIds: Array<string>(300).fill(PROJECT_ID) };
    expect(train.inputSchema.safeParse(longEmail).success).toBe(false);
    expect(images.inputSchema.safeParse(manyIds).success).toBe(false);
    expect(train.inputSchema.safeParse({ projectId: PROJECT_ID, forceTrain: true }).success).toBe(true);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("a transport error is scrubbed of the credential", async () => {
    const client = new OrchidClient({
      fetch: failingFetch(`connect failed for header Training-Key: ${SECRET}`),
      apiKey: SECRET,
      maxRetries: 0,
    });
    const error = await client.getDomains().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[redacted]");
  });

  test("a refresh failure never echoes the token", async () => {
    const source = createTokenSource({
      fetchToken: async () => {
        throw new Error(`gateway rejected Bearer ${SECRET}`);
      },
    });
    const fetchImpl = createAuthFetch(source, mockFetch().fetch);
    const error = await fetchImpl("https://example.test/domains").catch((err: unknown) => err);
    expect(error instanceof Error ? error.message : "").not.toContain(SECRET);
  });

  test("a concurrent 401 burst refreshes once and never replays a stale token", async () => {
    let refreshes = 0;
    let inFlight = 0;
    let maxInFlight = 0;
    const source = createTokenSource({
      fetchToken: async () => {
        refreshes += 1;
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 1));
        inFlight -= 1;
        return `token-${refreshes}`;
      },
    });
    const seen: string[] = [];
    const transport: FetchLike = async (_input, init) => {
      const token = new Headers(init?.headers).get("Training-Key") ?? "";
      seen.push(token);
      return token === "token-1" ? new Response("unauthorized", { status: 401 }) : new Response("{}", { status: 200 });
    };
    const fetchImpl = createAuthFetch(source, transport);
    const responses = await Promise.all([
      fetchImpl("https://example.test/a"),
      fetchImpl("https://example.test/b"),
      fetchImpl("https://example.test/c"),
    ]);
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(maxInFlight).toBe(1);
    expect(seen.filter((token) => token === "token-1")).toHaveLength(3);
    expect(seen.filter((token) => token === "token-2")).toHaveLength(3);
  });
});
