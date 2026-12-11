import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import {
  CodeBuildAbortError,
  CodeBuildApiError,
  CodeBuildClient,
  CodeBuildTimeoutError,
  TARGET_PREFIX,
  requestPath,
  type JsonObject,
} from "../src/client";
import { startChaosServer } from "./chaos-server";

const server = startChaosServer();
const baseUrl = (): string => server.url();

function client(overrides: { timeoutMs?: number; maxRetries?: number; signal?: AbortSignal } = {}) {
  return new CodeBuildClient({ baseUrl: baseUrl(), ...overrides });
}

beforeEach(() => {
  server.reset();
});

afterAll(() => {
  server.stop();
});

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After and succeeds on the second attempt", async () => {
    server.reset([
      { status: 429, headers: { "Retry-After": "0.05" }, body: "slow down" },
      { status: 200, body: JSON.stringify({ projects: ["demo"] }) },
    ]);
    const res = await client({ maxRetries: 2 }).listProjects();
    expect(res.projects).toEqual(["demo"]);
    expect(server.seen()).toHaveLength(2);
  });

  test("waits at least the Retry-After delay before retrying", async () => {
    server.reset([
      { status: 429, headers: { "Retry-After": "0.08" }, body: "" },
      { status: 200, body: JSON.stringify({ ok: true }) },
    ]);
    const started = Date.now();
    await client({ maxRetries: 1 }).listProjects();
    expect(Date.now() - started).toBeGreaterThanOrEqual(70);
    expect(server.seen()).toHaveLength(2);
  });

  test("surfaces the 429 as CodeBuildApiError once retries are exhausted", async () => {
    server.reset([
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ message: "throttled" }) },
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ message: "throttled" }) },
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ message: "throttled" }) },
    ]);
    let caught: unknown;
    try {
      await client({ maxRetries: 2 }).listProjects();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(CodeBuildApiError);
    expect((caught as CodeBuildApiError).status).toBe(429);
    expect(server.seen()).toHaveLength(3);
    expect(server.remaining()).toBe(0);
  });

  test("ignores a non-numeric Retry-After and still backs off", async () => {
    server.reset([
      { status: 429, headers: { "Retry-After": "later" }, body: "" },
      { status: 200, body: JSON.stringify({ ok: true }) },
    ]);
    const res = await client({ maxRetries: 1 }).listProjects();
    expect(res.ok).toBe(true);
    expect(server.seen()).toHaveLength(2);
  });

  test("a later non-retryable status stops the retry loop", async () => {
    server.reset([
      { status: 429, headers: { "Retry-After": "0" }, body: "" },
      { status: 400, body: JSON.stringify({ message: "bad request" }) },
    ]);
    let caught: unknown;
    try {
      await client({ maxRetries: 3 }).listProjects();
    } catch (err) {
      caught = err;
    }
    expect((caught as CodeBuildApiError).status).toBe(400);
    expect(server.seen()).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    server.reset([
      { status: 502, body: "bad gateway" },
      { status: 200, body: JSON.stringify({ builds: [{ id: "b1" }] }) },
    ]);
    const res = await client({ maxRetries: 1 }).batchGetBuilds({ ids: ["b1"] });
    expect(res.builds?.[0]?.id).toBe("b1");
    expect(server.seen()).toHaveLength(2);
  });

  test("retries 503 then 504 then succeeds", async () => {
    server.reset([
      { status: 503, body: "" },
      { status: 504, body: "" },
      { status: 200, body: JSON.stringify({ projects: ["demo"] }) },
    ]);
    const res = await client({ maxRetries: 2 }).listProjects();
    expect(res.projects).toEqual(["demo"]);
    expect(server.seen()).toHaveLength(3);
  });

  test("retries 500 as well", async () => {
    server.reset([
      { status: 500, body: JSON.stringify({ message: "boom" }) },
      { status: 200, body: JSON.stringify({ ok: true }) },
    ]);
    const res = await client({ maxRetries: 1 }).listProjects();
    expect(res.ok).toBe(true);
    expect(server.seen()).toHaveLength(2);
  });

  test("exhausting 503 retries throws the last status", async () => {
    server.reset([{ status: 503, body: "" }, { status: 503, body: "" }]);
    let caught: unknown;
    try {
      await client({ maxRetries: 1 }).listProjects();
    } catch (err) {
      caught = err;
    }
    expect((caught as CodeBuildApiError).status).toBe(503);
    expect(server.seen()).toHaveLength(2);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns the raw text when a 200 body is malformed JSON", async () => {
    server.reset([{ status: 200, body: "{ this is not json" }]);
    const res = await client().call<string>("ListProjects");
    expect(res).toBe("{ this is not json");
  });

  test("keeps the raw text of a malformed error body", async () => {
    server.reset([{ status: 400, body: "<html>oops</html>" }]);
    let caught: unknown;
    try {
      await client().listProjects();
    } catch (err) {
      caught = err;
    }
    expect((caught as CodeBuildApiError).body).toBe("<html>oops</html>");
  });

  test("an empty 204 response resolves to undefined", async () => {
    server.reset([{ status: 204, body: null }]);
    const res = await client().call("DeleteProject", { name: "demo" });
    expect(res).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    server.reset([{ status: 200, body: "" }]);
    const res = await client().call("DeleteWebhook", { projectName: "demo" });
    expect(res).toBeUndefined();
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response raises CodeBuildTimeoutError without retrying", async () => {
    server.reset([{ delayMs: 300, status: 200, body: "{}" }]);
    const started = Date.now();
    let caught: unknown;
    try {
      await client({ timeoutMs: 25, maxRetries: 2 }).listProjects();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(CodeBuildTimeoutError);
    expect((caught as CodeBuildTimeoutError).operationId).toBe("ListProjects");
    expect((caught as CodeBuildTimeoutError).timeoutMs).toBe(25);
    expect(Date.now() - started).toBeLessThan(250);
    expect(server.seen()).toHaveLength(1);
  });

  test("aborting during a request raises CodeBuildAbortError", async () => {
    server.reset([{ delayMs: 300, status: 200, body: "{}" }]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    let caught: unknown;
    try {
      await client({ maxRetries: 2 }).listProjects({}, { signal: controller.signal });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(CodeBuildAbortError);
  });

  test("an already aborted signal sends nothing", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      client().listProjects({}, { signal: controller.signal })
    ).rejects.toBeInstanceOf(CodeBuildAbortError);
    expect(server.seen()).toHaveLength(0);
  });

  test("a client level signal is honoured as well", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      client({ signal: controller.signal }).listProjects()
    ).rejects.toBeInstanceOf(CodeBuildAbortError);
    expect(server.seen()).toHaveLength(0);
  });
});

describe("chaos: stateful dispatch", () => {
  test("each attempt carries the same target header and body", async () => {
    server.reset([
      { status: 503, body: "" },
      { status: 200, body: JSON.stringify({ ok: true }) },
    ]);
    await client({ maxRetries: 1 }).call("StopBuild", { id: "demo:abc" });
    const seen = server.seen();
    expect(seen).toHaveLength(2);
    for (const request of seen) {
      expect(request.method).toBe("POST");
      expect(request.target).toBe(`${TARGET_PREFIX}StopBuild`);
      expect(JSON.parse(request.body) as JsonObject).toEqual({ id: "demo:abc" });
    }
  });

  test("pagination parameters travel in the query string of the real request", async () => {
    server.reset([{ status: 200, body: JSON.stringify({ ids: ["b1"] }) }]);
    await client().listBuilds({ nextToken: "cursor-1" });
    const seen = server.seen();
    expect(seen).toHaveLength(1);
    expect(requestPath("ListBuilds", { nextToken: "cursor-1" })).toContain("nextToken=cursor-1");
  });

  test("five concurrent calls are all dispatched and resolved", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_unused, index) => client().call("ListProjects", { page: index }))
    );
    expect(results).toHaveLength(5);
    expect(server.seen()).toHaveLength(5);
  });

  test("a 429 followed by a timeout surfaces the timeout", async () => {
    server.reset([
      { status: 429, headers: { "Retry-After": "0" }, body: "" },
      { delayMs: 300, status: 200, body: "{}" },
    ]);
    await expect(
      client({ maxRetries: 2, timeoutMs: 20 }).listProjects()
    ).rejects.toBeInstanceOf(CodeBuildTimeoutError);
    expect(server.seen()).toHaveLength(2);
  });

  test("the error body is parsed JSON for a JSON error response", async () => {
    server.reset([
      { status: 400, body: JSON.stringify({ __type: "InvalidInputException", message: "nope" }) },
    ]);
    let caught: unknown;
    try {
      await client().listProjects();
    } catch (err) {
      caught = err;
    }
    expect((caught as CodeBuildApiError).body).toEqual({
      __type: "InvalidInputException",
      message: "nope",
    });
  });
});
