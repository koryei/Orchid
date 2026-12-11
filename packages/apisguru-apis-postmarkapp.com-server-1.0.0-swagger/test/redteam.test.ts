import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type SendEmailRequest,
  type TemplateRequest,
} from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function capture(handler: (url: URL) => Response = () => new Response("{}", { status: 200 })): {
  fetch: FetchLike;
  calls: Captured[];
} {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function deepJson(depth: number): unknown {
  let payload = "1";
  for (let level = 0; level < depth; level += 1) {
    payload = `{"a":${payload}}`;
  }
  return JSON.parse(payload);
}

describe("redteam: SSRF and origin override", () => {
  test("an absolute URL smuggled into a path parameter cannot change the origin", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ baseUrl: "https://api.postmarkapp.com", fetch });
    await client.getSingleTemplate("https://evil.test/steal");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.postmarkapp.com");
    expect(url.hostname).toBe("api.postmarkapp.com");
    expect(url.pathname).toBe("/templates/https%3A%2F%2Fevil.test%2Fsteal");
  });

  test("scheme-relative, absolute and userinfo hosts all stay on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.postmarkapp.com" });
    const schemeRelative = client.buildUrl("//evil.test/x");
    expect(schemeRelative.origin).toBe("https://api.postmarkapp.com");
    expect(schemeRelative.hostname).toBe("api.postmarkapp.com");
    expect(schemeRelative.pathname).toBe("//evil.test/x");

    const absolute = client.buildUrl("https://evil.test/steal");
    expect(absolute.origin).toBe("https://api.postmarkapp.com");
    expect(absolute.pathname).toBe("/https://evil.test/steal");

    const userinfo = client.buildUrl("/templates/user@evil.test");
    expect(userinfo.origin).toBe("https://api.postmarkapp.com");
    expect(userinfo.username).toBe("");
    expect(userinfo.password).toBe("");
  });

  test("a base path prefix cannot be escaped to reach another route", () => {
    const client = new OrchidClient({ baseUrl: "https://proxy.test/postmark" });
    expect(client.buildUrl("/server").pathname).toBe("/postmark/server");
    expect(() => client.buildUrl("/../admin")).toThrow("Path traversal blocked");
  });

  test("a non-HTTP base origin is refused before any request is built", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/server")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("raw dot segments in path parameters are refused before a request is built", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOutboundMessageDetails("..")).rejects.toThrow("Path traversal blocked");
    await expect(client.getSingleTemplate("..")).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });

  test("percent-encoded dot segments are refused in every spelling", () => {
    const client = new OrchidClient({ baseUrl: "https://api.postmarkapp.com" });
    expect(() => client.buildUrl("/templates/%2e%2e/admin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/%2E%2E/admin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/templates/.%2e")).toThrow("Path traversal blocked");
  });

  test("encoded traversal stays a single opaque path segment", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getOutboundMessageDetails("%2e%2e%2f%2e%2e%2fserver");
    await client.getOutboundMessageDetails("../../server?x=1");
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.pathname.startsWith("/messages/outbound/")).toBe(true);
      expect(url.pathname.endsWith("/details")).toBe(true);
      expect(url.pathname.includes("/server/details")).toBe(false);
    }
  });

  test("backslashes and control characters are refused in paths", () => {
    const client = new OrchidClient({ baseUrl: "https://api.postmarkapp.com" });
    expect(() => client.buildUrl("/templates/..\\..\\server")).toThrow("Backslash rejected in request path");
    expect(() => client.buildUrl("/templates/a\u0000b")).toThrow("Control character rejected in request path");
    expect(() => client.buildUrl("/templates/a\r\nHost: evil.test")).toThrow(
      "Control character rejected in request path"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a JSON body is refused before the request is sent", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostile = JSON.parse('{"From":"a@b.c","To":"d@e.f","__proto__":{"polluted":true}}');
    await expect(client.sendEmail(hostile)).rejects.toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("constructor.prototype is refused in nested bodies", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const nested = JSON.parse('{"From":"a@b.c","To":"d@e.f"}');
    nested["constructor"] = JSON.parse('{"prototype":{"polluted":1}}');
    await expect(client.sendEmail(nested)).rejects.toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("polluting keys inside arrays and MCP tool input are refused", async () => {
    const { fetch } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const batch = JSON.parse('[{"From":"a@b.c","To":"d@e.f","__proto__":{"polluted":1}}]');
    await expect(client.sendEmailBatch(batch)).rejects.toThrow("Prototype pollution key rejected");

    const tools = createMcpTools(client);
    const sendEmail = tools.find((entry) => entry.name === "send_email");
    if (!sendEmail) {
      throw new Error("send_email tool missing");
    }
    const result = await sendEmail.handler(
      JSON.parse('{"body":{"From":"a@b.c","To":"d@e.f","__proto__":{"polluted":1}}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in the server token is refused and the token never reaches fetch", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, serverToken: "secret-token\r\nX-Injected: 1", maxRetries: 0 });
    const error = await client.getDeliveryStats().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).toContain("Invalid CRLF sequence in header value");
    expect(String((error as Error).message)).not.toContain("secret-token");
    expect(calls).toHaveLength(0);
  });

  test("CRLF, invalid names and oversized values in custom headers are refused", async () => {
    const { fetch, calls } = capture();
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\nB: c" }, maxRetries: 0 });
    await expect(crlf.getDeliveryStats()).rejects.toThrow("Invalid CRLF sequence in header value");
    const badName = new OrchidClient({ fetch, headers: { "X Test: injected": "v" }, maxRetries: 0 });
    await expect(badName.getDeliveryStats()).rejects.toThrow("Invalid header name");
    const oversized = new OrchidClient({ fetch, headers: { "X-Big": "a".repeat(9_000) }, maxRetries: 0 });
    await expect(oversized.getDeliveryStats()).rejects.toThrow("Header value too long");
    expect(calls).toHaveLength(0);
  });

  test("a valid request carries no injected header", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok" }, serverToken: "token-ok" });
    await client.getDeliveryStats();
    const headers = calls[0]?.headers;
    expect(headers?.get("X-Trace")).toBe("ok");
    expect(headers?.get("X-Injected")).toBeNull();
    expect(headers?.get("X-Postmark-Server-Token")).toBe("token-ok");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested tool input is refused before the recursive schema runs", async () => {
    const { fetch } = capture();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const template = tools.find((entry) => entry.name === "test_template_content");
    if (!template) {
      throw new Error("test_template_content tool missing");
    }
    const started = Date.now();
    const result = await template.handler({ body: { TestRenderModel: deepJson(400) } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("Payload nesting too deep");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested SDK payloads are refused", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body = { Name: deepJson(400) } as unknown as TemplateRequest;
    await expect(client.createTemplate(body)).rejects.toThrow("Payload nesting too deep");
    expect(calls).toHaveLength(0);
  });

  test("pathological wide payloads are refused by the node budget", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const wide = new Array<number>(100_001).fill(0) as unknown as SendEmailRequest[];
    await expect(client.sendEmailBatch(wide)).rejects.toThrow("Payload has too many entries");
    expect(calls).toHaveLength(0);
  });

  test("oversized query values and payloads are refused quickly", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const started = Date.now();
    await expect(client.getBounces({ count: 1, offset: 0, tag: "a".repeat(20_000) })).rejects.toThrow(
      "Query parameter too long"
    );
    await expect(client.createTemplate({ Name: "x".repeat(9_000_000) })).rejects.toThrow("Request payload too large");
    expect(calls).toHaveLength(0);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});
