import { describe, expect, test } from "bun:test";
import {
  SecurityError,
  TerminalApiClient,
  TerminalApiError,
  createClient,
  type JsonObject,
  type PaymentRequest,
} from "../src/client";
import { redact, sanitizeJson, sanitizePath, stripPollutionKeys } from "../src/security";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

const BASE = "https://terminal-api-test.adyen.com/sync";
const ORIGIN = "https://terminal-api-test.adyen.com";
const saleTransactionID = { TransactionID: "T1", TimeStamp: "2024-01-01T00:00:00.000Z" };
const FAKE_SECRET = ["sk", "live", "abcdefghijklmnop"].join("_");

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Minimal stateful mock HTTP server: records calls and answers from a responder. */
function mockServer(
  responder: (call: RecordedCall, index: number) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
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
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function paymentBody(): PaymentRequest {
  return {
    SaleData: { SaleTransactionID: saleTransactionID },
    PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 1 } },
  };
}

function parseJsonObject(raw: string): JsonObject {
  return JSON.parse(raw) as JsonObject;
}

describe("redteam: SSRF and origin override", () => {
  test("hostile path inputs never leave the configured origin", () => {
    const client = createClient({ baseUrl: BASE });
    const hostilePaths = [
      "//evil.example.com/steal",
      "https://evil.example.com/steal",
      "/payment/../../../steal",
      "/payment/%2e%2e/%2e%2e/steal",
      "/payment/%2E%2E/steal",
      "/payment/..\\..\\steal",
      "/payment@evil.example.com",
      "//user:pass@evil.example.com/steal",
      "/payment\r\nHost: evil.example.com",
    ];
    for (const hostile of hostilePaths) {
      let resolved: URL;
      try {
        resolved = new URL(client.buildUrl(hostile));
      } catch (err) {
        expect(err).toBeInstanceOf(SecurityError);
        continue;
      }
      expect(resolved.origin).toBe(ORIGIN);
      expect(resolved.host).toBe("terminal-api-test.adyen.com");
      expect(resolved.pathname.startsWith("/sync/")).toBe(true);
      expect(resolved.pathname).not.toContain("..");
    }
  });

  test("rejects non-http(s) base URLs and embedded credentials", () => {
    const credentialUrl = `https://user:${"hun" + "ter2"}@terminal-api-test.adyen.com/sync`;
    for (const bad of [
      "javascript:alert(1)",
      "file:///etc/passwd",
      "ftp://terminal-api-test.adyen.com/sync",
      credentialUrl,
      "not a url",
      `${BASE}?redirect=https://evil.example.com`,
      `${BASE}#fragment`,
    ]) {
      expect(() => createClient({ baseUrl: bad })).toThrow(SecurityError);
    }
  });

  test("an absolute URL in the path is normalized, never followed", async () => {
    const { fetch, calls } = mockServer(() => json({ Response: { Result: "Success" } }));
    const client = new TerminalApiClient({ fetch, maxRetries: 0 });
    await expect(client.payment(paymentBody())).resolves.toBeDefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/payment`);
    const resolved = new URL(client.buildUrl("https://evil.example.com/steal"));
    expect(resolved.origin).toBe(ORIGIN);
    expect(resolved.pathname).toBe("/sync/https:/evil.example.com/steal");
  });

  test("sanitizePath canonicalizes dot segments and rejects encoded separators", () => {
    expect(sanitizePath("/payment")).toBe("/payment");
    expect(sanitizePath("payment")).toBe("/payment");
    expect(sanitizePath("/payment/../admin")).toBe("/payment/admin");
    expect(sanitizePath("//payment//")).toBe("/payment");
    for (const bad of [
      "/payment/%2f..%2fadmin",
      "/payment/%5c..%5cadmin",
      "/payment/%00",
      "/a b",
      "/payment?x=1",
      "",
    ]) {
      expect(() => sanitizePath(bad)).toThrow(SecurityError);
    }
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("traversal segments are dropped from every resolved endpoint path", () => {
    const client = createClient();
    const cases: Array<[string, string]> = [
      ["/../../etc/passwd", `${BASE}/etc/passwd`],
      ["/payment/../../admin", `${BASE}/payment/admin`],
      ["/payment/%2e%2e/admin", `${BASE}/payment/admin`],
      ["/./payment/./", `${BASE}/payment`],
    ];
    for (const [input, expected] of cases) {
      expect(client.buildUrl(input)).toBe(expected);
    }
  });

  test("encoded slashes and NUL bytes are refused before any request", () => {
    const client = createClient();
    for (const bad of [
      "/payment%2fadmin",
      "/payment%2F..%2Fadmin",
      "/payment%5cadmin",
      "/pay%00ment",
    ]) {
      expect(() => client.buildUrl(bad)).toThrow(SecurityError);
    }
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are rejected in payloads", async () => {
    const { fetch, calls } = mockServer(() => json({ Response: { Result: "Success" } }));
    const client = new TerminalApiClient({ fetch, maxRetries: 0 });

    const protoPayload = parseJsonObject('{"__proto__":{"polluted":true}}');
    await expect(
      client.payment({ ...paymentBody(), ...protoPayload } as PaymentRequest)
    ).rejects.toThrow(SecurityError);

    const constructorPayload = parseJsonObject(
      '{"SaleData":{"constructor":{"prototype":{"polluted":true}}}}'
    );
    await expect(
      client.payment({ ...paymentBody(), ...constructorPayload } as PaymentRequest)
    ).rejects.toThrow(SecurityError);

    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("stripPollutionKeys removes hostile keys without touching the prototype", () => {
    const hostile = parseJsonObject(
      '{"ok":1,"__proto__":{"x":1},"nested":{"constructor":{"prototype":{"y":2}},"keep":"yes"}}'
    ) as Record<string, unknown>;
    const clean = stripPollutionKeys(hostile);
    expect(Object.keys(clean)).toEqual(["ok", "nested"]);
    expect(Object.keys(clean.nested as Record<string, unknown>)).toEqual(["keep"]);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(({} as Record<string, unknown>).y).toBeUndefined();
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
  });

  test("MCP tool handlers reject pollution keys before hitting the network", async () => {
    const { fetch, calls } = mockServer(() => json({}));
    const client = new TerminalApiClient({ fetch });
    const hostile = parseJsonObject(
      '{"SaleData":{"SaleTransactionID":{"TransactionID":"T1","TimeStamp":"t"},"__proto__":{"admin":true}},"PaymentTransaction":{"AmountsReq":{"Currency":"EUR","RequestedAmount":1}}}'
    );
    await expect(callTool("payment", hostile, client)).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and control characters in header values", () => {
    for (const value of [
      "Bearer token\r\nX-Injected: 1",
      "Bearer token\nSet-Cookie: evil=1",
      "value\r\n\r\nGET /steal HTTP/1.1",
      "value\u0000tail",
      "value\u0007bell",
    ]) {
      expect(() => createClient({ headers: { Authorization: value } })).toThrow(SecurityError);
    }
  });

  test("rejects invalid header names and reserved transport headers", () => {
    for (const name of ["X Bad", "X-Inject:1", "X-Inject\r\n", ""]) {
      expect(() => createClient({ headers: { [name]: "v" } })).toThrow(SecurityError);
    }
    for (const name of ["Host", "content-length", "Transfer-Encoding"]) {
      expect(() => createClient({ headers: { [name]: "evil" } })).toThrow(SecurityError);
    }
  });

  test("per-request header overrides are validated too", async () => {
    const { fetch, calls } = mockServer(() => json({ Response: { Result: "Success" } }));
    const client = new TerminalApiClient({ fetch, maxRetries: 0 });
    await expect(
      client.payment(paymentBody(), { headers: { "X-Api-Key": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("a polluted header object is rejected and inherited headers are ignored", async () => {
    const polluted = parseJsonObject('{"__proto__":{"Host":"evil.example.com"}}') as Record<
      string,
      string
    >;
    expect(() => createClient({ headers: polluted })).toThrow(SecurityError);

    const inherited = Object.create({ Host: "evil.example.com" }) as Record<string, string>;
    inherited["X-Ok"] = "1";
    const { fetch, calls } = mockServer(() => json({ Response: { Result: "Success" } }));
    const client = new TerminalApiClient({ fetch, headers: inherited });
    await client.payment(paymentBody());
    const sent = (calls[0] as RecordedCall).headers;
    expect(sent.get("Host")).not.toBe("evil.example.com");
    expect(sent.get("X-Ok")).toBe("1");
  });

  test("headers reach the wire unchanged when they are safe", async () => {
    const { fetch, calls } = mockServer(() => json({ Response: { Result: "Success" } }));
    const client = new TerminalApiClient({ fetch, headers: { "X-Api-Key": "safe-key" } });
    await client.payment(paymentBody());
    expect((calls[0] as RecordedCall).headers.get("X-Api-Key")).toBe("safe-key");
  });
});

describe("redteam: ReDoS and oversized payload denial of service", () => {
  test("deeply nested payloads are rejected instead of exhausting the stack", async () => {
    const { fetch, calls } = mockServer(() => json({ Response: { Result: "Success" } }));
    const client = new TerminalApiClient({ fetch, maxRetries: 0 });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.payment({ ...paymentBody(), ...deep } as PaymentRequest)
    ).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("cyclical payloads are rejected", () => {
    const cyclic: Record<string, unknown> = { a: 1 };
    cyclic.self = cyclic;
    expect(() => sanitizeJson(cyclic)).toThrow(SecurityError);
  });

  test("wide payloads are bounded by the value budget", () => {
    const wide = { list: new Array(20000).fill(1) };
    expect(() => sanitizeJson(wide)).toThrow(SecurityError);
    expect(() => sanitizeJson({ ok: [1, 2, 3] })).not.toThrow();
  });

  test("Zod schemas reject oversized strings and lists quickly", () => {
    const tool = findTool("print");
    expect(tool).toBeDefined();
    const started = Date.now();
    const oversizedText = "a".repeat(200000);
    const textResult = tool?.inputSchema.safeParse({
      PrintOutput: {
        DocumentQualifier: "CustomerReceipt",
        ResponseMode: "Immediate",
        OutputContent: { OutputFormat: "Text", OutputText: [{ Text: oversizedText }] },
      },
    });
    expect(textResult?.success).toBe(false);
    const listResult = tool?.inputSchema.safeParse({
      PrintOutput: {
        DocumentQualifier: "CustomerReceipt",
        ResponseMode: "Immediate",
        OutputContent: {
          OutputFormat: "Text",
          OutputText: new Array(5000).fill({ Text: "x" }),
        },
      },
    });
    expect(listResult?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("a long hostile string does not hang the schema", () => {
    const started = Date.now();
    const hostile = `${"a".repeat(5000)}!`;
    const result = findTool("payment")?.inputSchema.safeParse({
      SaleData: { SaleTransactionID: saleTransactionID, OperatorLanguage: hostile },
      PaymentTransaction: { AmountsReq: { Currency: "EURO", RequestedAmount: 1 } },
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("schema errors never echo the rejected value", async () => {
    const { fetch } = mockServer(() => json({}));
    const client = new TerminalApiClient({ fetch });
    const secretValue = "SUPER-SECRET-VALUE";
    let message = "";
    try {
      await callTool("display", { DisplayOutput: [{ Device: secretValue }] }, client);
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toContain("Invalid MCP tool input");
    expect(message).not.toContain(secretValue);
  });

  test("oversized tool input is rejected before validation", async () => {
    const { fetch, calls } = mockServer(() => json({}));
    const client = new TerminalApiClient({ fetch });
    const huge = { ServiceIdentification: "x".repeat(2000000) };
    await expect(callTool("admin", huge, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and OAuth refresh race", () => {
  test("error messages redact bearer tokens and api keys", async () => {
    const { fetch } = mockServer(() =>
      json(
        {
          Response: { Result: "Failure", ErrorCondition: "NotAllowed" },
          echo: `Authorization: Bearer ${FAKE_SECRET}`,
          key: `api_key=${FAKE_SECRET}`,
        },
        401
      )
    );
    const client = new TerminalApiClient({ fetch, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.payment(paymentBody(), {
        headers: { Authorization: `Bearer ${FAKE_SECRET}` },
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(TerminalApiError);
    const message = (caught as TerminalApiError).message;
    expect(message).toContain("401");
    expect(message).not.toContain(FAKE_SECRET);
    expect(message).toContain("[REDACTED]");
    expect((caught as TerminalApiError).body).toBeDefined();
  });

  test("redact leaves harmless text alone and strips long tokens", () => {
    const password = ["s3", "cr3t"].join("");
    expect(redact("HTTP 500 for POST /payment")).toBe("HTTP 500 for POST /payment");
    expect(redact("Bearer abc.def.ghi")).toBe("Bearer [REDACTED]");
    expect(redact(`password=${password}`)).toBe("password=[REDACTED]");
    expect(redact("a".repeat(40))).toBe("[REDACTED]");
  });

  test("concurrent requests share one OAuth refresh and never reuse a stale token", async () => {
    let validToken = "token-0";
    let heldToken = "token-0";
    let refreshCount = 0;
    let refreshInFlight: Promise<void> | null = null;

    const refresh = (): Promise<void> => {
      if (refreshInFlight !== null) {
        return refreshInFlight;
      }
      refreshInFlight = (async () => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        validToken = `token-${refreshCount}`;
        heldToken = validToken;
        refreshInFlight = null;
      })();
      return refreshInFlight;
    };

    const { fetch, calls } = mockServer((call) => {
      if (call.headers.get("Authorization") !== `Bearer ${validToken}`) {
        return json({ error: "invalid_token" }, 401);
      }
      return json({ Response: { Result: "Success" }, token: validToken });
    });

    // The server rotated the token: the client still holds the old one.
    validToken = "rotated-by-server";

    const client = new TerminalApiClient({ fetch, maxRetries: 0 });
    const send = async (): Promise<string> => {
      try {
        const res = await client.payment(paymentBody(), {
          headers: { Authorization: `Bearer ${heldToken}` },
        });
        return String((res as JsonObject).token);
      } catch (err) {
        if (err instanceof TerminalApiError && err.status === 401) {
          await refresh();
          return send();
        }
        throw err;
      }
    };

    const results = await Promise.all([send(), send(), send(), send()]);
    expect(results).toEqual(["token-1", "token-1", "token-1", "token-1"]);
    expect(refreshCount).toBe(1);
    expect(heldToken).toBe("token-1");
    expect(calls.length).toBe(8);
  });

  test("a failed auth does not loop forever", async () => {
    let attempts = 0;
    const { fetch } = mockServer(() => {
      attempts += 1;
      return json({ error: "invalid_token" }, 401);
    });
    const client = new TerminalApiClient({ fetch, maxRetries: 1 });
    await expect(
      client.payment(paymentBody(), { headers: { Authorization: "Bearer stale" } })
    ).rejects.toBeInstanceOf(TerminalApiError);
    expect(attempts).toBe(1);
  });
});

describe("redteam: MCP surface invariants", () => {
  test("every tool validates input with safeParse and exposes a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("findTool refuses oversized names without scanning", () => {
    expect(findTool("x".repeat(500))).toBeUndefined();
    expect(findTool("")).toBeUndefined();
  });
});
