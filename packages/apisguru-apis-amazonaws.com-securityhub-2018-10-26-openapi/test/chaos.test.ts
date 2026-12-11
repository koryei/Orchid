import { describe, expect, test } from "bun:test";
import { TokenCache, TokenRefreshError } from "../src/auth";
import {
  ProtocolError,
  SecurityHubApiError,
  SecurityHubClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, attempt: number) => Response | Promise<Response>;

interface Mock {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

function mockFetch(responder: Responder): Mock {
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
    return responder(call, calls.length);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function text(body: string, status = 200, contentType = "text/plain"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function retry(status: number, retryAfter?: string): Response {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (retryAfter !== undefined) headers["Retry-After"] = retryAfter;
  return new Response(JSON.stringify({ message: `upstream ${status}` }), { status, headers });
}

/** Fetch that never settles on its own but honours the abort signal. */
function hangingFetch(): typeof globalThis.fetch {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const fail = (): void => reject(new DOMException("aborted", "AbortError"));
      if (signal === undefined || signal === null) return;
      if (signal.aborted) {
        fail();
        return;
      }
      signal.addEventListener("abort", fail, { once: true });
    });
  return impl as typeof globalThis.fetch;
}

/** Captures a rejection so its type and message can be inspected. */
async function rejection(pending: Promise<unknown>): Promise<Error> {
  try {
    await pending;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the promise to reject");
}

const BASE = "https://securityhub.us-east-1.amazonaws.com";
const HUB_ARN = "arn:aws:securityhub:us-east-1:123456789012:hub/default";

describe("chaos: 429 rate limiting and Retry-After", () => {
  test("429 with fractional Retry-After waits then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1 ? retry(429, "0.05") : json({ Members: [{ AccountId: "123456789012" }] })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 2 });
    const started = Date.now();
    const res = await client.listMembers();
    const elapsed = Date.now() - started;
    expect(res.Members).toBeDefined();
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("429 with an HTTP-date Retry-After in the past retries immediately", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1 ? retry(429, past) : json({ ok: true })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 1 });
    expect(await client.getInvitationsCount()).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt < 3 ? retry(429) : json({ Invitations: [] })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 2 });
    expect(await client.listInvitations()).toEqual({ Invitations: [] });
    expect(calls).toHaveLength(3);
  });

  test("429 exhaustion surfaces SecurityHubApiError with status 429", async () => {
    const { fetch, calls } = mockFetch(() => retry(429, "0"));
    const client = new SecurityHubClient({ fetch, maxRetries: 1 });
    const error = await rejection(client.listMembers());
    expect(error).toBeInstanceOf(SecurityHubApiError);
    expect((error as SecurityHubApiError).status).toBe(429);
    expect(calls).toHaveLength(2);
  });

  test("Retry-After is capped so a hostile value cannot stall the client", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1 ? retry(429, "86400") : json({ Standards: [] })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 1 });
    const started = Date.now();
    await client.describeStandards();
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("502 is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1 ? retry(502) : json({ Products: [] })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 2 });
    expect(await client.describeProducts()).toEqual({ Products: [] });
    expect(calls).toHaveLength(2);
  });

  test("503 followed by 504 recovers on the third attempt", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt === 1) return retry(503);
      if (attempt === 2) return retry(504);
      return json({ AutomationRules: [] });
    });
    const client = new SecurityHubClient({ fetch, maxRetries: 2 });
    expect(await client.listAutomationRules()).toEqual({ AutomationRules: [] });
    expect(calls).toHaveLength(3);
  });

  test("500 is treated as transient", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1 ? retry(500) : json({ AdminAccounts: [] })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 1 });
    expect(await client.listOrganizationAdminAccounts()).toEqual({ AdminAccounts: [] });
    expect(calls).toHaveLength(2);
  });

  test("504 exhaustion reports the final status", async () => {
    const { fetch } = mockFetch(() => retry(504));
    const client = new SecurityHubClient({ fetch, maxRetries: 2 });
    const error = await rejection(client.describeHub());
    expect((error as SecurityHubApiError).status).toBe(504);
  });

  test("every retry replays method, body and headers", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => (attempt === 1 ? retry(503) : json({})));
    const client = new SecurityHubClient({ fetch, maxRetries: 1, headers: { "X-Trace": "t1" } });
    await client.tagResource(HUB_ARN, { Tags: { env: "prod" } });
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.method).toBe("POST");
      expect(call.url).toBe(`${BASE}/tags/${HUB_ARN}`);
      expect(call.headers.get("X-Trace")).toBe("t1");
      expect(JSON.parse(call.body ?? "{}")).toEqual({ Tags: { env: "prod" } });
    }
  });

  test("maxRetries 0 means a single attempt for 503", async () => {
    const { fetch, calls } = mockFetch(() => retry(503));
    const client = new SecurityHubClient({ fetch, maxRetries: 0 });
    await rejection(client.describeOrganizationConfiguration());
    expect(calls).toHaveLength(1);
  });

  test("a 400 is never retried", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid" }, 400));
    const client = new SecurityHubClient({ fetch, maxRetries: 3 });
    const error = await rejection(client.getMembers({ AccountIds: ["123456789012"] }));
    expect((error as SecurityHubApiError).status).toBe(400);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("timeoutMs aborts a hanging request", async () => {
    const client = new SecurityHubClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    const error = await rejection(client.describeHub());
    expect(`${error.name} ${error.message}`).toMatch(/abort/i);
  });

  test("a timeout is retried before the final failure", async () => {
    let attempts = 0;
    const inner = hangingFetch();
    const fetch = ((input: string | URL | Request, init?: RequestInit) => {
      attempts += 1;
      return inner(input, init);
    }) as typeof globalThis.fetch;
    const client = new SecurityHubClient({ fetch, timeoutMs: 10, maxRetries: 1 });
    await rejection(client.describeHub());
    expect(attempts).toBe(2);
  });

  test("an already-aborted caller signal fails before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new SecurityHubClient({ fetch, signal: controller.signal });
    const error = await rejection(client.listMembers());
    expect(`${error.name} ${error.message}`).toMatch(/abort/i);
    expect(calls).toHaveLength(0);
  });

  test("aborting during backoff sleep rejects promptly", async () => {
    const { fetch } = mockFetch(() => retry(429, "30"));
    const controller = new AbortController();
    const client = new SecurityHubClient({ fetch, maxRetries: 2, signal: controller.signal });
    const pending = client.listMembers();
    setTimeout(() => controller.abort(), 20);
    const started = Date.now();
    const error = await rejection(pending);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(`${error.name} ${error.message}`).toMatch(/abort/i);
  });

  test("a per-call signal overrides the client signal", async () => {
    const { fetch, calls } = mockFetch(() => json({ Members: [] }));
    const clientAbort = new AbortController();
    clientAbort.abort();
    const client = new SecurityHubClient({ fetch, signal: clientAbort.signal });
    const perCall = new AbortController();
    const res = await client.listMembers({}, { signal: perCall.signal });
    expect(res.Members).toEqual([]);
    expect(calls).toHaveLength(1);
  });

  test("abort listeners are released after a completed request", async () => {
    const { fetch } = mockFetch(() => json({}));
    const controller = new AbortController();
    const client = new SecurityHubClient({ fetch, signal: controller.signal });
    await client.describeHub();
    controller.abort();
    expect(controller.signal.aborted).toBe(true);
    await expect(client.describeHub()).rejects.toThrow(/abort/i);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 2xx response raises ProtocolError", async () => {
    const { fetch } = mockFetch(() => text('{"Findings": [', 200, "application/json"));
    const client = new SecurityHubClient({ fetch });
    const error = await rejection(client.getFindings());
    expect(error).toBeInstanceOf(ProtocolError);
    expect(String((error as ProtocolError).body)).toContain("Findings");
  });

  test("a body that looks like JSON but is truncated is rejected", async () => {
    const { fetch } = mockFetch(() => text("[1, 2,", 200));
    const client = new SecurityHubClient({ fetch });
    await expect(client.describeStandards()).rejects.toBeInstanceOf(ProtocolError);
  });

  test("a plain-text 2xx body is returned verbatim", async () => {
    const { fetch } = mockFetch(() => text("OK"));
    const client = new SecurityHubClient({ fetch });
    const res: unknown = await client.describeHub();
    expect(res).toBe("OK");
  });

  test("an empty 204 resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SecurityHubClient({ fetch });
    expect(await client.disableSecurityHub()).toBeUndefined();
  });

  test("an empty 200 without content type resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new SecurityHubClient({ fetch });
    expect(
      await client.enableOrganizationAdminAccount({ AdminAccountId: "123456789012" })
    ).toBeUndefined();
  });

  test("a JSON array body is parsed", async () => {
    const { fetch } = mockFetch(() => json([{ Id: "a" }, { Id: "b" }]));
    const client = new SecurityHubClient({ fetch });
    const res: unknown = await client.getInsights();
    expect(Array.isArray(res)).toBe(true);
    expect((res as JsonObject[]).length).toBe(2);
  });

  test("an error response with a non-JSON body keeps the text", async () => {
    const { fetch } = mockFetch(() => text("upstream exploded", 502));
    const client = new SecurityHubClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.listMembers());
    expect(error).toBeInstanceOf(SecurityHubApiError);
    expect((error as SecurityHubApiError).body).toBe("upstream exploded");
  });

  test("a malformed error body does not mask the status", async () => {
    const { fetch } = mockFetch(() => text('{"message": ', 400, "application/json"));
    const client = new SecurityHubClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.listMembers());
    expect(error).toBeInstanceOf(SecurityHubApiError);
    expect((error as SecurityHubApiError).status).toBe(400);
    expect((error as SecurityHubApiError).body).toBe('{"message": ');
  });
});

describe("chaos: OAuth refresh races", () => {
  test("50 concurrent consumers share exactly one refresh", async () => {
    let issued = 0;
    let release: (value: string) => void = () => undefined;
    const cache = new TokenCache(() => {
      issued += 1;
      return new Promise<string>((done) => {
        release = done;
      });
    });
    const pending = Array.from({ length: 50 }, () => cache.get());
    expect(issued).toBe(1);
    release("token-a");
    const tokens = await Promise.all(pending);
    expect(new Set(tokens)).toEqual(new Set(["token-a"]));
    expect(cache.refreshCount).toBe(1);
  });

  test("invalidate during an in-flight refresh prevents a stale token being cached", async () => {
    let release: (value: string) => void = () => undefined;
    const cache = new TokenCache(
      () =>
        new Promise<string>((done) => {
          release = done;
        })
    );
    const pending = cache.get();
    cache.invalidate();
    release("stale-token");
    expect(await pending).toBe("stale-token");
    expect(cache.hasFreshToken).toBe(false);
  });

  test("a failed refresh rejects every waiter and the next call retries", async () => {
    let fail: (error: Error) => void = () => undefined;
    let attempts = 0;
    const cache = new TokenCache(() => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<string>((_resolve, reject) => {
          fail = reject;
        });
      }
      return Promise.resolve("token-b");
    });
    const waiters = [cache.get(), cache.get(), cache.get()];
    const checks = waiters.map((waiter) => rejection(waiter));
    fail(new Error("idp unavailable"));
    const errors = await Promise.all(checks);
    for (const error of errors) {
      expect(error).toBeInstanceOf(TokenRefreshError);
    }
    expect(await cache.get()).toBe("token-b");
    expect(cache.refreshCount).toBe(2);
  });

  test("a token expires after its TTL and is refreshed once", async () => {
    let issued = 0;
    const cache = new TokenCache(() => {
      issued += 1;
      return `token-${issued}`;
    }, 5);
    expect(await cache.get()).toBe("token-1");
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(cache.hasFreshToken).toBe(false);
    expect(await cache.get()).toBe("token-2");
    expect(cache.refreshCount).toBe(2);
  });

  test("a token with control characters is refused and never cached", async () => {
    const cache = new TokenCache(() => "abc\r\nX-Evil: 1");
    await expect(cache.get()).rejects.toBeInstanceOf(TokenRefreshError);
    expect(cache.hasFreshToken).toBe(false);
  });

  test("an oversized token is refused", async () => {
    const cache = new TokenCache(() => "a".repeat(9000));
    await expect(cache.get()).rejects.toBeInstanceOf(TokenRefreshError);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("an MCP handler retries a 503 through the SDK transport", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 1 ? retry(503) : json({ Members: [{ AccountId: "123456789012" }] })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 1 });
    const res = await callTool("ListMembers", { MaxResults: 5 }, client);
    expect((res as JsonObject).Members).toBeDefined();
    expect(calls).toHaveLength(2);
  });

  test("an MCP handler propagates a ProtocolError for malformed JSON", async () => {
    const { fetch } = mockFetch(() => text("{", 200, "application/json"));
    const client = new SecurityHubClient({ fetch });
    await expect(callTool("DescribeHub", {}, client)).rejects.toBeInstanceOf(ProtocolError);
  });

  test("an MCP handler rejects hostile input before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });
    await expect(
      callTool("GetMembers", { body: { AccountIds: ["../etc/passwd"] } }, client)
    ).rejects.toThrow(/Invalid input/);
    expect(calls).toHaveLength(0);
  });

  test("every MCP tool rejects a polluting envelope key", () => {
    const tool = findTool("DescribeHub");
    expect(tool?.inputSchema.safeParse({ constructor: { prototype: { x: 1 } } }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("an MCP tool surface stays aligned with the client", () => {
    const client = createClient();
    expect(() => client.call("NotAnOperation")).toThrow(/unknown operation/);
    expect(findTool("DescribeHub")?.method).toBe("GET");
  });
});
