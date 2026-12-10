import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import {
  MAX_INPUT_ARRAY,
  MAX_INPUT_STRING,
  redactAuthPatterns,
  redactSecrets,
  safeRecord,
} from "../src/guards";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red-team: SSRF and origin override", () => {
  test("query values and doubled-slash paths cannot move the request origin", () => {
    const client = new OrchidClient({});
    const url = client.buildUrl("/v1/Services", {
      next: "https://evil.test/steal",
      PageToken: "@evil.test",
    });
    expect(url.origin).toBe("https://serverless.twilio.com");
    expect(url.host).toBe("serverless.twilio.com");
    expect(url.pathname).toBe("/v1/Services");

    const doubled = client.buildUrl("//evil.test/v1/Services");
    expect(doubled.origin).toBe("https://serverless.twilio.com");
  });

  test("embedded credentials and non-HTTP base URLs are rejected", () => {
    const credentials = new OrchidClient({ baseUrl: "https://acct:token@serverless.twilio.com" });
    expect(() => credentials.buildUrl("/v1/Services")).toThrow("Credentials in base URL");

    const scheme = new OrchidClient({ baseUrl: "javascript:alert(1)" });
    expect(() => scheme.buildUrl("/v1/Services")).toThrow("Unsupported protocol");

    const ftp = new OrchidClient({ baseUrl: "ftp://serverless.twilio.com" });
    expect(() => ftp.buildUrl("/v1/Services")).toThrow("Unsupported protocol");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments, encoded separators and backslashes are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchService("../../admin")).rejects.toThrow("Path traversal blocked");
    await expect(client.fetchService("a/b")).rejects.toThrow("Path traversal blocked");
    await expect(client.fetchService("..\\admin")).rejects.toThrow("Path traversal blocked");
    await expect(client.fetchService("..")).rejects.toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/v1/Services/../Admin")).toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });

  test("percent-encoded dot segments stay inside a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZS1" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.fetchService("%2e%2e");
    await client.fetchService("%2F%2e%2e");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe("/v1/Services/%252e%252e");
    expect(paths[1]).toBe("/v1/Services/%252F%252e%252e");
    for (const path of paths) {
      expect(path.split("/")).toHaveLength(4);
      expect(path).not.toContain("..");
    }
  });
});

describe("red-team: prototype pollution", () => {
  test("form bodies drop __proto__ and constructor.prototype keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "ZS1" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const polluted = JSON.parse(
      '{"UniqueName":"acme","FriendlyName":"Acme","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    );
    await client.createService(polluted);
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("UniqueName")).toBe("acme");
    expect(body.has("__proto__")).toBe(false);
    expect(body.has("constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query parameters drop dangerous keys", () => {
    const client = new OrchidClient({});
    const query = JSON.parse('{"PageSize":5,"__proto__":{"evil":1},"constructor":{"evil":1}}');
    const url = client.buildUrl("/v1/Services", query);
    expect(url.searchParams.get("PageSize")).toBe("5");
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
  });

  test("safeRecord produces a prototype-free container", () => {
    const record = safeRecord(JSON.parse('{"__proto__":{"evil":1},"keep":"yes"}'));
    expect(record.keep).toBe("yes");
    expect(Object.getPrototypeOf(record)).toBeNull();
    expect(Object.keys(record)).toEqual(["keep"]);
  });

  test("MCP tools reject unsafe keys before schema validation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool(
      "fetch_service",
      JSON.parse('{"Sid":"ZS1","__proto__":{"evil":true}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe key rejected");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header values containing CRLF are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.listService()).rejects.toThrow(
      "Invalid control character in HTTP header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("malformed header names are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X Bad": "1" } });
    await expect(client.listService()).rejects.toThrow("Invalid HTTP header name");
    expect(calls).toHaveLength(0);
  });

  test("credentials containing control characters are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accountSid: "AC123\r\nX-Evil: 1",
      authToken: "token",
    });
    await expect(client.listService()).rejects.toThrow("Invalid control character in credential");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and payload denial of service", () => {
  test("pathological SID strings are rejected in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "fetch_service");
    if (!tool) {
      throw new Error("fetch_service tool missing");
    }
    const evil = `${"a".repeat(100_000)}/`;
    const started = performance.now();
    const result = tool.inputSchema.safeParse({ Sid: evil });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("oversized strings, arrays and deep nesting are rejected", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));

    const huge = await server.callTool("fetch_service", {
      Sid: "x".repeat(MAX_INPUT_STRING + 1),
    });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("Input string too large");

    let nested: Record<string, unknown> = { value: 1 };
    for (let index = 0; index < 20; index += 1) {
      nested = { child: nested };
    }
    const deep = await server.callTool("fetch_service", nested);
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("Input nesting too deep");

    const wide = await server.callTool("create_build", {
      ServiceSid: "ZS1",
      AssetVersions: Array.from({ length: MAX_INPUT_ARRAY + 1 }, () => "ZN1"),
    });
    expect(wide.isError).toBe(true);
    expect(wide.content[0]?.text).toContain("Input array too large");
  });
});

describe("red-team: credential leakage and concurrency races", () => {
  test("thrown fetch errors are redacted before surfacing", async () => {
    const secret = "super-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`network failed with Basic ${btoa(`AC1:${secret}`)} and ${secret}`);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 0,
      accountSid: "AC1",
      authToken: secret,
    });
    const error = await client.listService().catch((thrown: unknown) => thrown);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[redacted]");
  });

  test("MCP error results never expose bearer credentials", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("unauthorized Bearer abc.def.ghi");
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("fetch_service", { Sid: "ZS1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("abc.def.ghi");
    expect(result.content[0]?.text).toContain("[redacted]");
  });

  test("redaction helpers strip secrets and authorization payloads", () => {
    expect(redactSecrets("token=abc123", ["abc123"])).toBe("token=[redacted]");
    expect(redactSecrets("short", ["abc"])).toBe("short");
    expect(redactAuthPatterns("Basic dXNlcjpwYXNz")).toBe("Basic [redacted]");
    expect(redactAuthPatterns("keep me")).toBe("keep me");
  });

  test("concurrent requests share one consistent auth header", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 5));
      const url = new URL(String(input));
      return json({ sid: url.pathname.split("/").pop() });
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 0,
      accountSid: "AC0123456789",
      authToken: "race-token",
    });
    const expected = Array.from({ length: 24 }, (_value, index) => `ZS${index}`);
    const results = await Promise.all(expected.map((sid) => client.fetchService(sid)));
    expect(results.map((entry) => entry.sid)).toEqual(expected);
    expect(new Set(seen).size).toBe(1);
    expect(seen[0]).toBe(`Basic ${btoa("AC0123456789:race-token")}`);
  });

  test("aborting one request does not cancel concurrent in-flight requests", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => resolve(json({ sid: "ZS1" })), 5);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const controller = new AbortController();
    const aborted = client.fetchService("ZS1", { signal: controller.signal });
    const survivors = [client.fetchService("ZS2"), client.fetchService("ZS3")];
    controller.abort();
    await expect(aborted).rejects.toThrow("aborted");
    await expect(Promise.all(survivors)).resolves.toEqual([{ sid: "ZS1" }, { sid: "ZS1" }]);
  });
});
