import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type QueryRecord } from "../src/client";
import { createTokenSource } from "../src/auth";
import { createMcpServer } from "../src/mcp";

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";

interface RecordedCall {
  url: string;
  path: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: number, url: URL, init: RequestInit | undefined) => Response | Promise<Response>;

interface MockServer {
  fetch: FetchLike;
  calls: RecordedCall[];
}

function mockServer(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      path: url.pathname,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hanging(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted) {
        reject(new Error("aborted before start"));
        return;
      }
      signal?.addEventListener("abort", () => reject(new Error("aborted by signal")));
    });
}

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const server = mockServer((call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0.01" }) : json([{ name: "General" }])
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const domains = await client.getDomains();
    expect(domains).toHaveLength(1);
    expect(server.calls).toHaveLength(2);
  });

  test("429 Retry-After jitter is honoured across repeated throttling", async () => {
    const server = mockServer((call) =>
      call < 3 ? json({ message: "slow down" }, 429, { "Retry-After": "0.01" }) : json([])
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getProjects()).resolves.toEqual([]);
    expect(server.calls).toHaveLength(3);
  });

  test("429 exhaustion surfaces ApiError with the server payload", async () => {
    const server = mockServer(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.getDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.calls).toHaveLength(4);
  });

  test("502 bad gateway is retried once and then succeeds", async () => {
    const server = mockServer((call) => (call === 1 ? json({ message: "bad gateway" }, 502) : json({ name: "p" })));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const project = await client.getProject(PROJECT_ID);
    expect(project.name).toBe("p");
    expect(server.calls).toHaveLength(2);
  });

  test("503 is retried twice before succeeding", async () => {
    const server = mockServer((call) => (call < 3 ? json({ message: "unavailable" }, 503) : json([{ name: "t" }])));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const tags = await client.getTags(PROJECT_ID);
    expect(tags.map((tag) => tag.name)).toEqual(["t"]);
    expect(server.calls).toHaveLength(3);
  });

  test("504 exhaustion surfaces ApiError with status 504", async () => {
    const server = mockServer(() => json({ message: "gateway timeout" }, 504));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getIterations(PROJECT_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.calls).toHaveLength(2);
  });

  test("a network failure is retried and then succeeds", async () => {
    let failures = 0;
    const server = mockServer(() => {
      if (failures === 0) {
        failures += 1;
        throw new Error("ECONNRESET");
      }
      return json([]);
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDomains()).resolves.toEqual([]);
    expect(server.calls).toHaveLength(2);
  });

  test("a repeated network failure is rethrown after retries", async () => {
    const server = mockServer(() => {
      throw new Error("ECONNREFUSED");
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDomains()).rejects.toThrow("ECONNREFUSED");
    expect(server.calls).toHaveLength(3);
  });

  test("retries preserve the HTTP method and JSON body", async () => {
    const server = mockServer((call) => (call === 1 ? json({ message: "retry" }, 503) : json({ name: "Renamed" })));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.updateProject(PROJECT_ID, { name: "Renamed" });
    expect(server.calls.map((call) => call.method)).toEqual(["PATCH", "PATCH"]);
    expect(server.calls.map((call) => call.body)).toEqual([
      JSON.stringify({ name: "Renamed" }),
      JSON.stringify({ name: "Renamed" }),
    ]);
  });

  test("a non retryable 500 fails on the first attempt", async () => {
    const server = mockServer(() => json({ code: "ErrorUnknown" }, 500));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getDomains()).rejects.toThrow("HTTP 500");
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: aborts, timeouts and malformed payloads", () => {
  test("a per-attempt timeout aborts a hanging request", async () => {
    const client = new OrchidClient({ fetch: hanging(), timeoutMs: 5, maxRetries: 0 });
    await expect(client.getDomains()).rejects.toThrow("aborted by signal");
  });

  test("a hanging request is retried when retries remain", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts > 1) {
        return Promise.resolve(json([]));
      }
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout on attempt 1")));
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getDomains()).resolves.toEqual([]);
    expect(attempts).toBe(2);
  });

  test("a caller signal aborts an in-flight request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hanging(), maxRetries: 0 });
    const pending = client.getDomains({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("a pre-aborted signal fails without calling fetch", async () => {
    const server = mockServer(() => json([]));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2 });
    await expect(client.getDomains({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(0);
  });

  test("malformed JSON on a successful response raises ApiError", async () => {
    const server = mockServer(() => new Response("{broken", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    const error = await client.getDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{broken");
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const server = mockServer(() => new Response("<html>bad</html>", { status: 400 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.getDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad</html>");
    }
  });

  test("an empty 204 response resolves undefined", async () => {
    const server = mockServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.deleteTag(PROJECT_ID, "tag-1")).resolves.toBeUndefined();
    expect(server.calls[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves undefined", async () => {
    const server = mockServer(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.unpublishIteration(PROJECT_ID, ITERATION_ID)).resolves.toBeUndefined();
  });

  test("a truncated streamed body rejects cleanly", async () => {
    const server = mockServer(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('[{"name":"part'));
              controller.error(new Error("stream truncated"));
            },
          }),
          { status: 200 }
        )
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.getDomains()).rejects.toThrow("stream truncated");
  });
});

describe("chaos: hostile inputs", () => {
  test("CRLF header injection is rejected before fetch", async () => {
    const server = mockServer(() => json([]));
    const client = new OrchidClient({ fetch: server.fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.getDomains()).rejects.toThrow("Invalid CRLF sequence");
    expect(server.calls).toHaveLength(0);
  });

  test("path traversal in ids stays inside the encoded path segment", async () => {
    const server = mockServer(() => json({ name: "t" }));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.getTag("../../admin", "../secret");
    const called = server.calls[0];
    expect(called?.path.startsWith("/customvision/v3.2/training/projects/")).toBe(true);
    expect(called?.path.includes("/../")).toBe(false);
    expect(new URL(called?.url ?? "").origin).toBe("https://southcentralus.api.cognitive.microsoft.com");
  });

  test("a protocol relative path cannot switch the request origin", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.origin).toBe("https://example.test");
    expect(url.host).toBe("example.test");
  });

  test("an unsupported base protocol is rejected", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/domains")).toThrow("Unsupported protocol");
  });

  test("prototype pollution through query keys is contained", () => {
    const query: QueryRecord = JSON.parse('{"__proto__":"polluted","constructor":"x"}');
    const client = new OrchidClient();
    const url = client.buildUrl("/domains", query);
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("array query values are comma joined while empty values are dropped", async () => {
    const server = mockServer(() => json([]));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.getTaggedImages(PROJECT_ID, { tagIds: ["a", "b"], take: 0, skip: 10, iterationId: "" });
    const url = new URL(server.calls[0]?.url ?? "");
    expect(url.searchParams.get("tagIds")).toBe("a,b");
    expect(url.searchParams.get("take")).toBe("0");
    expect(url.searchParams.get("skip")).toBe("10");
    expect(url.searchParams.get("iterationId")).toBeNull();
  });
});

describe("chaos: single-flight OAuth refresh", () => {
  test("concurrent callers share exactly one refresh", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { token: `token-${refreshes}`, expiresInMs: 1000 };
    });
    const tokens = await Promise.all([source.get(), source.get(), source.get(), source.get()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a cached token is reused until it expires", async () => {
    let clock = 0;
    let refreshes = 0;
    const source = createTokenSource(
      async () => {
        refreshes += 1;
        return { token: `token-${refreshes}`, expiresInMs: 100 };
      },
      () => clock
    );
    expect(await source.get()).toBe("token-1");
    clock = 99;
    expect(await source.get()).toBe("token-1");
    clock = 100;
    expect(await source.get()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("invalidate forces the next caller to refresh", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return { token: `token-${refreshes}` };
    });
    expect(await source.get()).toBe("token-1");
    source.invalidate();
    expect(source.current).toBeUndefined();
    expect(await source.get()).toBe("token-2");
  });

  test("a failed refresh clears the in-flight lock for later callers", async () => {
    let attempts = 0;
    const source = createTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return { token: "recovered" };
    });
    const first = source.get();
    const second = source.get();
    await expect(first).rejects.toThrow("refresh failed");
    await expect(second).rejects.toThrow("refresh failed");
    expect(attempts).toBe(1);
    expect(await source.get()).toBe("recovered");
  });

  test("concurrent callers observe the same rejection without extra refreshes", async () => {
    let attempts = 0;
    const source = createTokenSource(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      throw new Error("identity provider down");
    });
    const results = await Promise.allSettled([source.get(), source.get(), source.get()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("a token without lifetime never expires", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return { token: `token-${refreshes}` };
    });
    await source.get();
    await source.get();
    await source.get();
    expect(refreshes).toBe(1);
  });
});

describe("chaos: MCP error mapping", () => {
  test("exhausted 429 retries become an MCP error result", async () => {
    const server = mockServer(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await mcp.callTool("get_domains", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("malformed JSON surfaces as an MCP error result", async () => {
    const server = mockServer(() => new Response("{broken", { status: 200 }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("get_projects", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });

  test("an empty 204 body is reported as null text", async () => {
    const server = mockServer(() => new Response(null, { status: 204 }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("delete_project", { projectId: PROJECT_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("schema validation rejects unknown and prototype shaped input", async () => {
    const server = mockServer(() => json([]));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const payload: Record<string, unknown> = JSON.parse('{"projectId":"p","__proto__":{"polluted":true}}');
    const result = await mcp.callTool("get_tags", payload);
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("a network failure inside a tool is reported without leaking status 0", async () => {
    const server = mockServer(() => {
      throw new Error("socket hang up");
    });
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch, maxRetries: 0 }));
    const result = await mcp.callTool("get_iterations", { projectId: PROJECT_ID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("socket hang up");
  });
});

describe("chaos: stateful mock server", () => {
  test("training progresses through queued iteration states", async () => {
    const queue = ["Queued", "Training", "Completed"];
    const server = mockServer(() => json({ name: "Iteration 1", status: queue.shift() }));
    const client = new OrchidClient({ fetch: server.fetch });
    const statuses: (string | undefined)[] = [];
    for (let round = 0; round < 3; round += 1) {
      const iteration = await client.getIteration(PROJECT_ID, ITERATION_ID);
      statuses.push(iteration.status);
    }
    expect(statuses).toEqual(["Queued", "Training", "Completed"]);
  });

  test("parallel requests each retry independently", async () => {
    const attemptsByPath = new Map<string, number>();
    const server = mockServer((_call, url) => {
      const seen = (attemptsByPath.get(url.pathname) ?? 0) + 1;
      attemptsByPath.set(url.pathname, seen);
      return seen === 1 ? json({ message: "retry" }, 503) : json([]);
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const results = await Promise.all([client.getDomains(), client.getProjects(), client.getIterations(PROJECT_ID)]);
    expect(results).toHaveLength(3);
    expect(server.calls).toHaveLength(6);
    expect([...attemptsByPath.values()]).toEqual([2, 2, 2]);
  });

  test("a stateful counter endpoint stays consistent across retries", async () => {
    let stored = 0;
    const server = mockServer((call) => {
      if (call === 1) {
        return json({ message: "busy" }, 503);
      }
      stored += 1;
      return json(stored);
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getTaggedImageCount(PROJECT_ID)).resolves.toBe(1);
    expect(stored).toBe(1);
  });
});
