import { describe, expect, test } from "bun:test";
import {
  AbortError,
  ApiError,
  TimeoutError,
  WisdomClient,
  parseRetryAfter,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface Harness {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): Harness {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

/** A promise that resolves after `ms`. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const assistantId = "8f4b2c1d-1234-4abc-9def-0123456789ab";
const knowledgeBaseId = "1a2b3c4d-5678-4abc-8def-0123456789ab";
const contentId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const resourceArn = `arn:aws:wisdom:us-east-1:123456789012:assistant/${assistantId}`;

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After and succeeds on the retry", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" })
        : json({ tags: { env: "chaos" } })
    );
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listTagsForResource({ resourceArn });
    expect(result.tags).toEqual({ env: "chaos" });
    expect(calls).toHaveLength(2);
  });

  test("caps an oversized Retry-After at maxRetryAfterMs", async () => {
    const started = Date.now();
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "3600" }) : json({ tags: {} })
    );
    const client = new WisdomClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      maxRetryAfterMs: 15,
    });
    await client.listTagsForResource({ resourceArn });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("exhausts retries on permanent 429 and reports the status", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" })
    );
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listAssistants().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.code).toBe("ThrottlingException");
    }
    expect(calls).toHaveLength(3);
  });

  test("parseRetryAfter understands seconds, HTTP dates and garbage", () => {
    const now = Date.parse("2024-05-01T00:00:00Z");
    expect(parseRetryAfter("2", now)).toBe(2000);
    expect(parseRetryAfter("0.5", now)).toBe(500);
    expect(parseRetryAfter("Wed, 01 May 2024 00:00:05 GMT", now)).toBe(5000);
    expect(parseRetryAfter("not-a-date", now)).toBe(0);
    expect(parseRetryAfter(null, now)).toBe(0);
    expect(parseRetryAfter("", now)).toBe(0);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ message: "bad gateway" }, 502);
      if (call === 2) return json({ message: "unavailable" }, 503);
      return json({ knowledgeBaseSummaries: [] });
    });
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.listKnowledgeBases();
    expect(result.knowledgeBaseSummaries).toEqual([]);
    expect(calls).toHaveLength(3);
  });

  test("retries 504 gateway timeout", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "timeout" }, 504) : json({ assistantSummaries: [] })
    );
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listAssistants()).resolves.toEqual({ assistantSummaries: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 500 server errors", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "boom" }, 500) : json({ tags: {} })
    );
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.listTagsForResource({ resourceArn });
    expect(calls).toHaveLength(2);
  });

  test("does not retry a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException" }, 404)
    );
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getAssistant({ assistantId })).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(1);
  });

  test("retries network failures and surfaces the final error", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new Error("ECONNRESET");
    });
    const client = new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listKnowledgeBases()).rejects.toThrow("ECONNRESET");
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: AbortController and timeouts", () => {
  test("aborts a hung request via the per-attempt timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("no signal"));
          return;
        }
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const client = new WisdomClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    const error = await client.listAssistants().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
  });

  test("propagates a caller abort as AbortError", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError"))
        );
        controller.abort();
      });
    const client = new WisdomClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAssistants({}, { signal: controller.signal })
    ).rejects.toBeInstanceOf(AbortError);
  });

  test("rejects immediately when the signal is already aborted", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const controller = new AbortController();
    controller.abort();
    const client = new WisdomClient({ fetch });
    await expect(
      client.listTagsForResource({ resourceArn }, { signal: controller.signal })
    ).rejects.toBeInstanceOf(AbortError);
    expect(calls).toHaveLength(0);
  });

  test("recovers when the first attempt times out but the retry succeeds", async () => {
    let call = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      call += 1;
      if (call === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError"))
          );
        });
      }
      return Promise.resolve(json({ tags: { retried: "yes" } }));
    };
    const client = new WisdomClient({
      fetch: fetchImpl,
      timeoutMs: 5,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const result = await client.listTagsForResource({ resourceArn });
    expect(result.tags).toEqual({ retried: "yes" });
    expect(call).toBe(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const client = new WisdomClient({ fetch, maxRetries: 0 });
    await expect(client.listKnowledgeBases()).rejects.toThrow("Malformed JSON response");
  });

  test("preserves raw text for a malformed JSON error body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 500 }));
    const client = new WisdomClient({ fetch, maxRetries: 0 });
    const error = await client.listKnowledgeBases().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("resolves to undefined on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new WisdomClient({ fetch });
    await expect(client.deleteContent({ knowledgeBaseId, contentId })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("treats an empty 200 body as undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new WisdomClient({ fetch });
    await expect(client.listKnowledgeBases()).resolves.toBeUndefined();
  });

  test("handles a truncated JSON body as malformed", async () => {
    const { fetch } = mockFetch(() => new Response('{"tags":{"a":"b"', { status: 200 }));
    const client = new WisdomClient({ fetch, maxRetries: 0 });
    await expect(client.listTagsForResource({ resourceArn })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("surfaces a 4xx body without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad input" }, 400)
    );
    const client = new WisdomClient({ fetch, maxRetries: 3 });
    const error = await client
      .queryAssistant({ assistantId, queryText: "x" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.code).toBe("ValidationException");
    }
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("single-flight refresh across concurrent requests", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ tags: { ok: "1" } }));
    const client = new WisdomClient({
      fetch,
      getAuthHeader: async () => {
        refreshes += 1;
        await delay(5);
        return `Bearer token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
    ]);
    expect(refreshes).toBe(1);
  });

  test("refreshes once after a 401 and retries with the new token", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ __type: "UnauthorizedException" }, 401) : json({ tags: { ok: "1" } })
    );
    const client = new WisdomClient({
      fetch,
      maxRetries: 2,
      getAuthHeader: async () => {
        refreshes += 1;
        return `Bearer token-${refreshes}`;
      },
    });
    const result = await client.listTagsForResource({ resourceArn });
    expect(result.tags).toEqual({ ok: "1" });
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("concurrent 401s share a single refresh", async () => {
    let refreshes = 0;
    let firstBatch = 3;
    const { fetch } = mockFetch(() => {
      if (firstBatch > 0) {
        firstBatch -= 1;
        return json({ __type: "UnauthorizedException" }, 401);
      }
      return json({ tags: {} });
    });
    const client = new WisdomClient({
      fetch,
      maxRetries: 2,
      getAuthHeader: async () => {
        refreshes += 1;
        await delay(5);
        return `Bearer token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
      client.listTagsForResource({ resourceArn }),
    ]);
    expect(refreshes).toBe(2);
  });

  test("does not leak a rejected refresh to later callers", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({
      fetch,
      getAuthHeader: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "Bearer recovered";
      },
    });
    await expect(client.listTagsForResource({ resourceArn })).rejects.toThrow(
      "Authorization refresh failed: refresh failed"
    );
    await expect(client.listTagsForResource({ resourceArn })).resolves.toEqual({ tags: {} });
    expect(attempts).toBe(2);
  });

  test("omits the Authorization header when the hook returns undefined", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch, getAuthHeader: () => undefined });
    await client.listTagsForResource({ resourceArn });
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("sanitizes CRLF injected by the auth hook", async () => {
    const { fetch } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({
      fetch,
      getAuthHeader: () => "Bearer abc\r\nX-Evil: 1",
    });
    await expect(client.listTagsForResource({ resourceArn })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json({ tags: {} }));
    const client = new WisdomClient({ fetch });
    await expect(
      client.listTagsForResource({ resourceArn: "../../etc/passwd" })
    ).rejects.toThrow("Unsafe path parameter");
  });
});

describe("chaos: MCP tool resilience", () => {
  test("maps a retry-exhausted 503 to an MCP error result", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "ServiceUnavailable" }, 503));
    const server = createMcpServer(new WisdomClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("list_knowledge_bases", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("returns an error result for malformed JSON instead of throwing", async () => {
    const { fetch } = mockFetch(() => new Response("not json", { status: 200 }));
    const server = createMcpServer(new WisdomClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_assistant", { assistantId });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("rejects schema violations before touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new WisdomClient({ fetch }));
    const result = await server.callTool("untag_resource", {
      resourceArn,
      tagKeys: [],
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("dispatches every tool by name without linear scanning issues", async () => {
    const { fetch } = mockFetch(() => json({ tags: {} }));
    const server = createMcpServer(new WisdomClient({ fetch }));
    for (const tool of server.tools) {
      expect(server.listTools().some((entry) => entry.name === tool.name)).toBe(true);
    }
    const result = await server.callTool("list_tags_for_resource", { resourceArn });
    expect(result.isError).toBeUndefined();
  });
});
