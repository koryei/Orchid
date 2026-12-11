import { describe, expect, test } from "bun:test";
import { ApiError, CertificatesClient, type CertificateCreate, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const contact = { nameFirst: "Ada", nameLast: "Lovelace", email: "ada@example.test", phone: "+1 555 0100" };

const createOrder: CertificateCreate = {
  csr: "-----BEGIN CERTIFICATE REQUEST-----",
  productType: "DV_SSL",
  period: 1,
  contact,
};

/** A never-resolving fetch used to prove a hostile input is rejected before the network. */
const neverFetch: FetchLike = () => new Promise<Response>(() => undefined);

function toolNamed(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`${name} tool missing`);
  }
  return tool;
}

describe("red-team: SSRF and origin override", () => {
  test("neutralizes absolute URLs and host overrides smuggled through path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificateId: "x", status: "ISSUED" }));
    const client = new CertificatesClient({ fetch, maxRetries: 0 });
    await client.certificateGet("https://evil.example.test/steal");
    await client.certificateGet("//evil.example.test/steal");
    await client.certificateGet("@evil.example.test");
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://api.ote-godaddy.com");
      expect(url.hostname).toBe("api.ote-godaddy.com");
      expect(url.pathname.startsWith("/v1/certificates/")).toBe(true);
      expect(url.pathname).not.toContain("evil.example.test/steal");
    }
  });

  test("buildUrl blocks origin mismatch, non-http protocols and embedded credentials", () => {
    const client = new CertificatesClient({ baseUrl: "https://api.ote-godaddy.com" });
    expect(client.buildUrl("/v2/certificates", { entitlementId: "e" }).origin).toBe("https://api.ote-godaddy.com");
    expect(() => new CertificatesClient({ baseUrl: "ftp://internal.test" }).buildUrl("/v2/certificates")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new CertificatesClient({ baseUrl: "https://user:pw@api.ote-godaddy.com" }).buildUrl("/v2")).toThrow(
      "Credentials in base URL are not allowed"
    );
    expect(() => client.buildUrl("/../admin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/a\\..\\b")).toThrow("Path traversal blocked");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("blocks ../, encoded dots, encoded slashes, backslashes and CRLF", async () => {
    const client = new CertificatesClient({ fetch: neverFetch, maxRetries: 0 });
    const payloads = ["../../../etc/passwd", "..%2f..%2fetc", "%2e%2e/admin", "a\\b", "cert\r\nX-Evil: 1"];
    for (const payload of payloads) {
      await expect(client.certificateDownload(payload)).rejects.toThrow();
    }
  });

  test("rejects empty and oversized identifiers", async () => {
    const client = new CertificatesClient({ fetch: neverFetch, maxRetries: 0 });
    await expect(client.certificateGet("")).rejects.toThrow("Empty path parameter");
    await expect(client.certificateGet("a".repeat(513))).rejects.toThrow("Path parameter too long");
  });

  test("still percent-encodes benign separators instead of dropping them", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificateId: "a/b", status: "ISSUED" }));
    const client = new CertificatesClient({ fetch });
    await client.certificateGet("a/b");
    expect(calls[0]?.url).toBe("https://api.ote-godaddy.com/v1/certificates/a%2Fb");
  });
});

describe("red-team: prototype pollution", () => {
  test("strips __proto__ and constructor.prototype from outgoing JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificateId: "cert-1" }, 202));
    const client = new CertificatesClient({ fetch });
    const hostile = JSON.parse(
      '{"csr":"x","productType":"DV_SSL","period":1,"contact":{},"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as CertificateCreate;
    await client.certificateCreate(hostile);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).not.toContain("__proto__");
    expect(Object.keys(sent)).not.toContain("constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluted MCP inputs without touching Object.prototype", async () => {
    const polluted = JSON.parse('{"__proto__":{"admin":true},"certificateId":"cert-1"}');
    const result = await toolNamed("certificate_get").handler(polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution blocked");
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in constructor headers, the API key and per-call headers", async () => {
    const crlfClient = new CertificatesClient({
      fetch: neverFetch,
      maxRetries: 0,
      headers: { "X-Test": "ok\r\nX-Evil: 1" },
    });
    await expect(crlfClient.certificateGet("cert-1")).rejects.toThrow("CRLF");

    const keyClient = new CertificatesClient({ fetch: neverFetch, maxRetries: 0, apiKey: "k:v\r\nX-Evil: 1" });
    await expect(keyClient.certificateGet("cert-1")).rejects.toThrow("CRLF");

    const marketClient = new CertificatesClient({ fetch: neverFetch, maxRetries: 0 });
    await expect(marketClient.certificateCreate(createOrder, { marketId: "en-US\nX-Evil: 1" })).rejects.toThrow("CRLF");
  });

  test("rejects invalid header names and CRLF in query values", async () => {
    const client = new CertificatesClient({ fetch: neverFetch, maxRetries: 0, headers: { "Bad Name": "v" } });
    await expect(client.certificateGet("cert-1")).rejects.toThrow("Invalid header name");
    const queryClient = new CertificatesClient({ fetch: neverFetch, maxRetries: 0 });
    await expect(
      queryClient.certificateCallbackReplace("cert-1", "https://hook.test/cb\r\nX-Evil: 1")
    ).rejects.toThrow("CRLF");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("rejects deeply nested MCP input without exhausting the stack", async () => {
    let deep: unknown = "x";
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    const result = await toolNamed("certificate_get").handler({ certificateId: "cert-1", extra: deep });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth");
  });

  test("rejects oversized MCP input and oversized SDK response bodies", async () => {
    const oversized = await toolNamed("certificate_get").handler({ certificateId: "a".repeat(2_000_000) });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("1 MiB limit");

    const { fetch } = mockFetch(() => new Response("x".repeat(1_100_000), { status: 200 }));
    const client = new CertificatesClient({ fetch, maxRetries: 0 });
    await expect(client.certificateGet("cert-1")).rejects.toThrow("1 MiB limit");
  });

  test("validates long hostile strings in linear time", () => {
    const hostile = "a.".repeat(50_000) + "!";
    const started = Date.now();
    const parsed = toolNamed("certificate_get").inputSchema.safeParse({ certificateId: hostile });
    const elapsed = Date.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("bounds list and numeric inputs in the MCP schemas", () => {
    const create = toolNamed("certificate_create").inputSchema;
    const manySans = create.safeParse({
      body: { ...createOrder, subjectAlternativeNames: Array.from({ length: 101 }, () => "a.test") },
    });
    expect(manySans.success).toBe(false);
    const hugePeriod = create.safeParse({ body: { ...createOrder, period: 10_000 } });
    expect(hugePeriod.success).toBe(false);
    const page = toolNamed("getCustomerCertificatesByCustomerId").inputSchema;
    expect(page.safeParse({ customerId: "c", limit: 100_000 }).success).toBe(false);
    expect(page.safeParse({ customerId: "c", limit: 10 }).success).toBe(true);
  });
});

describe("red-team: auth token leakage and OAuth refresh races", () => {
  test("redacts credentials from error messages and stored response bodies", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "UNAUTHORIZED", message: "bad key sso-key abc123:secret456" }, 401)
    );
    const client = new CertificatesClient({ fetch, apiKey: "abc123:secret456", maxRetries: 0 });
    const error = await client.certificateGet("cert-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("secret456");
      expect(JSON.stringify(error.body)).not.toContain("secret456");
      expect(error.status).toBe(401);
    }
  });

  test("redacts credentials from MCP tool error output", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied for sso-key leaked:token" }, 403));
    const tools = createMcpTools(new CertificatesClient({ fetch, apiKey: "leaked:token", maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "certificate_get");
    if (!tool) {
      throw new Error("certificate_get tool missing");
    }
    const result = await tool.handler({ certificateId: "cert-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("leaked:token");
    expect(result.content[0]?.text).toContain("[REDACTED]");
  });

  test("concurrent callers racing a token refresh never leak another client's credential", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      if (auth === "sso-key token-1") {
        return json({ certificateId: "cert-1", status: "ISSUED" });
      }
      return json({ code: "UNAUTHORIZED", message: "expired for sso-key token-0" }, 401);
    };
    const stale = new CertificatesClient({ fetch: fetchImpl, apiKey: "token-0", maxRetries: 0 });
    const fresh = new CertificatesClient({ fetch: fetchImpl, apiKey: "token-1", maxRetries: 0 });
    const results = await Promise.allSettled([
      stale.certificateGet("cert-1"),
      fresh.certificateGet("cert-1"),
      stale.certificateGet("cert-1"),
    ]);
    expect(seen.filter((auth) => auth === "sso-key token-1")).toHaveLength(1);
    expect(results.filter((entry) => entry.status === "fulfilled")).toHaveLength(1);
    const rejections = results.filter((entry) => entry.status === "rejected");
    expect(rejections).toHaveLength(2);
    for (const rejection of rejections) {
      if (rejection.status === "rejected") {
        expect(String(rejection.reason)).not.toContain("token-0");
      }
    }
  });

  test("server rejects unknown tools without echoing credentials", async () => {
    const server = createMcpServer(new CertificatesClient({ fetch: neverFetch, apiKey: "k:secret" }));
    const result = await server.callTool("evil sso-key k:secret", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("k:secret");
  });
});
