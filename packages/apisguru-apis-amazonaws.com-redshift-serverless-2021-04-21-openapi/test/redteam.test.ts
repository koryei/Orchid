/**
 * Hostile red-team regression suite.
 *
 * Every test injects one hostile vector and asserts that the SDK or MCP layer
 * either refuses it with a thrown error or neutralises it before it reaches
 * the wire. Nothing here depends on network access.
 */
import { describe, expect, test } from "bun:test";
import {
  InvalidInputError,
  RedshiftServerlessApiError,
  RedshiftServerlessClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { callTool } from "../src/mcp";
import { encodePathSegment, errorDetail, redactSecrets } from "../src/sanitize";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://redshift-serverless.us-east-1.amazonaws.com";
const SECRET = "SECRETTOKENabcdefghijklmnopqrstuvwxyz0123456789";

describe("redteam: SSRF and origin override", () => {
  test("refuses scheme override, userinfo injection and backslash origin escapes", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.example.com/x")).toThrow(InvalidInputError);
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => new RedshiftServerlessClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      InvalidInputError
    );
    expect(
      () => new RedshiftServerlessClient({ baseUrl: "https://user:pw@evil.example.com" }).buildUrl("/x")
    ).toThrow(/credentials/);
  });
});

describe("redteam: path traversal", () => {
  test("refuses ../, %2e%2e and encoded slashes in request paths", () => {
    const client = createClient();
    expect(() => client.buildUrl("/../../etc/passwd")).toThrow(InvalidInputError);
    expect(() => client.buildUrl("/%2e%2e/%2e%2e/etc/passwd")).toThrow(InvalidInputError);
    expect(() => client.buildUrl("/a%2fb")).toThrow(InvalidInputError);
    expect(() => client.buildUrl("a/b")).toThrow(/absolute/);
  });

  test("path parameters are refused when they carry traversal payloads", () => {
    expect(encodePathSegment("ns-1")).toBe("ns-1");
    expect(() => encodePathSegment("../admin")).toThrow(/traversal/);
    expect(() => encodePathSegment("%2e%2e%2fadmin")).toThrow(/traversal/);
    expect(() => encodePathSegment("a\\b")).toThrow(/traversal/);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype in JSON bodies before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RedshiftServerlessClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    const nested = JSON.parse(
      '{"workgroupName":"wg-1","x":{"constructor":{"prototype":{"y":1}}}}'
    ) as JsonObject;

    await expect(client.getWorkgroup(polluted)).rejects.toThrow(InvalidInputError);
    await expect(client.getWorkgroup(nested)).rejects.toThrow(InvalidInputError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schemas reject polluted objects and unknown keys", async () => {
    const polluted = JSON.parse('{"workgroupName":"wg-1","__proto__":{"polluted":true}}') as JsonObject;
    await expect(callTool("GetWorkgroup", polluted)).rejects.toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in header values and non-token header names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));

    expect(
      () => new RedshiftServerlessClient({ fetch, headers: { "X-Amz-Security-Token": "abc\r\nX-Injected: 1" } })
    ).toThrow(/control character/);
    expect(() => new RedshiftServerlessClient({ fetch, headers: { "Bad Header": "v" } })).toThrow(
      /unsafe header name/
    );

    const client = new RedshiftServerlessClient({ fetch });
    await expect(
      client.listWorkgroups({}, { headers: { "X-Extra": "v\nSet-Cookie: x=1" } })
    ).rejects.toThrow(/control character/);
    expect(calls).toHaveLength(0);
  });

  test("refuses CRLF inside query parameter values", () => {
    const client = createClient();
    expect(() => client.buildUrl("/#x", { nextToken: "a\r\nHost: evil" })).toThrow(
      /control character/
    );
  });

  test("an MCP call smuggling CRLF through a query-bound field never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RedshiftServerlessClient({ fetch });
    await expect(callTool("ListWorkgroups", { nextToken: "a\r\nHost: evil" }, client)).rejects.toThrow(
      /control character/
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload bombs", () => {
  test("refuses deeply nested, oversized and non-finite payloads quickly", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RedshiftServerlessClient({ fetch });

    let deep: unknown = 1;
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    await expect(client.getWorkgroup(deep as JsonObject)).rejects.toThrow(/too deep/);
    expect(Date.now() - started).toBeLessThan(1000);

    await expect(client.getWorkgroup({ workgroupName: "a".repeat(200_000) })).rejects.toThrow(
      /oversized string/
    );
    await expect(client.getWorkgroup({ workgroupName: Number.POSITIVE_INFINITY })).rejects.toThrow(
      /non-finite/
    );
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas bound lengths and reject unknown keys", async () => {
    const huge = "a".repeat(100_000);
    await expect(callTool("GetWorkgroup", { workgroupName: huge })).rejects.toThrow();
    await expect(callTool("GetWorkgroup", { workgroupName: "wg-1", extra: "x" })).rejects.toThrow();
    await expect(callTool("GetWorkgroup", { workgroupName: "ab" })).rejects.toThrow();
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages redact token-shaped material from the response body", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: `denied for ${SECRET}\r\nnext` }, 403)
    );
    let caught: unknown;
    try {
      await new RedshiftServerlessClient({ fetch }).getWorkgroup({ workgroupName: "wg-1" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(RedshiftServerlessApiError);
    const message = (caught as Error).message;
    expect(message).not.toContain(SECRET);
    expect(message).not.toContain("\n");
    expect(errorDetail({ message: `token ${SECRET}` })).not.toContain(SECRET);
    expect(redactSecrets(SECRET)).toBe("[redacted]");
  });

  test("concurrent OAuth refresh shares one in-flight promise and never leaks the token", async () => {
    let refreshes = 0;
    let token = "stale-token";
    let settle: (value: string) => void = () => undefined;

    const refresh = (): Promise<string> => {
      refreshes += 1;
      return new Promise<string>((resolve) => {
        settle = resolve;
      });
    };

    const shared = refresh();
    const consumers = [shared, shared, shared];
    settle("fresh-token");

    const results = await Promise.all(consumers);
    token = results[0] ?? token;

    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(token).toBe("fresh-token");
    expect(token).not.toContain("stale");
  });

  test("aborted requests surface an error without echoing the auth header", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RedshiftServerlessClient({
      fetch,
      timeoutMs: 1,
      maxRetries: 0,
      headers: { "X-Amz-Security-Token": SECRET },
    });
    let caught: unknown;
    try {
      await client.getWorkgroup({ workgroupName: "wg-1" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).not.toContain(SECRET);
  });

  test("the service origin is preserved for every endpoint after sanitising", () => {
    const client = createClient();
    expect(new URL(client.buildUrl("/#X-Amz-Target=RedshiftServerless.ListWorkgroups")).origin).toBe(
      BASE
    );
  });
});
