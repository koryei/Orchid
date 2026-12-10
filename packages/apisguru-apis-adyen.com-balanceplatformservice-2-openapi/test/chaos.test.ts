import { describe, expect, test } from "bun:test";
import {
  BalancePlatformApiError,
  BalancePlatformClient,
  DEFAULT_BASE_URL,
  MAX_RETRY_DELAY_MS,
  RETRYABLE_STATUS_CODES,
  retryDelayMs,
  type JsonObject,
} from "../src/client";
import { callTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

function hungFetch(): typeof globalThis.fetch {
  const impl = async (
    _input: string | URL | Request,
    _init?: RequestInit
  ): Promise<Response> =>
    new Promise<Response>((_resolve, _reject) => {
      // Never settles: simulates a socket that hangs until aborted.
    });
  return impl as typeof globalThis.fetch;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const BASE = DEFAULT_BASE_URL;

describe("chaos: 429 rate limiting", () => {
  test("retries after a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ errorCode: "rate" }, 429, { "Retry-After": "0" });
      }
      return json({ id: "BP1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 2 });

    const res = await client.getBalancePlatform("BP1");

    expect(res.id).toBe("BP1");
    expect(calls).toHaveLength(2);
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/balancePlatforms/BP1`);
  });

  test("retries a 429 without Retry-After", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ errorCode: "rate" }, 429);
      }
      return json({ id: "BA1", accountHolderId: "AH1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    const res = await client.getBalanceAccount("BA1");

    expect(res.accountHolderId).toBe("AH1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces the parsed 429 body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "rate_limit" }, 429));
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    let caught: unknown;
    try {
      await client.getGrantAccount("GA1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(BalancePlatformApiError);
    const apiError = caught as BalancePlatformApiError;
    expect(apiError.status).toBe(429);
    expect((apiError.body as JsonObject).errorCode).toBe("rate_limit");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 and succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? new Response("bad gateway", { status: 502 }) : json({ id: "GA1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    const res = await client.getGrantAccount("GA1");

    expect(res.id).toBe("GA1");
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? new Response("unavailable", { status: 503 }) : json({ id: "PI1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    const res = await client.getPaymentInstrument("PI1");

    expect(res.id).toBe("PI1");
    expect(calls).toHaveLength(2);
  });

  test("retries a 504 and succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? new Response("gateway timeout", { status: 504 }) : json({ id: "TR1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    const res = await client.getTransactionRule("TR1");

    expect(res.transactionRule).toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("walks a mixed 429, 503, 200 stateful sequence", async () => {
    const statuses = [429, 503, 200];
    const { fetch, calls } = mockFetch((_call, index) => {
      const status = statuses[index] ?? 200;
      if (status === 200) {
        return json({ id: "AH1", legalEntityId: "LE1" });
      }
      return json({ errorCode: `transient_${status}` }, status);
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 2 });

    const res = await client.getAccountHolder("AH1");

    expect(res.legalEntityId).toBe("LE1");
    expect(calls).toHaveLength(3);
  });

  test("does not retry a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "invalid" }, 400));
    const client = new BalancePlatformClient({ fetch, maxRetries: 3 });

    await expect(client.getAccountHolder("AH1")).rejects.toBeInstanceOf(BalancePlatformApiError);
    expect(calls).toHaveLength(1);
  });

  test("reuses method, headers and body across retries", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? new Response("unavailable", { status: 503 })
        : json({ id: "AH1", legalEntityId: "LE1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1, headers: { "X-Api-Key": "k1" } });

    await client.createAccountHolder({ legalEntityId: "LE1" });

    expect(calls).toHaveLength(2);
    const first = calls[0] as RecordedCall;
    const second = calls[1] as RecordedCall;
    expect(first.method).toBe("POST");
    expect(second.method).toBe("POST");
    expect(second.body).toBe(first.body);
    expect(second.headers.get("X-Api-Key")).toBe("k1");
  });

  test("retries a transport failure and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("socket hang up");
      }
      return json({ id: "BP1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    const res = await client.getBalancePlatform("BP1");

    expect(res.id).toBe("BP1");
    expect(calls).toHaveLength(2);
  });

  test("reports the attempt count when transport failures persist", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new Error("connection reset");
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    let message = "";
    try {
      await client.getBalancePlatform("BP1");
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain("failed after 2 attempts");
    expect(message).toContain("balancePlatforms/BP1");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: retry backoff math", () => {
  test("honors a numeric Retry-After in seconds", () => {
    expect(retryDelayMs(0, 50, "1")).toBe(1000);
    expect(retryDelayMs(3, 50, "2")).toBe(2000);
  });

  test("clamps Retry-After to the maximum delay", () => {
    expect(retryDelayMs(0, 50, "120")).toBe(MAX_RETRY_DELAY_MS);
  });

  test("honors an HTTP-date Retry-After", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:27:30 GMT");
    expect(retryDelayMs(0, 50, "Wed, 21 Oct 2015 07:28:00 GMT", now)).toBe(2000);
  });

  test("falls back to linear backoff for an unparseable Retry-After", () => {
    expect(retryDelayMs(1, 50, "soon")).toBe(100);
    expect(retryDelayMs(2, 25, null)).toBe(75);
  });

  test("treats zero and negative Retry-After as absent", () => {
    expect(retryDelayMs(0, 50, "0")).toBe(50);
    expect(retryDelayMs(0, 50, "-5")).toBe(50);
    expect(retryDelayMs(0, 50, "")).toBe(50);
  });

  test("declares exactly the retryable status codes", () => {
    expect([...RETRYABLE_STATUS_CODES].sort((a, b) => a - b)).toEqual([429, 502, 503, 504]);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hung request when the timeout elapses", async () => {
    const client = new BalancePlatformClient({ fetch: hungFetch(), timeoutMs: 5, maxRetries: 0 });

    await expect(client.getBalancePlatform("BP1")).rejects.toThrow(/failed after 1 attempts/);
  });

  test("retries after a timeout and exhausts maxRetries", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Promise<Response>((_resolve, _reject) => {
          // Never settles: forces the timeout path on every attempt.
        })
    );
    const client = new BalancePlatformClient({ fetch, timeoutMs: 5, maxRetries: 2 });

    await expect(client.getBalancePlatform("BP1")).rejects.toThrow(/failed after 3 attempts/);
    expect(calls).toHaveLength(3);
  });

  test("does not send a request with an already aborted signal", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({ id: "BP1" }));
    const client = new BalancePlatformClient({ fetch, signal: controller.signal });
    controller.abort();

    await expect(client.getBalancePlatform("BP1")).rejects.toThrow(/aborted by the caller/);
    expect(calls).toHaveLength(0);
  });

  test("aborts an in-flight request through the external signal", async () => {
    const controller = new AbortController();
    const client = new BalancePlatformClient({
      fetch: hungFetch(),
      signal: controller.signal,
      timeoutMs: 1000,
    });

    const pending = client.getBalancePlatform("BP1");
    controller.abort();

    await expect(pending).rejects.toThrow(/aborted by the caller/);
  });

  test("per-request signals override the client signal", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({ id: "BP1" }));
    const client = new BalancePlatformClient({ fetch });

    const res = await client.getBalancePlatform("BP1", { signal: controller.signal });

    expect(res.id).toBe("BP1");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: response body edge cases", () => {
  test("returns raw text for malformed JSON on a success response", async () => {
    const { fetch } = mockFetch(() => new Response("not-json", { status: 200 }));
    const client = new BalancePlatformClient({ fetch });

    const res: unknown = await client.getBalancePlatform("BP1");

    expect(res).toBe("not-json");
  });

  test("keeps raw text in the error body for malformed JSON failures", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 500 }));
    const client = new BalancePlatformClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getBalancePlatform("BP1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(BalancePlatformApiError);
    expect((caught as BalancePlatformApiError).body).toBe("<html>oops</html>");
  });

  test("resolves undefined for an empty 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new BalancePlatformClient({ fetch });

    const res = await client.updateNetworkToken("NT1", { status: "inactive" });

    expect(res).toBeUndefined();
    expect((calls[0] as RecordedCall).method).toBe("PATCH");
  });

  test("resolves undefined for an empty 200", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new BalancePlatformClient({ fetch });

    const res: unknown = await client.getBalanceAccount("BA1");

    expect(res).toBeUndefined();
  });

  test("parses a JSON 200 body into an object", async () => {
    const { fetch } = mockFetch(() => json({ id: "BA1", accountHolderId: "AH1" }));
    const client = new BalancePlatformClient({ fetch });

    const res = await client.getBalanceAccount("BA1");

    expect(res.id).toBe("BA1");
    expect(res.accountHolderId).toBe("AH1");
  });
});

describe("chaos: concurrent OAuth refresh races", () => {
  test("collapses concurrent refreshes into a single flight", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ id: "BA1", accountHolderId: "AH1" }));
    const client = new BalancePlatformClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        await sleep(5);
        return `token-${refreshes}`;
      },
    });

    const results = await Promise.all([
      client.getBalanceAccount("BA1"),
      client.getBalanceAccount("BA1"),
      client.getBalanceAccount("BA1"),
      client.getBalanceAccount("BA1"),
      client.getBalanceAccount("BA1"),
    ]);

    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    const authValues = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect([...authValues]).toEqual(["Bearer token-1"]);
  });

  test("refreshes again after a 401 invalidates the token", async () => {
    let issued = 0;
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? json({ errorCode: "unauthorized" }, 401)
        : json({ id: "AH1", legalEntityId: "LE1" });
    });
    const client = new BalancePlatformClient({
      fetch,
      maxRetries: 0,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });

    await expect(client.getAccountHolder("AH1")).rejects.toBeInstanceOf(BalancePlatformApiError);
    await client.getAccountHolder("AH1");

    expect(issued).toBe(2);
    expect((calls[0] as RecordedCall).headers.get("Authorization")).toBe("Bearer token-1");
    expect((calls[1] as RecordedCall).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("refreshes once the cached token ttl expires", async () => {
    let issued = 0;
    const { fetch } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({
      fetch,
      tokenTtlMs: 1,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });

    await client.getAccountHolder("AH1");
    await sleep(5);
    await client.getAccountHolder("AH1");

    expect(issued).toBe(2);
  });

  test("retries a failed token refresh and then succeeds", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({
      fetch,
      maxRetries: 1,
      accessToken: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "token-ok";
      },
    });

    const res = await client.getAccountHolder("AH1");

    expect(res.id).toBe("AH1");
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(1);
    expect((calls[0] as RecordedCall).headers.get("Authorization")).toBe("Bearer token-ok");
  });

  test("does not attach an Authorization header without a token source", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({ fetch });

    await client.getAccountHolder("AH1");

    expect((calls[0] as RecordedCall).headers.get("Authorization")).toBeNull();
  });
});

describe("chaos: MCP dispatch under stress", () => {
  test("MCP tool dispatch survives a transient 503", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? new Response("unavailable", { status: 503 })
        : json({ id: "AH1", legalEntityId: "LE1" });
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    const res = await callTool("getAccountHolder", { id: "AH1" }, client);

    expect((res as JsonObject).id).toBe("AH1");
    expect(calls).toHaveLength(2);
  });

  test("MCP tool rejects invalid input before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BalancePlatformClient({ fetch });

    await expect(callTool("getAccountHolder", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("MCP tool rejects an unknown name", async () => {
    await expect(callTool("doesNotExist", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("MCP tool surfaces the SDK error body after retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "rate_limit" }, 429));
    const client = new BalancePlatformClient({ fetch, maxRetries: 1 });

    let caught: unknown;
    try {
      await callTool("getBalanceAccount", { id: "BA1" }, client);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(BalancePlatformApiError);
    expect((caught as BalancePlatformApiError).status).toBe(429);
    expect(calls).toHaveLength(2);
  });
});
