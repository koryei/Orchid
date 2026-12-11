import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ATOM = '<?xml version="1.0"?><feed><title>Channel 4</title></feed>';

interface Call {
  readonly url: URL;
}

type Handler = (url: URL, attempt: number, init: RequestInit | undefined) => Response | Promise<Response>;

function mock(handler: Handler): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url });
    return handler(url, calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function xml(body: string = ATOM, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/atom+xml", ...headers },
  });
}

function hanging(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (init?.signal?.aborted === true) {
      reject(new Error("The operation was aborted"));
      return;
    }
    init?.signal?.addEventListener("abort", () => {
      reject(new Error("The operation was aborted"));
    });
  });
}

async function settle(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    (value: unknown) => value,
    (error: unknown) => error
  );
}

function messageOf(value: unknown): string {
  if (value instanceof Error) {
    return value.message;
  }
  return String(value);
}

describe("chaos: malformed and empty bodies", () => {
  test("malformed XML/JSON body is returned verbatim, not thrown", async () => {
    const broken = '{"unclosed": [1, 2, <feed>';
    const { fetch } = mock(() => xml(broken));
    const client = new OrchidClient({ fetch });
    const doc = await client.aToZ();
    expect(doc.status).toBe(200);
    expect(doc.body).toBe(broken);
  });

  test("empty 204 response yields an empty body and a default content type", async () => {
    const { fetch } = mock(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const doc = await client.categories();
    expect(doc.status).toBe(204);
    expect(doc.body).toBe("");
    expect(doc.contentType).toBe("application/atom+xml");
  });

  test("a 200 with an empty body is not mistaken for a failure", async () => {
    const { fetch } = mock(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const doc = await client.popularBrands();
    expect(doc.status).toBe(200);
    expect(doc.body).toBe("");
  });

  test("a truncated ReadableStream body is surfaced as a wrapped error", async () => {
    const truncated = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("<feed>"));
        controller.error(new Error("truncated chunk"));
      },
    });
    const { fetch } = mock(() => new Response(truncated, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await settle(client.aToZ());
    expect(messageOf(error)).toContain("truncated chunk");
  });

  test("a truncated stream is retried and then succeeds", async () => {
    const { fetch, calls } = mock((_url, attempt) => {
      if (attempt > 1) {
        return xml();
      }
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("<fe"));
          controller.error(new Error("connection reset"));
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const doc = await client.aToZ();
    expect(doc.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("an HTML error page on a 503 is retried then reported", async () => {
    const { fetch, calls } = mock(
      () => new Response("<html>maintenance</html>", { status: 503, headers: { "Content-Type": "text/html" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await settle(client.aToZ());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>maintenance</html>");
    }
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: OAuth single-flight refresh races", () => {
  test("twenty concurrent requests share exactly one refresh", async () => {
    let resolutions = 0;
    const client = new OrchidClient({
      fetch: mock(() => xml()).fetch,
      apiKeyProvider: async () => {
        resolutions += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return `token-${resolutions}`;
      },
    });
    const docs = await Promise.all(Array.from({ length: 20 }, () => client.aToZ()));
    expect(docs).toHaveLength(20);
    expect(docs.every((doc) => doc.status === 200)).toBe(true);
    expect(resolutions).toBe(1);
  });

  test("requests arriving during a refresh join the in-flight wave", async () => {
    let resolutions = 0;
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const client = new OrchidClient({
      fetch: mock(() => xml()).fetch,
      apiKeyProvider: async () => {
        resolutions += 1;
        await gate;
        return "token";
      },
    });
    const first = client.aToZ();
    await Promise.resolve();
    const second = client.categories();
    const third = client.popularBrands();
    release?.();
    const results = await Promise.all([first, second, third]);
    expect(results.every((doc) => doc.status === 200)).toBe(true);
    expect(resolutions).toBe(1);
  });

  test("a rejected refresh is not cached and is retried later", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: mock(() => xml()).fetch,
      apiKeyProvider: async () => {
        attempts += 1;
        throw new Error("refresh exploded");
      },
    });
    const results = await Promise.all([
      settle(client.aToZ()),
      settle(client.categories()),
      settle(client.popularBrands()),
    ]);
    expect(results.every((result) => messageOf(result).includes("refresh exploded"))).toBe(true);
    expect(attempts).toBe(1);
    const retry = await settle(client.aToZ());
    expect(messageOf(retry)).toContain("refresh exploded");
    expect(attempts).toBe(2);
  });

  test("the refreshed key is attached to every request in the wave", async () => {
    const { fetch, calls } = mock(() => xml());
    const client = new OrchidClient({
      fetch,
      apiKeyProvider: async () => "rotated-key",
    });
    await Promise.all([client.aToZ(), client.categories(), client.popularBrands()]);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.url.searchParams.get("apikey")).toBe("rotated-key");
    }
  });

  test("a refresh that resolves late still powers the waiting request", async () => {
    const { fetch, calls } = mock(() => xml());
    const client = new OrchidClient({
      fetch,
      apiKeyProvider: () =>
        new Promise<string>((resolve) => {
          setTimeout(() => resolve("late-key"), 10);
        }),
    });
    const doc = await client.aToZ();
    expect(doc.status).toBe(200);
    expect(calls[0]?.url.searchParams.get("apikey")).toBe("late-key");
  });

  test("a second wave after the refresh settles resolves a fresh token", async () => {
    let resolutions = 0;
    const client = new OrchidClient({
      fetch: mock(() => xml()).fetch,
      apiKeyProvider: async () => {
        resolutions += 1;
        return `token-${resolutions}`;
      },
    });
    await client.aToZ();
    await client.aToZ();
    expect(resolutions).toBe(2);
  });
});

describe("chaos: caller cancellation", () => {
  test("an already-aborted signal is honoured before any request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mock(() => xml());
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await settle(client.aToZ({}, { signal: controller.signal }));
    expect(messageOf(error).toLowerCase()).toContain("abort");
    expect(calls).toHaveLength(0);
  });

  test("cancellation during a hanging request is not retried", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mock((_url, _attempt, init) => {
      queueMicrotask(() => controller.abort());
      return hanging(init);
    });
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await settle(client.aToZ({}, { signal: controller.signal }));
    expect(messageOf(error).toLowerCase()).toContain("abort");
    expect(calls).toHaveLength(1);
  });

  test("MCP tool calls surface chaos failures as tool errors", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mock(() => xml("down", 503)).fetch, maxRetries: 0 })
    );
    const result = await server.callTool("a_to_z", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool calls survive a timeout and report an abort error text", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mock((_url, _attempt, init) => hanging(init)).fetch, timeoutMs: 5, maxRetries: 0 })
    );
    const result = await server.callTool("a_to_z", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.toLowerCase()).toContain("abort");
  });
});
