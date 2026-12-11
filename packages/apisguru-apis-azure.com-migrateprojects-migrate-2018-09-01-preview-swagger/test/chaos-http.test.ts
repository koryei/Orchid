import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import {
  OPERATIONS,
  OPERATIONS_PATH,
  PROJECT,
  PROJECT_PARAMS,
  PROJECT_PATH,
  PROJECT_RESOURCE,
  SOLUTION_CONFIG,
  SOLUTION_PARAMS,
  SOLUTION_PATH,
} from "./fixtures";

/** One route handler receiving the 1-based hit count for its key. */
type Route = (hit: number) => Response;

const counters = new Map<string, number>();
const routes = new Map<string, Route>();
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const raw = (body: string, status: number, headers: Record<string, string> = {}): Response =>
  new Response(body, { status, headers: { "Content-Type": "application/json", ...headers } });

const register = (method: string, path: string, route: Route): void => {
  routes.set(`${method} ${path}`, route);
};

const hits = (method: string, path: string): number => counters.get(`${method} ${path}`) ?? 0;

beforeAll(() => {
  const started = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const key = `${request.method} ${url.pathname}`;
      const hit = (counters.get(key) ?? 0) + 1;
      counters.set(key, hit);
      const route = routes.get(key);
      if (!route) {
        return json({ code: "NotFound", message: key }, 404);
      }
      return route(hit);
    },
  });
  server = started;
  baseUrl = `http://127.0.0.1:${String(started.port)}`;
});

afterAll(() => {
  server?.stop(true);
});

beforeEach(() => {
  counters.clear();
  routes.clear();
});

const clientFor = (
  options: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): OrchidClient =>
  new OrchidClient({
    baseUrl,
    fetch: (input, init) => globalThis.fetch(input, init),
    maxRetries: 1,
    baseDelayMs: 2,
    ...options,
  });

const hangingFetch = (message: string): FetchLike => (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error(message)));
  });

describe("stateful chaos mock HTTP", () => {
  test("retries a 429 carrying Retry-After before succeeding", async () => {
    register("GET", PROJECT_PATH, (hit) =>
      hit === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(PROJECT_RESOURCE)
    );
    const client = clientFor();
    const project = await client.migrateProjectsGet(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(hits("GET", PROJECT_PATH)).toBe(2);
  });

  test("waits for a Retry-After expressed in whole seconds", async () => {
    register("GET", OPERATIONS_PATH, (hit) =>
      hit === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }) : json(OPERATIONS)
    );
    const client = clientFor();
    const started = Date.now();
    const result = await client.operationsList();
    const elapsed = Date.now() - started;
    expect(result.value).toHaveLength(1);
    expect(elapsed).toBeGreaterThanOrEqual(950);
  });

  test("retries a 503 transient outage", async () => {
    register("GET", PROJECT_PATH, (hit) =>
      hit < 3 ? json({ code: "ServiceUnavailable" }, 503) : json(PROJECT_RESOURCE)
    );
    const client = clientFor({ maxRetries: 3 });
    const project = await client.migrateProjectsGet(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(hits("GET", PROJECT_PATH)).toBe(3);
  });

  test("retries 502 and 504 before a 200", async () => {
    const statuses = [502, 504];
    register("GET", OPERATIONS_PATH, (hit) => {
      const status = statuses[hit - 1];
      return status === undefined ? json(OPERATIONS) : json({ code: String(status) }, status);
    });
    const client = clientFor({ maxRetries: 2 });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(hits("GET", OPERATIONS_PATH)).toBe(3);
  });

  test("surfaces the 504 ApiError once retries are exhausted", async () => {
    register("GET", PROJECT_PATH, () => json({ code: "GatewayTimeout" }, 504));
    const client = clientFor({ maxRetries: 2 });
    const error = await client.migrateProjectsGet(PROJECT_PARAMS).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect((error as ApiError).body).toEqual({ code: "GatewayTimeout" });
    expect(hits("GET", PROJECT_PATH)).toBe(3);
  });

  test("surfaces the 429 ApiError with the parsed body after backoff", async () => {
    register("GET", PROJECT_PATH, () => json({ code: "TooManyRequests", retry: true }, 429, { "Retry-After": "0" }));
    const client = clientFor({ maxRetries: 1 });
    const error = await client.migrateProjectsGet(PROJECT_PARAMS).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).body).toEqual({ code: "TooManyRequests", retry: true });
    expect(hits("GET", PROJECT_PATH)).toBe(2);
  });

  test("does not retry a 404 client error", async () => {
    register("GET", PROJECT_PATH, () => json({ code: "NotFound" }, 404));
    const client = clientFor({ maxRetries: 3 });
    await expect(client.migrateProjectsGet(PROJECT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(hits("GET", PROJECT_PATH)).toBe(1);
  });

  test("returns undefined for an empty 204 response", async () => {
    register("DELETE", PROJECT_PATH, () => new Response(null, { status: 204 }));
    const client = clientFor();
    await expect(client.migrateProjectsDelete(PROJECT_PARAMS)).resolves.toBeUndefined();
    expect(hits("DELETE", PROJECT_PATH)).toBe(1);
  });

  test("returns undefined for an empty 200 body", async () => {
    register("GET", OPERATIONS_PATH, () => new Response("", { status: 200 }));
    const client = clientFor();
    await expect(client.operationsList()).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a 200 response", async () => {
    register("GET", PROJECT_PATH, () => raw("{oops", 200));
    const client = clientFor({ maxRetries: 0 });
    await expect(client.migrateProjectsGet(PROJECT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body for malformed JSON on an error response", async () => {
    register("GET", PROJECT_PATH, () => raw("<html>bad gateway</html>", 500));
    const client = clientFor({ maxRetries: 0 });
    const error = await client.migrateProjectsGet(PROJECT_PARAMS).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
    expect((error as ApiError).body).toBe("<html>bad gateway</html>");
  });

  test("aborts a hanging request through the AbortController timeout", async () => {
    const client = new OrchidClient({ fetch: hangingFetch("aborted by timeout"), timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("aborted by timeout");
  });

  test("forwards a caller abort to the in-flight request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({
      fetch: hangingFetch("aborted by caller"),
      timeoutMs: 5_000,
      maxRetries: 0,
    });
    const pending = client.operationsList({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted by caller");
  });

  test("serves concurrent requests from the stateful mock", async () => {
    register("GET", PROJECT_PATH, () => json(PROJECT_RESOURCE));
    const client = clientFor();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => client.migrateProjectsGet(PROJECT_PARAMS))
    );
    expect(results).toHaveLength(10);
    expect(results.every((entry) => entry.name === PROJECT)).toBe(true);
    expect(hits("GET", PROJECT_PATH)).toBe(10);
  });

  test("advances state: a later call skips the retry path", async () => {
    register("GET", OPERATIONS_PATH, (hit) =>
      hit === 1 ? json({ code: "BadGateway" }, 502) : json(OPERATIONS)
    );
    const client = clientFor();
    await client.operationsList();
    await client.operationsList();
    expect(hits("GET", OPERATIONS_PATH)).toBe(3);
  });

  test("POST actions retry a 503 and still return their payload", async () => {
    register("POST", `${SOLUTION_PATH}/getConfig`, (hit) =>
      hit === 1 ? json({ code: "ServiceUnavailable" }, 503) : json(SOLUTION_CONFIG)
    );
    const client = clientFor();
    const config = await client.solutionsGetConfig(SOLUTION_PARAMS);
    expect(config.publisherSasUri).toContain("EntityPath=xyz");
    expect(hits("POST", `${SOLUTION_PATH}/getConfig`)).toBe(2);
  });

  test("keeps query parameters stable across retries", async () => {
    const seen: string[] = [];
    register("GET", OPERATIONS_PATH, (hit) => {
      seen.push(String(hit));
      return hit === 1 ? json({ code: "ServiceUnavailable" }, 503) : json(OPERATIONS);
    });
    const client = clientFor();
    await client.operationsList({ apiVersion: "2018-09-01-preview" });
    expect(seen).toEqual(["1", "2"]);
    expect(hits("GET", OPERATIONS_PATH)).toBe(2);
  });

  test("unregistered routes yield a non-retried 404", async () => {
    const client = clientFor();
    await expect(client.operationsList()).rejects.toThrow("HTTP 404");
    expect(hits("GET", OPERATIONS_PATH)).toBe(1);
  });
});
