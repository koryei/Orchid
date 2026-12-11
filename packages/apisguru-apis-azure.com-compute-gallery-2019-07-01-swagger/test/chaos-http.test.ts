import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import { jsonResponse, serveMock, type MockServer } from "./chaos-helpers";

const SUB = { subscriptionId: "sub" };
const GALLERY = { subscriptionId: "sub", resourceGroupName: "rg", galleryName: "g" };
const IMAGE_VERSION = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  galleryName: "g",
  galleryImageName: "img",
  galleryImageVersionName: "1.0.0",
};

const perScenario = new Map<string, number>();

let server: MockServer;

beforeAll(() => {
  server = serveMock((request) => {
    const scenario = request.headers.get("x-scenario") ?? "ok";
    const hit = (perScenario.get(scenario) ?? 0) + 1;
    perScenario.set(scenario, hit);
    switch (scenario) {
      case "429":
        if (hit === 1) {
          return jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
        }
        return jsonResponse({ value: [] });
      case "429-forever":
        return jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
      case "502":
      case "503":
      case "504": {
        const status = Number(scenario);
        if (hit <= 2) {
          return jsonResponse({ error: { code: "Transient" } }, status);
        }
        return jsonResponse({ value: [] });
      }
      case "hang":
        return new Promise<Response>((resolve, reject) => {
          const timer = setTimeout(() => resolve(jsonResponse({ value: [] })), 5_000);
          request.signal.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(new Error("client aborted the request"));
          });
        });
      case "malformed":
        return new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } });
      case "malformed-error":
        return new Response("<html>bad gateway</html>", { status: 502 });
      case "empty":
        return new Response(null, { status: 204 });
      case "empty-ok":
        return new Response("", { status: 200 });
      case "404":
        return jsonResponse({ error: { code: "NotFound" } }, 404);
      default:
        return jsonResponse({ value: [] });
    }
  });
});

afterAll(() => {
  server.stop();
});

function hitsOf(scenario: string): number {
  return perScenario.get(scenario) ?? 0;
}

function chaosClient(scenario: string, options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 60,
    headers: { "X-Scenario": scenario },
    ...options,
  });
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const payload = await chaosClient("429").galleriesList(SUB);
    expect(payload).toEqual({ value: [] });
    expect(hitsOf("429")).toBe(2);
  });

  test("429 forever surfaces an ApiError with status 429 and the parsed body", async () => {
    const error = await chaosClient("429-forever")
      .galleriesList(SUB)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(hitsOf("429-forever")).toBe(3);
  });

  test("Retry-After is capped so a hostile delay cannot stall the client", async () => {
    let calls = 0;
    const capped = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: async () => {
        calls += 1;
        return calls === 1
          ? jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "9999" })
          : jsonResponse({ value: [] });
      },
    });
    const started = Date.now();
    await capped.galleriesList(SUB);
    expect(calls).toBe(2);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe("chaos: transient outage retries", () => {
  for (const status of ["502", "503", "504"]) {
    test(`${status} recovers after two transient failures`, async () => {
      const payload = await chaosClient(status).galleryImagesListByGallery(GALLERY);
      expect(payload).toEqual({ value: [] });
      expect(hitsOf(status)).toBe(3);
    });
  }

  test("a non-retryable 404 fails immediately with ApiError", async () => {
    const error = await chaosClient("404")
      .galleriesGet(GALLERY)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(hitsOf("404")).toBe(1);
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const error = await chaosClient("malformed-error", { maxRetries: 0 })
      .galleriesList(SUB)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });
});

describe("chaos: aborts and timeouts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const started = Date.now();
    const error = await chaosClient("hang", { timeoutMs: 30, maxRetries: 0 })
      .galleriesList(SUB)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(3_000);
  });

  test("caller signal aborts an in-flight request", async () => {
    const controller = new AbortController();
    const pending = chaosClient("hang", { timeoutMs: 5_000, maxRetries: 0 }).galleriesList(SUB, {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error).length).toBeGreaterThan(0);
  });

  test("a timeout is not retried past the attempt limit", async () => {
    const started = Date.now();
    await expect(chaosClient("hang", { timeoutMs: 20, maxRetries: 1 }).galleriesList(SUB)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(3_000);
  });
});

describe("chaos: payload edge cases", () => {
  test("malformed JSON on a 2xx response raises a Malformed JSON ApiError", async () => {
    const error = await chaosClient("malformed", { maxRetries: 0 })
      .galleriesList(SUB)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("empty 204 delete resolves to undefined", async () => {
    const result = await chaosClient("empty").galleryImageVersionsDelete(IMAGE_VERSION);
    expect(result).toBeUndefined();
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const result = await chaosClient("empty-ok").galleriesList(SUB);
    expect(result).toBeUndefined();
  });

  test("PUT body is JSON-serialized and forwarded to the mock server", async () => {
    const before = server.state.bodies.length;
    await chaosClient("ok").galleriesCreateOrUpdate(GALLERY, { location: "West US", tags: { env: "chaos" } });
    const sent = server.state.bodies[before];
    expect(JSON.parse(sent ?? "{}")).toEqual({ location: "West US", tags: { env: "chaos" } });
    expect(server.state.methods[before]).toBe("PUT");
  });

  test("DELETE method and path reach the mock server", async () => {
    const before = server.state.paths.length;
    await chaosClient("ok").galleryApplicationsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      galleryName: "g",
      galleryApplicationName: "app",
    });
    expect(server.state.methods[before]).toBe("DELETE");
    expect(server.state.paths[before]).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/galleries/g/applications/app"
    );
  });
});
