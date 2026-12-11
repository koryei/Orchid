import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

type Handler = (request: Request, call: number) => Response | Promise<Response>;

interface ServerInfo {
  origin: string;
  hits: () => number;
  reset: (handler: Handler) => void;
  close: () => void;
}

/** Stateful mock server: `reset` installs a handler and zeroes the hit counter. */
function startServer(initial: Handler): ServerInfo {
  let handler: Handler = initial;
  let count = 0;
  const server = Bun.serve({
    port: 0,
    fetch: (request: Request) => {
      count += 1;
      return handler(request, count);
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    hits: () => count,
    reset: (next: Handler) => {
      handler = next;
      count = 0;
    },
    close: () => {
      server.stop(true);
    },
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A fetch that never settles until the passed signal aborts. */
function hangingFetch(reason = "aborted by timeout"): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error(reason)));
    });
}

let api: ServerInfo;

beforeAll(() => {
  api = startServer(() => json({}));
});

afterAll(() => {
  api.close();
});

function client(overrides: { timeoutMs?: number; maxRetries?: number } = {}) {
  return new OrchidClient({
    baseUrl: api.origin,
    token: "chaos-token",
    maxRetries: overrides.maxRetries ?? 2,
    baseDelayMs: 1,
    timeoutMs: overrides.timeoutMs ?? 2_000,
  });
}

describe("stateful mock HTTP chaos", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    api.reset((_request, call) =>
      call === 1
        ? json({ message: "rate limited" }, 429, { "Retry-After": "0" })
        : json({ tagKeys: [{ name: "tagKeys/1" }] })
    );
    const result = await client().tagKeysList({ parent: "organizations/1" });
    expect(result).toEqual({ tagKeys: [{ name: "tagKeys/1" }] });
    expect(api.hits()).toBe(2);
  });

  test("persistent 429 surfaces ApiError after maxRetries", async () => {
    api.reset(() => json({ message: "quota" }, 429, { "Retry-After": "0" }));
    const error = await client({ maxRetries: 3 }).tagValuesList({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(api.hits()).toBe(4);
  });

  test("502 transient outage is retried", async () => {
    api.reset((_request, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ liens: [] })
    );
    await expect(client().liensList({})).resolves.toEqual({ liens: [] });
    expect(api.hits()).toBe(2);
  });

  test("503 transient outage is retried", async () => {
    api.reset((_request, call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json({ folders: [] })
    );
    await expect(client().foldersList({})).resolves.toEqual({ folders: [] });
    expect(api.hits()).toBe(2);
  });

  test("504 gateway timeout is retried", async () => {
    api.reset((_request, call) =>
      call === 1 ? json({ message: "timeout" }, 504) : json({ projects: [] })
    );
    await expect(client().projectsList({})).resolves.toEqual({ projects: [] });
    expect(api.hits()).toBe(2);
  });

  test("500 is never retried", async () => {
    api.reset(() => json({ message: "boom" }, 500));
    await expect(client().tagBindingsList({})).rejects.toThrow("HTTP 500");
    expect(api.hits()).toBe(1);
  });

  test("404 is never retried and keeps the parsed error body", async () => {
    api.reset(() => json({ error: { code: 404, message: "missing" } }, 404));
    const error = await client()
      .tagValuesGet({ name: "tagValues/404" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: 404, message: "missing" } });
    }
    expect(api.hits()).toBe(1);
  });

  test("AbortController timeout aborts a hanging request", async () => {
    const started = Date.now();
    const hanging = new OrchidClient({
      fetch: hangingFetch(),
      timeoutMs: 10,
      maxRetries: 0,
    });
    await expect(hanging.tagKeysList({})).rejects.toThrow("aborted by timeout");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("timeout is applied per attempt and retried", async () => {
    let attempts = 0;
    const hanging: FetchLike = (_input, init) => {
      attempts += 1;
      const message = `attempt ${attempts}`;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error(message)));
      });
    };
    const flaky = new OrchidClient({ fetch: hanging, timeoutMs: 5, maxRetries: 2 });
    await expect(flaky.tagKeysList({})).rejects.toThrow("attempt 3");
    expect(attempts).toBe(3);
  });

  test("caller signal aborts the in-flight request", async () => {
    const controller = new AbortController();
    const aborting = new OrchidClient({
      fetch: hangingFetch("caller aborted"),
      maxRetries: 0,
    });
    const pending = aborting.tagValuesList({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("caller aborted");
  });

  test("malformed JSON on a 200 response becomes ApiError", async () => {
    api.reset(() => new Response("{broken", { status: 200 }));
    const error = await client({ maxRetries: 0 }).tagValuesList({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
      expect(error.body).toBe("{broken");
    }
  });

  test("malformed JSON on an error response falls back to raw text", async () => {
    api.reset(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const error = await client({ maxRetries: 0 }).liensList({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 response resolves to undefined", async () => {
    api.reset(() => new Response(null, { status: 204 }));
    const result = await client().tagHoldsDelete({ name: "tagValues/1/tagHolds/2" });
    expect(result).toBeUndefined();
  });

  test("empty 200 body resolves to undefined", async () => {
    api.reset(() => new Response("", { status: 200 }));
    const result = await client().tagValuesGet({ name: "tagValues/1" });
    expect(result).toBeUndefined();
  });

  test("network failure is retried then succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error("socket hang up");
      }
      return json({ tagValues: [] });
    };
    const flakyClient = new OrchidClient({ fetch: flaky, maxRetries: 3, baseDelayMs: 1 });
    await expect(flakyClient.tagValuesList({})).resolves.toEqual({ tagValues: [] });
    expect(attempts).toBe(3);
  });

  test("network failure exhausts retries and throws the original error", async () => {
    let attempts = 0;
    const failing: FetchLike = async () => {
      attempts += 1;
      throw new Error("ECONNRESET");
    };
    const failingClient = new OrchidClient({ fetch: failing, maxRetries: 1, baseDelayMs: 1 });
    await expect(failingClient.projectsList({})).rejects.toThrow("ECONNRESET");
    expect(attempts).toBe(2);
  });

  test("paging values are preserved as query strings", async () => {
    let seen: URL | null = null;
    api.reset((request) => {
      seen = new URL(request.url);
      return json({ folders: [] });
    });
    await client().foldersList({ parent: "organizations/9", pageSize: 1000, pageToken: "tok" });
    expect(seen).not.toBeNull();
    const url = seen as unknown as URL;
    expect(url.searchParams.get("pageSize")).toBe("1000");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });
});

describe("OAuth refresh race (single flight)", () => {
  interface TokenState {
    value: string;
    refreshes: number;
    expiresAt: number;
    refreshing: Promise<string> | null;
  }

  function makeSession() {
    const state: TokenState = { value: "stale", refreshes: 0, expiresAt: 0, refreshing: null };
    const refresh = async (): Promise<string> => {
      if (state.refreshing) {
        return state.refreshing;
      }
      state.refreshing = (async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        state.refreshes += 1;
        state.value = `fresh-${state.refreshes}`;
        state.expiresAt = Date.now() + 60_000;
        state.refreshing = null;
        return state.value;
      })();
      return state.refreshing;
    };
    const getToken = async (): Promise<string> => {
      if (Date.now() < state.expiresAt) {
        return state.value;
      }
      return refresh();
    };
    return { state, getToken };
  }

  test("concurrent callers share exactly one refresh", async () => {
    const session = makeSession();
    const tokens = await Promise.all([
      session.getToken(),
      session.getToken(),
      session.getToken(),
      session.getToken(),
      session.getToken(),
    ]);
    expect(session.state.refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["fresh-1"]));
  });

  test("a second wave refreshes again once the token expires", async () => {
    const session = makeSession();
    await session.getToken();
    session.state.expiresAt = 0;
    const [first, second] = await Promise.all([session.getToken(), session.getToken()]);
    expect(session.state.refreshes).toBe(2);
    expect(first).toBe("fresh-2");
    expect(second).toBe("fresh-2");
  });

  test("a failed refresh does not poison later callers", async () => {
    let attempts = 0;
    let inflight: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (inflight) {
        return inflight;
      }
      inflight = (async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        inflight = null;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh";
      })();
      return inflight;
    };
    await expect(refresh()).rejects.toThrow("refresh failed");
    await expect(refresh()).resolves.toBe("fresh");
    expect(attempts).toBe(2);
  });

  test("refreshed token is reused by every later SDK request", async () => {
    const session = makeSession();
    const seen: string[] = [];
    api.reset((request) => {
      seen.push(request.headers.get("Authorization") ?? "");
      return json({ tagKeys: [] });
    });
    for (let round = 0; round < 3; round += 1) {
      const token = await session.getToken();
      await new OrchidClient({ baseUrl: api.origin, token, maxRetries: 0 }).tagKeysList({});
    }
    expect(seen).toEqual(["Bearer fresh-1", "Bearer fresh-1", "Bearer fresh-1"]);
    expect(session.state.refreshes).toBe(1);
  });

  test("401 responses are surfaced without a token retry loop", async () => {
    api.reset(() => json({ message: "expired" }, 401));
    const error = await client({ maxRetries: 3 }).tagValuesList({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(api.hits()).toBe(1);
  });
});

describe("MCP chaos behaviour", () => {
  test("tool errors carry the HTTP status after retries are exhausted", async () => {
    api.reset(() => json({ message: "down" }, 503));
    const server = createMcpServer(client({ maxRetries: 1 }));
    const result = await server.callTool("tagValues_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a hanging tool call is aborted by the client timeout", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 })
    );
    const result = await server.callTool("tagKeys_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("aborted by timeout");
  });

  test("schema violations never reach the network", async () => {
    api.reset(() => json({}));
    const server = createMcpServer(client());
    const result = await server.callTool("tagValues_get", { name: 42 });
    expect(result.isError).toBe(true);
    expect(api.hits()).toBe(0);
  });

  test("successful tool call returns JSON text content", async () => {
    api.reset(() => json({ projects: [{ name: "projects/1" }] }));
    const server = createMcpServer(client());
    const result = await server.callTool("projects_list", { parent: "folders/1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      projects: [{ name: "projects/1" }],
    });
  });
});
