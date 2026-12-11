import { describe, expect, test } from "bun:test";
import { ApiError, FaceClient, TimeoutError, createClient, parseRetryAfter } from "../src/client.js";
import { createMcpTools } from "../src/mcp.js";

interface MockRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (request: MockRequest, attempt: number) => Response | Promise<Response>;

/**
 * Stateful in-memory HTTP double: every request is recorded and handed to a
 * handler that may inspect and mutate shared server state between calls.
 */
class MockServer {
  readonly calls: MockRequest[] = [];
  private readonly handler: Handler;

  constructor(handler: Handler) {
    this.handler = handler;
  }

  get fetch(): typeof globalThis.fetch {
    const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const request: MockRequest = {
        url: String(input),
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : null,
      };
      this.calls.push(request);
      return this.handler(request, this.calls.length);
    };
    return impl as unknown as typeof globalThis.fetch;
  }
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function streamResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller): void {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, { status, headers: { "Content-Type": "application/json" } });
}

/** Fetch double that never settles until the request signal aborts. */
function hangingFetch(): typeof globalThis.fetch {
  const impl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) return;
      signal.addEventListener(
        "abort",
        () => reject(new DOMException("The operation was aborted.", "AbortError")),
        { once: true }
      );
    });
  return impl as unknown as typeof globalThis.fetch;
}

function firstCall(calls: MockRequest[]): MockRequest {
  const call = calls[0];
  if (!call) throw new Error("expected at least one recorded request");
  return call;
}

async function captureError(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the operation to reject");
}

const VERIFY_BODY = { isIdentical: true, confidence: 0.87 };

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("429 with Retry-After seconds backs off then succeeds", async () => {
    const server = new MockServer((_request, attempt) =>
      attempt === 1
        ? jsonResponse({ error: { code: "429" } }, 429, { "Retry-After": "0" })
        : jsonResponse(VERIFY_BODY)
    );
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1 });
    const result = await client.verifyFaceToFace({ faceId1: "a", faceId2: "b" });

    expect(result.confidence).toBe(0.87);
    expect(server.calls.length).toBe(2);
  });

  test("429 without Retry-After uses linear exponential backoff", async () => {
    const server = new MockServer((_request, attempt) =>
      attempt <= 2 ? jsonResponse({ error: "slow down" }, 429) : jsonResponse([])
    );
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });

    await client.listFaceLists();
    expect(server.calls.length).toBe(3);
  });

  test("429 exhaustion surfaces ApiError with the rate-limit status", async () => {
    const server = new MockServer(() => jsonResponse({ error: "limited" }, 429, { "Retry-After": "0" }));
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });

    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(server.calls.length).toBe(3);
  });

  test("Retry-After is clamped to the configured maximum delay", () => {
    expect(parseRetryAfter("120", 2000)).toBe(2000);
    expect(parseRetryAfter("0.5", 2000)).toBe(500);
    expect(parseRetryAfter(null, 2000)).toBe(0);
    expect(parseRetryAfter("not-a-date", 2000)).toBe(0);
  });

  test("Retry-After accepts an HTTP-date and never goes negative", () => {
    const future = new Date(Date.now() + 1000).toUTCString();
    const parsed = parseRetryAfter(future, 5000);
    expect(parsed).toBeGreaterThan(0);
    expect(parsed).toBeLessThanOrEqual(5000);
    const past = new Date(Date.now() - 60_000).toUTCString();
    expect(parseRetryAfter(past, 5000)).toBe(0);
  });

  test("stateful limiter recovers after a shared retry budget is consumed", async () => {
    let budget = 2;
    const server = new MockServer(() => {
      if (budget > 0) {
        budget--;
        return jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" });
      }
      return jsonResponse({ status: "succeeded", createdDateTime: "2024-01-01T00:00:00Z" });
    });
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });

    const status = await client.getPersonGroupTrainingStatus("group-a");
    expect(status.status).toBe("succeeded");
    expect(server.calls.length).toBe(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("502 is retried and then succeeds", async () => {
    const server = new MockServer((_request, attempt) =>
      attempt === 1
        ? jsonResponse({ error: "bad gateway" }, 502)
        : jsonResponse({ status: "succeeded", createdTime: "2024-01-01T00:00:00Z" })
    );
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1 });

    const result = await client.getOperationStatus("op-1");
    expect(result.status).toBe("succeeded");
    expect(server.calls.length).toBe(2);
  });

  test("503 twice then success keeps the stateful outage counter honest", async () => {
    const outages = [503, 503];
    const server = new MockServer(() => {
      const status = outages.shift();
      return status ? jsonResponse({ error: "unavailable" }, status) : jsonResponse([{ personId: "p1" }]);
    });
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });

    const persons = await client.listPersonGroupPersons("group-a");
    expect(persons.length).toBe(1);
    expect(server.calls.length).toBe(3);
  });

  test("504 exhaustion surfaces ApiError with the gateway status", async () => {
    const server = new MockServer(() => jsonResponse({ error: "timeout" }, 504));
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });

    const error = await captureError(() => client.listLargeFaceLists());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect(server.calls.length).toBe(2);
  });

  test("mixed 429 then 503 then success converges", async () => {
    const sequence = [429, 503];
    const server = new MockServer(() => {
      const status = sequence.shift();
      return status ? jsonResponse({ error: "transient" }, status, { "Retry-After": "0" }) : jsonResponse([]);
    });
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });

    await client.listPersonGroups();
    expect(server.calls.length).toBe(3);
  });

  test("500 exhaustion is retried and surfaces ApiError", async () => {
    const server = new MockServer(() => jsonResponse({ error: "boom" }, 500));
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });

    const error = await captureError(() => client.listFaceLists());
    expect(error).toBeInstanceOf(ApiError);
    expect(server.calls.length).toBe(2);
  });

  test("network failure is retried and then recovers", async () => {
    let attempts = 0;
    const server = new MockServer(() => {
      attempts++;
      if (attempts === 1) throw new TypeError("network down");
      return jsonResponse([]);
    });
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });

    await client.listSnapshots();
    expect(server.calls.length).toBe(2);
  });

  test("persistent network failure is surfaced after retries", async () => {
    const server = new MockServer(() => {
      throw new TypeError("socket hang up");
    });
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });

    const error = await captureError(() => client.listSnapshots());
    expect(error.message).toContain("socket hang up");
    expect(server.calls.length).toBe(2);
  });

  test("404 and 400 are not retried", async () => {
    const server = new MockServer((request) =>
      request.url.includes("/facelists/")
        ? jsonResponse({ error: { code: "NotFound" } }, 404)
        : jsonResponse({ error: { code: "BadRequest" } }, 400)
    );
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });

    await expect(client.getFaceList("missing")).rejects.toBeInstanceOf(ApiError);
    await expect(client.createPersonGroup("g", { name: "n" })).rejects.toBeInstanceOf(ApiError);
    expect(server.calls.length).toBe(2);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("a hung request times out and raises TimeoutError", async () => {
    const client = createClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });

    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeInstanceOf(TimeoutError);
    expect(error.message).toContain("timed out");
  });

  test("a timeout on the first attempt is retried before failing", async () => {
    let attempts = 0;
    const impl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      attempts++;
      if (attempts > 1) return Promise.resolve(jsonResponse([]));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), {
          once: true,
        });
      });
    };
    const client = createClient({
      fetch: impl as unknown as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 2,
      baseDelayMs: 1,
    });

    const result = await client.listSnapshots();
    expect(result).toEqual([]);
    expect(attempts).toBe(2);
  });

  test("caller abort during a request cancels it", async () => {
    const controller = new AbortController();
    const client = createClient({ fetch: hangingFetch(), timeoutMs: 1000, maxRetries: 2 });
    const pending = client.listSnapshots({}, controller.signal);
    setTimeout(() => controller.abort(), 5);

    const error = await captureError(() => pending);
    expect(error.message).toContain("aborted by caller");
  });

  test("an already aborted signal never dispatches a request", async () => {
    const server = new MockServer(() => jsonResponse([]));
    const controller = new AbortController();
    controller.abort();
    const client = createClient({ fetch: server.fetch });

    const error = await captureError(() => client.listSnapshots({}, controller.signal));
    expect(error.message).toContain("aborted before dispatch");
    expect(server.calls.length).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected as ApiError", async () => {
    const server = new MockServer(() => textResponse('{"faceId": "abc"'));
    const client = createClient({ fetch: server.fetch });

    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toContain("Malformed JSON");
  });

  test("malformed JSON on a retryable error keeps the raw text body", async () => {
    const server = new MockServer(() => textResponse("<html>gateway error</html>", 503));
    const client = createClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });

    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect((error as ApiError).body).toBe("<html>gateway error</html>");
  });

  test("truncated streamed JSON chunks are rejected", async () => {
    const server = new MockServer(() => streamResponse(['{"faceId":"a1","faceRec', 'tangle":{']));
    const client = createClient({ fetch: server.fetch });

    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeInstanceOf(ApiError);
  });

  test("a valid multi-chunk streamed body is reassembled", async () => {
    const payload = JSON.stringify([{ faceId: "a1", faceRectangle: { top: 1, left: 2, width: 3, height: 4 } }]);
    const server = new MockServer(() => streamResponse([payload.slice(0, 10), payload.slice(10)]));
    const client = createClient({ fetch: server.fetch });

    const faces = await client.listSnapshots();
    expect(Array.isArray(faces)).toBe(true);
  });

  test("204 no content resolves to undefined", async () => {
    const server = new MockServer(() => emptyResponse(204));
    const client = createClient({ fetch: server.fetch });

    const result = await client.deleteSnapshot("snap-1");
    expect(result).toBeUndefined();
    expect(firstCall(server.calls).method).toBe("DELETE");
  });

  test("202 accepted with an empty body resolves to undefined", async () => {
    const server = new MockServer(() => emptyResponse(202));
    const client = createClient({ fetch: server.fetch });

    const result = await client.trainLargePersonGroup("group-a");
    expect(result).toBeUndefined();
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const server = new MockServer(() => new Response("", { status: 200 }));
    const client = createClient({ fetch: server.fetch });

    const result = await client.updateFaceList("list-a", { name: "renamed" });
    expect(result).toBeUndefined();
  });

  test("oversized streamed responses are capped", async () => {
    const server = new MockServer(() => streamResponse([JSON.stringify({ data: "x".repeat(50_000) })]));
    const client = createClient({ fetch: server.fetch, maxResponseBytes: 1024 });

    const error = await captureError(() => client.listSnapshots());
    expect(error).toBeInstanceOf(ApiError);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share a single refresh", async () => {
    let refreshes = 0;
    const tokenProvider = {
      getToken: async (): Promise<string> => {
        refreshes++;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    };
    const server = new MockServer(() => jsonResponse([]));
    const client = createClient({ fetch: server.fetch, tokenProvider });

    await Promise.all(Array.from({ length: 8 }, () => client.listSnapshots()));
    expect(refreshes).toBe(1);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 invalidates and refreshes exactly once across concurrent callers", async () => {
    let refreshes = 0;
    let cached: string | null = null;
    const tokenProvider = {
      getToken: async (): Promise<string> => {
        if (cached) return cached;
        refreshes++;
        await new Promise((resolve) => setTimeout(resolve, 5));
        cached = `token-${refreshes}`;
        return cached;
      },
      invalidate: (): void => {
        cached = null;
      },
    };
    const server = new MockServer(async (request) => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      const auth = request.headers.get("Authorization");
      if (auth !== "Bearer token-2") return jsonResponse({ error: "unauthorized" }, 401);
      return jsonResponse([]);
    });
    const client = createClient({ fetch: server.fetch, tokenProvider, maxRetries: 2, baseDelayMs: 1 });

    await Promise.all(Array.from({ length: 4 }, () => client.listSnapshots()));
    expect(refreshes).toBe(2);
    const last = server.calls[server.calls.length - 1];
    expect(last?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failing refresh does not poison later requests", async () => {
    let attempts = 0;
    const tokenProvider = {
      getToken: async (): Promise<string> => {
        attempts++;
        if (attempts === 1) throw new Error("refresh endpoint unavailable");
        return "recovered-token";
      },
    };
    const server = new MockServer(() => jsonResponse([]));
    const client = createClient({ fetch: server.fetch, tokenProvider });

    await expect(client.listSnapshots()).rejects.toThrow("refresh endpoint unavailable");
    await client.listSnapshots();
    expect(attempts).toBe(2);
    expect(firstCall(server.calls).headers.get("Authorization")).toBe("Bearer recovered-token");
  });

  test("a rejected refresh frees the single-flight slot for the next wave", async () => {
    let refreshes = 0;
    const tokenProvider = {
      getToken: async (): Promise<string> => {
        refreshes++;
        await new Promise((resolve) => setTimeout(resolve, 2));
        if (refreshes === 1) throw new Error("temporary failure");
        return "token-ok";
      },
    };
    const server = new MockServer(() => jsonResponse([]));
    const client = createClient({ fetch: server.fetch, tokenProvider });

    const results = await Promise.allSettled([client.listSnapshots(), client.listSnapshots()]);
    expect(results.filter((entry) => entry.status === "rejected").length).toBe(2);
    await client.listSnapshots();
    expect(refreshes).toBe(2);
  });

  test("tokens never leak into the request url or error text", async () => {
    const secret = "oauth-secret-token-value";
    const server = new MockServer(() => jsonResponse({ error: "denied for the caller" }, 400));
    const client = createClient({
      fetch: server.fetch,
      tokenProvider: { getToken: async () => secret },
    });

    const error = await captureError(() => client.listSnapshots());
    expect(firstCall(server.calls).url.includes(secret)).toBe(false);
    expect(error.message.includes(secret)).toBe(false);
  });

  test("a token containing CRLF is rejected before dispatch", async () => {
    const server = new MockServer(() => jsonResponse([]));
    const client = createClient({
      fetch: server.fetch,
      tokenProvider: { getToken: async () => "tok\r\nX-Injected: 1" },
    });

    const error = await captureError(() => client.listSnapshots());
    expect(error.message).toContain("invalid token");
    expect(server.calls.length).toBe(0);
  });
});

describe("chaos: MCP dispatch under fault injection", () => {
  test("MCP handler retries a 429 and returns the payload", async () => {
    const server = new MockServer((_request, attempt) =>
      attempt === 1 ? jsonResponse({ error: "limited" }, 429, { "Retry-After": "0" }) : jsonResponse([])
    );
    const tools = createMcpTools({ fetch: server.fetch, baseDelayMs: 1 });
    const tool = tools.find((entry) => entry.name === "snapshot_list");
    expect(tool).toBeDefined();

    const result = await tool?.handler({});
    expect(Array.isArray(result)).toBe(true);
    expect(server.calls.length).toBe(2);
  });

  test("MCP handler surfaces a TimeoutError from a hung upstream", async () => {
    const tools = createMcpTools({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    const tool = tools.find((entry) => entry.name === "person_group_list");
    expect(tool).toBeDefined();

    const error = await captureError(() => Promise.resolve(tool?.handler({})));
    expect(error).toBeInstanceOf(TimeoutError);
  });

  test("MCP handler rejects malformed JSON from a 200 response", async () => {
    const server = new MockServer(() => textResponse("{broken"));
    const tools = createMcpTools({ fetch: server.fetch });
    const tool = tools.find((entry) => entry.name === "face_list_list");
    expect(tool).toBeDefined();

    const error = await captureError(() => Promise.resolve(tool?.handler({})));
    expect(error).toBeInstanceOf(ApiError);
  });

  test("MCP handler keeps a 503 outage failure typed as ApiError", async () => {
    const server = new MockServer(() => jsonResponse({ error: "unavailable" }, 503));
    const tools = createMcpTools({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const tool = tools.find((entry) => entry.name === "face_list_delete");
    expect(tool).toBeDefined();

    const error = await captureError(() => Promise.resolve(tool?.handler({ faceListId: "list-a" })));
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(server.calls.length).toBe(2);
  });

  test("stateful MCP session tracks created then read resources", async () => {
    const faces = new Map<string, string[]>();
    const server = new MockServer((request) => {
      if (request.method === "PUT") {
        faces.set("list-a", []);
        return emptyResponse(200);
      }
      if (request.method === "POST") {
        const existing = faces.get("list-a") ?? [];
        existing.push("face-1");
        faces.set("list-a", existing);
        return jsonResponse({ persistedFaceId: "face-1" });
      }
      if (request.method === "GET") {
        const existing = faces.get("list-a") ?? [];
        return jsonResponse(
          existing.map((id) => ({ faceListId: "list-a", persistedFaces: [{ persistedFaceId: id }] }))
        );
      }
      return emptyResponse(204);
    });
    const tools = createMcpTools({ fetch: server.fetch });
    const create = tools.find((entry) => entry.name === "face_list_create");
    const addFace = tools.find((entry) => entry.name === "face_list_add_face_from_url");
    const get = tools.find((entry) => entry.name === "face_list_get");
    expect(create).toBeDefined();
    expect(addFace).toBeDefined();
    expect(get).toBeDefined();

    await create?.handler({ faceListId: "list-a", body: { name: "chaos" } });
    const added = await addFace?.handler({
      faceListId: "list-a",
      imageUrl: { url: "https://example.com/face.jpg" },
    });
    expect(added).toEqual({ persistedFaceId: "face-1" });
    const fetched = await get?.handler({ faceListId: "list-a" });
    expect(fetched).toBeDefined();
    expect(faces.get("list-a")).toEqual(["face-1"]);
    expect(server.calls.length).toBe(3);
  });

  test("MCP handler rejects invalid input before any dispatch", async () => {
    const server = new MockServer(() => jsonResponse([]));
    const tools = createMcpTools({ fetch: server.fetch });
    const tool = tools.find((entry) => entry.name === "face_group");
    expect(tool).toBeDefined();

    const error = await captureError(() => Promise.resolve(tool?.handler({ faceIds: ["only-one"] })));
    expect(error).toBeDefined();
    expect(server.calls.length).toBe(0);
  });

  test("MCP handler forwards query parameters to the stateful mock", async () => {
    const server = new MockServer(() => jsonResponse([]));
    const tools = createMcpTools({ fetch: server.fetch });
    const tool = tools.find((entry) => entry.name === "person_group_list");
    expect(tool).toBeDefined();

    await tool?.handler({ start: "group-5", top: 7, returnRecognitionModel: true });
    const url = new URL(firstCall(server.calls).url);
    expect(url.searchParams.get("start")).toBe("group-5");
    expect(url.searchParams.get("top")).toBe("7");
    expect(url.searchParams.get("returnRecognitionModel")).toBe("true");
  });

  test("MCP handler does not retry a 400 and preserves the error status", async () => {
    const server = new MockServer(() => jsonResponse({ error: { code: "BadArgument" } }, 400));
    const tools = createMcpTools({ fetch: server.fetch, maxRetries: 3 });
    const tool = tools.find((entry) => entry.name === "face_verify_face_to_face");
    expect(tool).toBeDefined();

    const error = await captureError(() => Promise.resolve(tool?.handler({ faceId1: "a", faceId2: "b" })));
    expect((error as ApiError).status).toBe(400);
    expect(server.calls.length).toBe(1);
  });

  test("SDK request keeps retry state isolated between concurrent calls", async () => {
    const counters = new Map<string, number>();
    const server = new MockServer((request) => {
      const key = new URL(request.url).pathname;
      const seen = (counters.get(key) ?? 0) + 1;
      counters.set(key, seen);
      if (seen === 1) return jsonResponse({ error: "unavailable" }, 503);
      return jsonResponse([{ faceListId: key }]);
    });
    const client = new FaceClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });

    const [lists, largeLists] = await Promise.all([client.listFaceLists(), client.listLargeFaceLists()]);
    expect(lists.length).toBe(1);
    expect(largeLists.length).toBe(1);
    expect(server.calls.length).toBe(4);
  });
});
