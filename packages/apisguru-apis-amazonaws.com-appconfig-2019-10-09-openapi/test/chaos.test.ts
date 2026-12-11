import { describe, expect, test } from "bun:test";
import { ApiError, AppConfigClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
  at: number;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      at: Date.now(),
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const app = { Id: "abc1234", Name: "Example-Application" };
const applicationPath = { ApplicationId: app.Id };

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds before retrying", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(app)
    );
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(calls).toHaveLength(2);
    const gap = (calls[1]?.at ?? 0) - (calls[0]?.at ?? 0);
    expect(gap).toBeGreaterThanOrEqual(900);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429) : json(app)
    );
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(calls).toHaveLength(2);
  });

  test("ignores an unparsable Retry-After HTTP-date", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json(app)
    );
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "throttled", token: "super-secret-value" }, 429, { "Retry-After": "0" })
    );
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listApplications().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(JSON.stringify(error.body)).not.toContain("super-secret-value");
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: 5xx transient outages", () => {
  test("retries 502 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json(app)
    );
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and 504 in sequence then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ message: "unavailable" }, 503);
      if (call === 2) return json({ message: "gateway timeout" }, 504);
      return json(app);
    });
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(calls).toHaveLength(3);
  });

  test("retries 500 as a transient server error", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "boom" }, 500) : json(app)
    );
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.createApplication({ body: { Name: app.Name } })).resolves.toEqual(app);
    expect(calls).toHaveLength(2);
  });

  test("exhausts retries on a persistent 504", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "gateway timeout" }, 504));
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listApplications().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: aborts and timeouts", () => {
  function hangingFetch(counter: { calls: number }): FetchLike {
    return (_input, init) => {
      counter.calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal === undefined || signal === null) {
          reject(new Error("missing abort signal"));
          return;
        }
        if (signal.aborted) {
          reject(new Error("The operation was aborted"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("The operation was aborted")), {
          once: true,
        });
      });
    };
  }

  test("per-attempt timeout aborts a hanging request", async () => {
    const counter = { calls: 0 };
    const client = new AppConfigClient({
      fetch: hangingFetch(counter),
      timeoutMs: 10,
      maxRetries: 0,
    });
    await expect(client.listApplications()).rejects.toThrow("aborted");
    expect(counter.calls).toBe(1);
  });

  test("each retried attempt gets a fresh timeout", async () => {
    const counter = { calls: 0 };
    const client = new AppConfigClient({
      fetch: hangingFetch(counter),
      timeoutMs: 10,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.listApplications()).rejects.toThrow("aborted");
    expect(counter.calls).toBe(2);
  });

  test("caller abort during an attempt stops further retries", async () => {
    const controller = new AbortController();
    const counter = { calls: 0 };
    const base = hangingFetch(counter);
    const fetchImpl: FetchLike = (input, init) => {
      const pending = base(input, init);
      controller.abort();
      return pending;
    };
    const client = new AppConfigClient({
      fetch: fetchImpl,
      timeoutMs: 5_000,
      maxRetries: 3,
      baseDelayMs: 1,
    });
    await expect(client.listApplications({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(counter.calls).toBe(1);
  });

  test("an already-aborted caller signal aborts immediately", async () => {
    const controller = new AbortController();
    controller.abort();
    const counter = { calls: 0 };
    const client = new AppConfigClient({
      fetch: hangingFetch(counter),
      timeoutMs: 5_000,
      maxRetries: 0,
    });
    const started = Date.now();
    await expect(client.listApplications({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("chaos: malformed payloads", () => {
  test("truncated JSON on a 200 is returned as raw text", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response('{"Id":"abc1234","Name":', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new AppConfigClient({ fetch });
    const result = await client.invoke<string>(
      "GET",
      "/applications/{ApplicationId}",
      applicationPath
    );
    expect(result).toBe('{"Id":"abc1234","Name":');
  });

  test("malformed JSON on an error response is redacted text", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response('{"message":"boom","token":"super-secret-value"', {
          status: 400,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new AppConfigClient({ fetch, maxRetries: 0 });
    const error = await client.getApplication(applicationPath).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(String(error.body)).not.toContain("super-secret-value");
    }
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new AppConfigClient({ fetch });
    await expect(client.getApplication(applicationPath)).resolves.toBeUndefined();
  });

  test("204 No Content resolves to undefined for DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AppConfigClient({ fetch });
    await expect(client.deleteApplication(applicationPath)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("204 without content type resolves for tag writes", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AppConfigClient({ fetch });
    await expect(
      client.tagResource(
        { ResourceArn: "arn:aws:appconfig:us-east-1:111122223333:application/abc1234" },
        { body: { env: "prod" } }
      )
    ).resolves.toBeUndefined();
  });
});

interface AppRecord {
  Id: string;
  Name: string;
}

class StatefulAppConfigServer {
  readonly applications = new Map<string, AppRecord>();
  private readonly failures: number[];
  calls = 0;

  constructor(failures: readonly number[] = []) {
    this.failures = [...failures];
  }

  readonly fetch: FetchLike = async (input, init) => {
    this.calls += 1;
    const url = new URL(input instanceof Request ? input.url : String(input));
    const failure = this.failures.shift();
    if (failure !== undefined) {
      const headers: Record<string, string> = failure === 429 ? { "Retry-After": "0" } : {};
      return json({ message: `transient ${failure}` }, failure, headers);
    }
    const method = (init?.method ?? "GET").toUpperCase();
    if (method === "POST" && url.pathname === "/applications") {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as { Name?: string };
      const record: AppRecord = {
        Id: `app-${this.applications.size + 1}`,
        Name: parsed.Name ?? "unnamed",
      };
      this.applications.set(record.Id, record);
      return json(record, 201);
    }
    if (method === "GET" && url.pathname === "/applications") {
      return json({ Items: [...this.applications.values()] });
    }
    const match = /^\/applications\/([^/]+)$/.exec(url.pathname);
    if (match !== null) {
      const id = decodeURIComponent(match[1] ?? "");
      const record = this.applications.get(id);
      if (method === "GET") {
        return record === undefined ? json({ message: "NotFound" }, 404) : json(record);
      }
      if (method === "DELETE") {
        return this.applications.delete(id)
          ? new Response(null, { status: 204 })
          : json({ message: "NotFound" }, 404);
      }
    }
    return json({ message: "Unsupported" }, 400);
  };
}

describe("chaos: stateful mock server", () => {
  test("state persists across create, get, list and delete", async () => {
    const server = new StatefulAppConfigServer();
    const client = new AppConfigClient({ fetch: server.fetch });
    const created = await client.createApplication({ body: { Name: "mobile" } });
    expect(created.Id).toBe("app-1");
    const fetched = await client.getApplication({ ApplicationId: "app-1" });
    expect(fetched.Name).toBe("mobile");
    const page = await client.listApplications();
    expect(page.Items).toHaveLength(1);
    await client.deleteApplication({ ApplicationId: "app-1" });
    const error = await client.getApplication({ ApplicationId: "app-1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("transient 503 and 429 do not duplicate the write", async () => {
    const server = new StatefulAppConfigServer([503, 429]);
    const client = new AppConfigClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    const created = await client.createApplication({ body: { Name: "worker" } });
    expect(created.Name).toBe("worker");
    expect(server.applications.size).toBe(1);
    expect(server.calls).toBe(3);
  });

  test("a persistent outage leaves state untouched", async () => {
    const server = new StatefulAppConfigServer([503, 503, 503]);
    const client = new AppConfigClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.createApplication({ body: { Name: "ghost" } }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    expect(server.applications.size).toBe(0);
    expect(server.calls).toBe(3);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s collapse into one refresh and retry with the new token", async () => {
    let token = "expired-token";
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer expired-token" ? json({ message: "expired" }, 401) : json(app);
    });
    const client = new AppConfigClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => token,
      tokenRefresher: async () => {
        refreshes += 1;
        await sleep(5);
        token = "fresh-token";
      },
    });
    const results = await Promise.all([
      client.getApplication(applicationPath),
      client.getApplication(applicationPath),
      client.getApplication(applicationPath),
      client.getApplication(applicationPath),
    ]);
    expect(results).toEqual([app, app, app, app]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(8);
    expect(calls.at(-1)?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("a failed refresh propagates redacted and resets the single-flight lock", async () => {
    let token = "expired-token";
    let attempts = 0;
    const { fetch } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer expired-token" ? json({ message: "expired" }, 401) : json(app);
    });
    const client = new AppConfigClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => token,
      tokenRefresher: async () => {
        attempts += 1;
        await sleep(2);
        if (attempts === 1) {
          throw new Error("refresh failed: token=super-secret-value");
        }
        token = "fresh-token";
      },
    });
    const first = await client.getApplication(applicationPath).catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    if (first instanceof Error) {
      expect(first.message).not.toContain("super-secret-value");
      expect(first.message).toContain("[REDACTED]");
    }
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(attempts).toBe(2);
  });

  test("a still-expired token after refresh surfaces the 401 without looping", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ message: "expired" }, 401));
    const client = new AppConfigClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => "expired-token",
      tokenRefresher: () => {
        refreshes += 1;
      },
    });
    const error = await client.getApplication(applicationPath).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("a 401 without a refresher surfaces ApiError immediately", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new AppConfigClient({ fetch, maxRetries: 2, tokenProvider: () => "abc" });
    const error = await client.listApplications().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toHaveLength(1);
  });

  test("an async token provider is awaited before every attempt", async () => {
    let resolutions = 0;
    const { fetch, calls } = mockFetch(() => json(app));
    const client = new AppConfigClient({
      fetch,
      tokenProvider: async () => {
        resolutions += 1;
        await sleep(1);
        return "async-token";
      },
    });
    await client.getApplication(applicationPath);
    expect(resolutions).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
  });
});

describe("chaos: network faults", () => {
  test("a thrown network error is retried and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return json(app);
    };
    const client = new AppConfigClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(calls).toBe(2);
  });

  test("exhausted network errors surface a redacted Error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("socket hang up for token=super-secret-value");
    };
    const client = new AppConfigClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getApplication(applicationPath).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("super-secret-value");
      expect(error.message).toContain("[REDACTED]");
    }
  });
});

describe("chaos: MCP server under faults", () => {
  test("an MCP tool recovers after a transient 503", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "unavailable" }, 503) : json(app)
    );
    const server = createMcpServer(new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("get_application", applicationPath);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(app);
    expect(calls).toHaveLength(2);
  });

  test("an MCP tool reports 429 after retries are exhausted", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("list_applications", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("an MCP tool rejects a negative numeric path parameter before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({ VersionNumber: 1 }));
    const server = createMcpServer(new AppConfigClient({ fetch }));
    const result = await server.callTool("get_hosted_configuration_version", {
      ApplicationId: app.Id,
      ConfigurationProfileId: "ur8hx2f",
      VersionNumber: -1,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input")).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
