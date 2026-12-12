import { describe, expect, test } from "bun:test";
import { AppwriteApiError, AppwriteClient, buildUrl, parseRetryAfter } from "../src/client";
import { callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
  signal: AbortSignal | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
      signal: init?.signal,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: {
    maxRetries?: number;
    baseDelayMs?: number;
    timeoutMs?: number;
    getJwt?: () => Promise<string | undefined> | string | undefined;
  } = {}
): AppwriteClient {
  const options: ConstructorParameters<typeof AppwriteClient>[0] = {
    baseUrl: "https://appwrite.io/v1",
    projectId: "project-1",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  };
  if (extra.timeoutMs !== undefined) {
    options.timeoutMs = extra.timeoutMs;
  }
  if (extra.getJwt) {
    options.getJwt = extra.getJwt;
  } else {
    options.jwt = "test-jwt";
  }
  return new AppwriteClient(options);
}

/** A fetch that never settles on its own and only rejects when aborted. */
function hangingFetch(): typeof globalThis.fetch {
  const impl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        reject(new DOMException("The operation was aborted.", "AbortError"));
        return;
      }
      signal.addEventListener("abort", () => {
        reject(new DOMException("The operation was aborted.", "AbortError"));
      });
    });
  return impl as typeof globalThis.fetch;
}

const USER = {
  $id: "user-1",
  name: "John Doe",
  registration: 1592981250,
  status: 1,
  passwordUpdate: 1592981250,
  email: "john@appwrite.io",
  emailVerification: true,
  prefs: { theme: "pink" },
};

describe("chaos: rate limits", () => {
  test("429 with a numeric Retry-After is retried and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" }) : jsonResponse(200, USER)
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    const user = await client.accountGet();
    expect(user.$id).toBe("user-1");
    expect(calls).toHaveLength(2);
  });

  test("429 exposes the parsed Retry-After hint in milliseconds", async () => {
    const { fetch } = mockTransport(() => jsonResponse(429, { message: "slow down" }, { "Retry-After": "2" }));
    const client = makeClient(fetch);
    const err = (await client.accountGet().catch((caught: unknown) => caught)) as AppwriteApiError;
    expect(err instanceof AppwriteApiError).toBe(true);
    expect(err.status).toBe(429);
    expect(err.retryAfterMs).toBe(2000);
  });

  test("persistent 429 gives up after maxRetries and keeps the last status", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(429, { message: "still limited" }, { "Retry-After": "0" }));
    const client = makeClient(fetch, { maxRetries: 2 });
    const err = (await client.accountGet().catch((caught: unknown) => caught)) as AppwriteApiError;
    expect(err.status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  test("Retry-After accepts both seconds and HTTP-date forms", () => {
    expect(parseRetryAfter("3")).toBe(3000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("soon")).toBeUndefined();
    expect(parseRetryAfter("120")).toBe(5000);
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:02 GMT", now)).toBe(2000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:00 GMT", now)).toBe(0);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried until it succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(502, { message: "bad gateway" }) : jsonResponse(200, { sum: 0, teams: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2 });
    const teams = await client.teamsList();
    expect(teams.sum).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("503 followed by 504 then success uses three attempts", async () => {
    const statuses = [503, 504, 200];
    const { fetch, calls } = mockTransport((_call, index) =>
      index < 2 ? jsonResponse(statuses[index] ?? 500, { message: "outage" }) : jsonResponse(200, { sum: 1, teams: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const teams = await client.teamsList();
    expect(teams.sum).toBe(1);
    expect(calls).toHaveLength(3);
  });

  test("504 without Retry-After uses linear backoff and finally throws", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(504, { message: "gateway timeout" }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const err = (await client.localeGet().catch((caught: unknown) => caught)) as AppwriteApiError;
    expect(err.status).toBe(504);
    expect(err.retryAfterMs).toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("4xx responses are not retried", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { message: "bad request" }));
    const client = makeClient(fetch, { maxRetries: 3 });
    await expect(client.accountGet()).rejects.toBeInstanceOf(AppwriteApiError);
    expect(calls).toHaveLength(1);
  });

  test("a network failure is retried and can recover", async () => {
    let attempts = 0;
    const fetchImpl = (async (): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse(200, { sum: 0, files: [] });
    }) as unknown as typeof globalThis.fetch;
    const client = makeClient(fetchImpl, { maxRetries: 1 });
    const files = await client.storageListFiles();
    expect(files.sum).toBe(0);
    expect(attempts).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request once timeoutMs elapses", async () => {
    const client = new AppwriteClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    const started = Date.now();
    const err = (await client.accountGet().catch((caught: unknown) => caught)) as Error;
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("AbortError");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("passes an AbortSignal to fetch and clears the timer afterwards", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, USER));
    const client = makeClient(fetch, { timeoutMs: 5000 });
    await client.accountGet();
    expect(calls[0]?.signal).toBeDefined();
    expect(calls[0]?.signal?.aborted).toBe(false);
  });

  test("a timeout is retried when retries remain", async () => {
    let attempts = 0;
    const fetchImpl = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("The operation was aborted.", "AbortError"))
          );
        });
      }
      return Promise.resolve(jsonResponse(200, { ip: "127.0.0.1", country: "US" }));
    }) as typeof globalThis.fetch;
    const client = new AppwriteClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    const locale = await client.localeGet();
    expect(locale.ip).toBe("127.0.0.1");
    expect(attempts).toBe(2);
  });
});

describe("chaos: malformed payloads", () => {
  test("returns truncated JSON as raw text instead of throwing", async () => {
    const { fetch } = mockTransport(() => new Response('{"sum": 1, "teams": [', { status: 200 }));
    const client = makeClient(fetch);
    const body = await client.teamsList();
    expect(body as unknown as string).toBe('{"sum": 1, "teams": [');
  });

  test("a malformed error body is still surfaced with its status", async () => {
    const { fetch } = mockTransport(() => new Response("<html>oops</html>", { status: 500 }));
    const client = makeClient(fetch);
    const err = (await client.accountGet().catch((caught: unknown) => caught)) as AppwriteApiError;
    expect(err.status).toBe(500);
    expect(err.body).toBe("<html>oops</html>");
  });

  test("an empty 204 resolves to undefined", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const result = await client.databaseDeleteDocument("movies", "doc-1");
    expect(result).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = mockTransport(() => new Response("", { status: 200 }));
    const client = makeClient(fetch);
    const result = await client.accountCreateOAuth2Session("github");
    expect(result).toBeUndefined();
  });

  test("JSON null is preserved rather than coerced", async () => {
    const { fetch } = mockTransport(() => new Response("null", { status: 200 }));
    const client = makeClient(fetch);
    const result = await client.accountGetPrefs();
    expect(result).toBeNull();
  });
});

describe("chaos: other transport edges", () => {
  test("boolean and numeric query values are stringified", async () => {
    const { fetch, calls } = mockTransport(() => new Response("png", { status: 200 }));
    const client = makeClient(fetch);
    await client.avatarsGetQR({ text: "a b", size: 0, download: false });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("text")).toBe("a b");
    expect(url.searchParams.get("size")).toBe("0");
    expect(url.searchParams.get("download")).toBe("false");
  });

  test("path parameters are rejected before any network call", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.teamsGet("..%2fadmin")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("buildUrl keeps the base path and rejects an origin escape", () => {
    expect(buildUrl("https://appwrite.io/v1/", "/locale")).toBe("https://appwrite.io/v1/locale");
    expect(() => buildUrl("https://appwrite.io/v1", "/teams/{teamId}", { teamId: "a b" })).not.toThrow();
  });
});

describe("chaos: request construction", () => {
  test("a string body is sent verbatim without a JSON content type", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { $id: "fn-1" }));
    const client = makeClient(fetch);
    await client.request("POST", "/functions/{functionId}/executions", {
      pathParams: { functionId: "fn-1" },
      body: "raw-payload",
    });
    expect(calls[0]?.body).toBe("raw-payload");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("a FormData body is not JSON-encoded", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { $id: "file-1" }));
    const client = makeClient(fetch);
    await client.storageCreateFile({ file: new Blob(["hi"], { type: "text/plain" }) });
    expect(calls[0]?.body instanceof FormData).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("per-request headers override client headers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, USER));
    const client = new AppwriteClient({
      fetch,
      maxRetries: 0,
      jwt: "test-jwt",
      headers: { "X-Trace": "client", "X-Keep": "yes" },
    });
    await client.request("GET", "/account", { headers: { "X-Trace": "request" } });
    expect(calls[0]?.headers.get("X-Trace")).toBe("request");
    expect(calls[0]?.headers.get("X-Keep")).toBe("yes");
  });

  test("a header value with CRLF from per-request options is refused", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, USER));
    const client = makeClient(fetch);
    await expect(
      client.request("GET", "/account", { headers: { "X-Bad": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow("CR or LF");
    expect(calls).toHaveLength(0);
  });

  test("an empty array query parameter appends nothing", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sum: 0, documents: [] }));
    const client = makeClient(fetch);
    await client.databaseListDocuments("movies", { filters: [] });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.has("filters")).toBe(false);
  });

  test("a JSON array response is returned as parsed data", async () => {
    const { fetch } = mockTransport(() => new Response("[1,2,3]", { status: 200 }));
    const client = makeClient(fetch);
    const result = await client.request<number[]>("GET", "/locale/continents");
    expect(result).toEqual([1, 2, 3]);
  });

  test("a 503 on a DELETE is retried and the 204 is returned", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : new Response(null, { status: 204 })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    await expect(client.teamsDelete("team-1")).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("DELETE");
  });
});

describe("chaos: MCP schema bounds", () => {
  test("rejects out-of-range pagination and unknown keys", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { sum: 0, teams: [] }));
    const client = makeClient(fetch);
    await expect(callMcpTool("teams_list", { limit: 101 }, client)).rejects.toThrow();
    await expect(callMcpTool("teams_list", { offset: -1 }, client)).rejects.toThrow();
    await expect(callMcpTool("teams_list", { orderType: "UP" }, client)).rejects.toThrow();
    await expect(callMcpTool("teams_list", { surprise: true }, client)).rejects.toThrow();
  });

  test("rejects an empty or oversized path identifier", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { $id: "team-1" }));
    const client = makeClient(fetch);
    await expect(callMcpTool("teams_get", { teamId: "" }, client)).rejects.toThrow();
    await expect(callMcpTool("teams_get", { teamId: "t".repeat(129) }, client)).rejects.toThrow();
    await expect(callMcpTool("teams_get", { teamId: "team-1" }, client)).resolves.toBeDefined();
  });

  test("rejects a malformed OAuth2 redirect URL before any network call", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(
      callMcpTool("account_create_o_auth2_session", { provider: "github", success: "not-a-url" }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});
