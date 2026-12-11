import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { isAbortError } from "../src/request-options";
import { startChaosServer, type ChaosServer } from "./chaos-harness";

let active: ChaosServer | null = null;

afterEach(() => {
  active?.stop();
  active = null;
});

function server(): ChaosServer {
  active = startChaosServer();
  return active;
}

describe("edge: abort signal plumbing", () => {
  test("the caller signal aborts the forwarded fetch signal while in flight", async () => {
    const controller = new AbortController();
    let forwarded: AbortSignal | undefined;
    const capture: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        forwarded = init?.signal ?? undefined;
        init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted.")));
        setTimeout(() => resolve(new Response("[]", { status: 200 })), 200);
        setTimeout(() => controller.abort(), 10);
      });
    const client = new OrchidClient({ fetch: capture, maxRetries: 0, timeoutMs: 5_000 });
    await client.getFilters({}, { signal: controller.signal }).catch(() => undefined);
    expect(forwarded?.aborted).toBe(true);
  });

  test("aborting mid-flight surfaces an ApiError instead of hanging", async () => {
    const mock = server();
    mock.script([{ hang: true }]);
    const controller = new AbortController();
    const pending = new OrchidClient({ baseUrl: mock.baseUrl, timeoutMs: 200, maxRetries: 0 })
      .getFilters({}, { signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 10);
    const error = await pending;
    if (!(error instanceof ApiError)) {
      throw new Error("expected an ApiError for an aborted request");
    }
    expect(error.status).toBe(0);
  });

  test("the per-attempt timeout fires without a caller signal", async () => {
    const mock = server();
    mock.script([{ hang: true }]);
    const error = await new OrchidClient({ baseUrl: mock.baseUrl, timeoutMs: 20, maxRetries: 0 })
      .getDomains()
      .catch((err: unknown) => err);
    if (!(error instanceof ApiError)) {
      throw new Error("expected an ApiError for a timed out request");
    }
    expect(error.status).toBe(0);
  });

  test("an abort listener is removed after a successful attempt", async () => {
    const mock = server();
    mock.script([{ status: 200, body: "[]" }]);
    const controller = new AbortController();
    await new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 }).getFilters({}, { signal: controller.signal });
    expect(mock.requests).toHaveLength(1);
    controller.abort();
    expect(mock.requests).toHaveLength(1);
  });

  test("isAbortError recognises DOM and runtime abort errors", () => {
    const dom = new Error("aborted");
    dom.name = "AbortError";
    expect(isAbortError(dom)).toBe(true);
    expect(isAbortError(new Error("The operation was aborted."))).toBe(true);
    expect(isAbortError(new Error("ECONNRESET"))).toBe(false);
    expect(isAbortError("aborted")).toBe(false);
    expect(isAbortError(undefined)).toBe(false);
  });
});
