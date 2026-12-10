import { describe, expect, test } from "bun:test";
import {
  MgnApiError,
  MgnClient,
  buildRequestUrl,
  type JsonObject,
} from "../src/client";
import { callTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface ScriptStep {
  status: number;
  body?: string;
  headers?: Record<string, string>;
}

/**
 * Stateful scripted mock HTTP server: the n-th request receives the n-th
 * scripted step, and every request after the script is exhausted keeps
 * receiving the final step. Every call is recorded for assertions.
 */
function mockServer(steps: ScriptStep[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const step = steps[Math.min(calls.length - 1, steps.length - 1)];
    if (step === undefined) {
      return new Response("", { status: 200 });
    }
    return new Response(step.body ?? "", { status: step.status, headers: step.headers });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** A fetch that never settles on its own but honours the abort signal. */
function hangingFetch(): typeof globalThis.fetch {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted by signal")));
    });
  return impl as typeof globalThis.fetch;
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://mgn.us-east-1.amazonaws.com";
const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const RESOURCE_ARN = "arn:aws:mgn:us-east-1:123456789012:source-server/s-1234567890abcdef0";

describe("429 rate limiting", () => {
  test("retries after a 429 carrying Retry-After in seconds", async () => {
    const { fetch, calls } = mockServer([
      { status: 429, body: "slow down", headers: { "Retry-After": "0.001" } },
      { status: 200, body: JSON.stringify({ sourceServerID: SOURCE_SERVER_ID }) },
    ]);
    const client = new MgnClient({ fetch, maxRetries: 2 });

    const res = await client.pauseReplication({ sourceServerID: SOURCE_SERVER_ID });

    expect(res.sourceServerID).toBe(SOURCE_SERVER_ID);
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).url).toBe(`${BASE}/PauseReplication`);
  });

  test("retries after a 429 with a fractional Retry-After value", async () => {
    const { fetch, calls } = mockServer([
      { status: 429, headers: { "Retry-After": "0.002" } },
      { status: 200, body: "{}" },
    ]);
    const client = new MgnClient({ fetch, maxRetries: 1 });

    await client.initializeService();

    expect(calls).toHaveLength(2);
  });

  test("treats a non-numeric Retry-After as exponential backoff and still retries", async () => {
    const { fetch, calls } = mockServer([
      { status: 429, headers: { "Retry-After": "not-a-number" } },
      { status: 200, body: "{}" },
    ]);
    const client = new MgnClient({ fetch, maxRetries: 1 });

    await client.initializeService();

    expect(calls).toHaveLength(2);
  });

  test("gives up after maxRetries and throws MgnApiError with the parsed body", async () => {
    const { fetch, calls } = mockServer([
      {
        status: 429,
        body: JSON.stringify({ __type: "ThrottlingException", message: "rate exceeded" }),
        headers: { "Retry-After": "0.001" },
      },
    ]);
    const client = new MgnClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.initializeService();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MgnApiError);
    expect((caught as MgnApiError).status).toBe(429);
    expect(((caught as MgnApiError).body as JsonObject).message).toBe("rate exceeded");
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 429 when maxRetries is zero", async () => {
    const { fetch, calls } = mockServer([{ status: 429, headers: { "Retry-After": "0.001" } }]);
    const client = new MgnClient({ fetch, maxRetries: 0 });

    await expect(client.initializeService()).rejects.toBeInstanceOf(MgnApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("transient outages", () => {
  test("retries a 502 bad gateway and then succeeds", async () => {
    const { fetch, calls } = mockServer([
      { status: 502, body: "bad gateway" },
      { status: 200, body: JSON.stringify({ ok: true }) },
    ]);
    const client = new MgnClient({ fetch, maxRetries: 1 });

    const res = await client.listWaves({});

    expect((res as JsonObject).ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 twice before succeeding", async () => {
    const { fetch, calls } = mockServer([
      { status: 503 },
      { status: 503 },
      { status: 200, body: "{}" },
    ]);
    const client = new MgnClient({ fetch, maxRetries: 3 });

    await client.initializeService();

    expect(calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = mockServer([{ status: 504 }, { status: 200, body: "{}" }]);
    const client = new MgnClient({ fetch, maxRetries: 1 });

    await client.initializeService();

    expect(calls).toHaveLength(2);
  });

  test("retries a 500 internal error", async () => {
    const { fetch, calls } = mockServer([{ status: 500 }, { status: 200, body: "{}" }]);
    const client = new MgnClient({ fetch, maxRetries: 1 });

    await client.initializeService();

    expect(calls).toHaveLength(2);
  });

  test("surfaces the final 503 payload once retries are exhausted", async () => {
    const { fetch } = mockServer([{ status: 503, body: JSON.stringify({ message: "unavailable" }) }]);
    const client = new MgnClient({ fetch, maxRetries: 1 });

    let caught: unknown;
    try {
      await client.initializeService();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MgnApiError);
    expect((caught as MgnApiError).status).toBe(503);
    expect(((caught as MgnApiError).body as JsonObject).message).toBe("unavailable");
  });

  test("does not retry a non-retryable 403", async () => {
    const { fetch, calls } = mockServer([{ status: 403, body: "{}" }]);
    const client = new MgnClient({ fetch, maxRetries: 3 });

    await expect(client.initializeService()).rejects.toBeInstanceOf(MgnApiError);
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 404", async () => {
    const { fetch, calls } = mockServer([{ status: 404, body: "{}" }]);
    const client = new MgnClient({ fetch, maxRetries: 3 });

    await expect(client.initializeService()).rejects.toBeInstanceOf(MgnApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    const client = new MgnClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });

    await expect(client.initializeService()).rejects.toThrow(/aborted/);
  });

  test("propagates an external abort mid-flight", async () => {
    const controller = new AbortController();
    const client = new MgnClient({ fetch: hangingFetch(), maxRetries: 0 });

    const pending = client.initializeService({ signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toThrow(/aborted/);
  });

  test("keeps the timeout configured per client instance", async () => {
    const client = new MgnClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    const startedAt = Date.now();

    await expect(client.initializeService()).rejects.toThrow();

    expect(Date.now() - startedAt).toBeLessThan(2000);
  });
});

describe("malformed payloads", () => {
  test("returns raw text when a 200 response is not JSON", async () => {
    const { fetch } = mockServer([{ status: 200, body: "<html>not json</html>" }]);
    const client = new MgnClient({ fetch });

    const res = await client.initializeService();

    expect(res as unknown as string).toBe("<html>not json</html>");
  });

  test("returns raw text when a truncated JSON document arrives", async () => {
    const { fetch } = mockServer([{ status: 200, body: '{"items": [' }]);
    const client = new MgnClient({ fetch });

    const res = await client.listWaves({});

    expect(res as unknown as string).toBe('{"items": [');
  });

  test("keeps the raw error body when an error response is not JSON", async () => {
    const { fetch } = mockServer([{ status: 400, body: "plain text failure" }]);
    const client = new MgnClient({ fetch });

    let caught: unknown;
    try {
      await client.initializeService();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MgnApiError);
    expect((caught as MgnApiError).body).toBe("plain text failure");
  });

  test("resolves undefined for an empty 204 response", async () => {
    const { fetch } = mockServer([{ status: 204 }]);
    const client = new MgnClient({ fetch });

    const res = await client.deleteVcenterClient({ vcenterClientID: "vcc-1234567890abcdef0" });

    expect(res).toBeUndefined();
  });

  test("resolves undefined for an empty 200 body", async () => {
    const { fetch } = mockServer([{ status: 200 }]);
    const client = new MgnClient({ fetch });

    const res = await client.tagResource(RESOURCE_ARN, { tags: { env: "prod" } });

    expect(res).toBeUndefined();
  });
});

describe("headers, bodies and signing", () => {
  test("merges per-request headers over the client defaults", async () => {
    const { fetch, calls } = mockServer([{ status: 200, body: "{}" }]);
    const client = new MgnClient({ fetch, headers: { "X-Default": "1", "X-Override": "default" } });

    await client.initializeService({ headers: { "X-Override": "per-call", "X-Extra": "2" } });

    const headers = callAt(calls, 0).headers;
    expect(headers.get("X-Default")).toBe("1");
    expect(headers.get("X-Override")).toBe("per-call");
    expect(headers.get("X-Extra")).toBe("2");
  });

  test("runs the signer once per retry attempt", async () => {
    const { fetch, calls } = mockServer([
      { status: 503 },
      { status: 200, body: "{}" },
    ]);
    let signed = 0;
    const client = new MgnClient({
      fetch,
      maxRetries: 1,
      signer: () => {
        signed += 1;
        return { Authorization: `Bearer token-${signed}` };
      },
    });

    await client.initializeService();

    expect(signed).toBe(2);
    expect(callAt(calls, 0).headers.get("Authorization")).toBe("Bearer token-1");
    expect(callAt(calls, 1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("GET requests carry no body", async () => {
    const { fetch, calls } = mockServer([{ status: 200, body: "{}" }]);
    const client = new MgnClient({ fetch });

    await client.describeVcenterClients({ maxResults: 3 });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });
});

describe("stateful pagination", () => {
  test("follows nextToken until the server stops returning one", async () => {
    const { fetch, calls } = mockServer([
      { status: 200, body: JSON.stringify({ items: ["a"], nextToken: "t2" }) },
      { status: 200, body: JSON.stringify({ items: ["b"] }) },
    ]);
    const client = new MgnClient({ fetch });

    const seen: string[] = [];
    let nextToken: string | undefined;
    do {
      const page = await client.listApplications(
        {},
        nextToken === undefined ? { maxResults: 50 } : { maxResults: 50, nextToken }
      );
      const pageItems = page.items;
      if (Array.isArray(pageItems)) {
        for (const item of pageItems) {
          seen.push(String(item));
        }
      }
      nextToken = typeof page.nextToken === "string" ? page.nextToken : undefined;
    } while (nextToken !== undefined);

    expect(seen).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
    expect(new URL(callAt(calls, 1).url).searchParams.get("nextToken")).toBe("t2");
  });

  test("ignores an empty nextToken instead of appending it to the query", async () => {
    const { fetch, calls } = mockServer([{ status: 200, body: "{}" }]);
    const client = new MgnClient({ fetch });

    await client.listWaves({}, { maxResults: 5, nextToken: "" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/ListWaves?maxResults=5`);
  });
});

describe("MCP handler chaos", () => {
  test("schema validation rejects hostile input before any network call", async () => {
    const { fetch, calls } = mockServer([{ status: 200, body: "{}" }]);
    const client = new MgnClient({ fetch });

    await expect(callTool("PauseReplication", { sourceServerID: "not-an-id" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("a __proto__ tag payload is rejected and never pollutes Object.prototype", async () => {
    const { fetch, calls } = mockServer([{ status: 200, body: "{}" }]);
    const client = new MgnClient({ fetch });
    const hostile = JSON.parse('{"__proto__": {"polluted": true}}') as JsonObject;

    await expect(
      callTool("TagResource", { resourceArn: RESOURCE_ARN, tags: hostile }, client)
    ).rejects.toThrow();

    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("propagates MgnApiError from the SDK through the tool handler", async () => {
    const { fetch } = mockServer([{ status: 403, body: JSON.stringify({ message: "denied" }) }]);
    const client = new MgnClient({ fetch });

    let caught: unknown;
    try {
      await callTool("PauseReplication", { sourceServerID: SOURCE_SERVER_ID }, client);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MgnApiError);
    expect((caught as MgnApiError).status).toBe(403);
  });

  test("concurrent handler calls keep independent request state", async () => {
    const { fetch, calls } = mockServer([{ status: 200, body: JSON.stringify({ done: true }) }]);
    const client = new MgnClient({ fetch });

    const results = await Promise.all([
      callTool("PauseReplication", { sourceServerID: SOURCE_SERVER_ID }, client),
      callTool("ResumeReplication", { sourceServerID: SOURCE_SERVER_ID }, client),
      callTool("StopReplication", { sourceServerID: SOURCE_SERVER_ID }, client),
    ]);

    for (const result of results) {
      expect((result as JsonObject).done).toBe(true);
    }
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/PauseReplication",
      "/ResumeReplication",
      "/StopReplication",
    ]);
  });
});

describe("URL hardening", () => {
  test("rejects a backslash path injection", () => {
    expect(() => buildRequestUrl(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("encodes CRLF sequences so headers cannot be injected", () => {
    const url = buildRequestUrl(BASE, "/tags/{resourceArn}#tagKeys", {
      resourceArn: RESOURCE_ARN,
    }, { tagKeys: ["a\r\nX-Injected: 1"] });

    expect(url.includes("\r")).toBe(false);
    expect(url.includes("\n")).toBe(false);
    expect(new URL(url).searchParams.getAll("tagKeys")).toEqual(["a\r\nX-Injected: 1"]);
  });

  test("encodes path traversal inside path parameters", () => {
    const url = new URL(
      buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "../../etc/passwd" })
    );

    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/tags/..%2F..%2Fetc%2Fpasswd");
  });

  test("refuses an origin escape through a scheme-relative path parameter", () => {
    const url = new URL(
      buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "//evil.example.com/steal" })
    );

    expect(url.origin).toBe(BASE);
  });

  test("throws when a required path parameter is missing", () => {
    expect(() => buildRequestUrl(BASE, "/tags/{resourceArn}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("rejects a non-http base URL", () => {
    expect(() => buildRequestUrl("file:///etc/passwd", "/tags/{resourceArn}", {
      resourceArn: RESOURCE_ARN,
    })).toThrow(/Unsupported protocol/);
  });
});
