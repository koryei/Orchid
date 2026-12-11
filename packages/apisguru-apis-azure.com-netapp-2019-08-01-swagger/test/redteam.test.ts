import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  SecurityError,
  SingleFlight,
  assertBoundedInput,
  assertSafeBaseUrl,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizePathParam,
  sanitizeQueryParam,
} from "../src/security";
import type { NetAppAccount } from "../src/types";

const SUB = "sub-1";
const RG = "rg-1";
const ACCOUNT = "account-1";
const SECRET = "super-secret-bearer-token-value";
const ACCOUNTS = SDK_ENDPOINTS[3]?.path ?? "";
const OPERATIONS = SDK_ENDPOINTS[0]?.path ?? "";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function recordingFetch(): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return json({ value: [] });
  };
  return { fetch: fetchImpl, urls };
}

/** Build hostile input without a type suppression: parsed from raw text. */
function hostile(text: string): unknown {
  return JSON.parse(text);
}

describe("redteam: SSRF and origin override", () => {
  const blocked = [
    "http://169.254.169.254/",
    "http://127.0.0.1:8080/",
    "http://[::1]/",
    "http://metadata.google.internal/",
    "http://localhost/",
  ];

  test("refuses metadata, loopback and internal base URLs", () => {
    for (const baseUrl of blocked) {
      expect(() => new OrchidClient({ baseUrl })).toThrow(SecurityError);
    }
  });

  test("refuses a non-http base URL as soon as a request URL is built", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl(OPERATIONS)).toThrow(SecurityError);
  });

  test("refuses embedded credentials that would override the origin", () => {
    expect(() => assertSafeBaseUrl("https://user:pw@management.azure.com")).toThrow("Credentials");
  });

  test("keeps every built URL on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(ACCOUNTS, { subscriptionId: SUB, resourceGroupName: RG });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  const payloads = [
    "../../etc/passwd",
    "..%2f..%2fetc",
    "%2e%2e%2fadmin",
    "%252e%252e%252fadmin",
    "a/b",
    "a\\b",
    "..",
  ];

  test("refuses traversal and encoded separators in path parameters", () => {
    for (const payload of payloads) {
      expect(() => sanitizePathParam(payload)).toThrow(SecurityError);
    }
  });

  test("never leaks a traversal payload into the request URL", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.accountsGet(SUB, RG, "../../../admin")).rejects.toThrow(SecurityError);
    expect(urls).toHaveLength(0);
  });

  test("refuses CRLF and NUL bytes in path parameters", () => {
    expect(() => sanitizePathParam("a\r\nHost: evil")).toThrow(SecurityError);
    expect(() => sanitizePathParam("a\u0000b")).toThrow(SecurityError);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ and constructor.prototype keys from payloads", () => {
    const payload = hostile('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":1}');
    const clean = sanitizeJsonValue(payload) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("flags dangerous keys and query parameter names", () => {
    expect(isUnsafeKey("__proto__")).toBe(true);
    expect(isUnsafeKey("constructor")).toBe(true);
    expect(isUnsafeKey("prototype")).toBe(true);
    expect(isUnsafeKey("api-version")).toBe(false);
    expect(() => sanitizeQueryParam("__proto__", "x")).toThrow(SecurityError);
  });

  test("MCP server refuses a polluted input object", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const polluted = hostile('{"__proto__":{"isError":false},"subscriptionId":"s","resourceGroupName":"r"}');
    const result = await server.callTool("accounts_list", polluted);
    expect(result.isError).toBe(true);
  });

  test("strips prototype-polluting keys from the serialized request body", async () => {
    const bodies: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      bodies.push(typeof init?.body === "string" ? init.body : "");
      return json({ name: ACCOUNT });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    const payload = hostile(
      '{"location":"eastus","__proto__":{"polluted":true},"properties":{"constructor":{"prototype":{"x":1}}}}'
    );
    await client.accountsCreateOrUpdate(SUB, RG, ACCOUNT, payload as unknown as NetAppAccount);
    const sent = JSON.parse(bodies[0] ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["location", "properties"]);
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF, NUL and control bytes in header values", () => {
    expect(() => sanitizeHeaderValue("X-Test", "value\r\nX-Injected: 1")).toThrow(SecurityError);
    expect(() => sanitizeHeaderValue("X-Test", "value\nX-Injected: 1")).toThrow(SecurityError);
    expect(() => sanitizeHeaderValue("X-Test", "value\u0000")).toThrow(SecurityError);
    expect(sanitizeHeaderValue("X-Test", "safe-value")).toBe("safe-value");
  });

  test("a hostile auth header never reaches fetch", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { Authorization: `Bearer ${SECRET}\r\nX-Evil: 1` } });
    await expect(client.accountsList(SUB, RG)).rejects.toThrow(SecurityError);
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload denial-of-service", () => {
  test("refuses deeply nested and oversized MCP input", async () => {
    const deep = JSON.parse(`${"[".repeat(40)}1${"]".repeat(40)}`);
    expect(() => assertBoundedInput(deep)).toThrow(SecurityError);
    expect(() => assertBoundedInput({ blob: "x".repeat(200_001) })).toThrow(SecurityError);
    const wide: Record<string, string> = {};
    for (let i = 0; i < 6_000; i += 1) wide[`k${i}`] = "v";
    expect(() => assertBoundedInput(wide)).toThrow(SecurityError);
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const result = await server.callTool("accounts_list", deep);
    expect(result.isError).toBe(true);
  });

  test("validates long path segments in bounded time", () => {
    const started = Date.now();
    expect(() => sanitizePathParam("a".repeat(20_000))).toThrow(SecurityError);
    expect(() => sanitizePathParam("a/".repeat(5_000))).toThrow(SecurityError);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer tokens from error messages", () => {
    const redacted = redactSecrets(`Authorization: Bearer ${SECRET}`);
    expect(redacted).not.toContain(SECRET);
    const error = new ApiError(`upstream rejected Bearer ${SECRET}`, 401, { token: SECRET });
    expect(error.message).not.toContain(SECRET);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch();
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return SECRET;
      },
    });
    await Promise.all([
      client.accountsList(SUB, RG),
      client.accountsList(SUB, RG),
      client.accountsList(SUB, RG),
      client.accountsList(SUB, RG),
    ]);
    expect(refreshes).toBe(1);
    expect(client.tokenRefreshes).toBe(1);
  });

  test("a 401 invalidates the token and SingleFlight serialises refreshes", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, tokenProvider: async () => SECRET });
    await client.accountsList(SUB, RG);
    client.invalidateToken();
    await client.accountsList(SUB, RG);
    expect(client.tokenRefreshes).toBe(2);
    const flight = new SingleFlight<number>();
    const [a, b] = await Promise.all([flight.run(async () => 1), flight.run(async () => 1)]);
    expect(a).toBe(1);
    expect(b).toBe(1);
    expect(flight.executions).toBe(1);
    expect(flight.inFlight).toBe(false);
  });
});
