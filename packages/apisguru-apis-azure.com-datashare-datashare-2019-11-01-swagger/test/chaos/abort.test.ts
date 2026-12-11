/**
 * Chaos: timeouts and cancellation.
 *
 * The mock hangs until the request signal aborts, so these cases prove the
 * AbortController timeout fires, that a caller signal is forwarded, and that an
 * already-aborted signal never reaches the network.
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../../src/client";
import { GuardedClient } from "../../src/guarded-client";
import { createMockHttp } from "./mock-http";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

describe("chaos: timeouts", () => {
  test("a hanging response is aborted by the request timeout", async () => {
    const mock = createMockHttp([{ status: 200, hang: true }]);
    const client = new OrchidClient({ fetch: mock.fetch, timeoutMs: 25, maxRetries: 0 });
    const started = Date.now();
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(mock.requests.length).toBe(1);
  });

  test("a timeout is retried and can recover on the next attempt", async () => {
    const mock = createMockHttp([{ status: 200, hang: true }, { status: 200, body: { value: [] } }]);
    const client = new OrchidClient({ fetch: mock.fetch, timeoutMs: 25, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.operationsList();
    expect(result.value.length).toBe(0);
    expect(mock.requests.length).toBe(2);
  });

  test("the caller signal cancels an in-flight request", async () => {
    const mock = createMockHttp([{ status: 200, hang: true }]);
    const client = new OrchidClient({ fetch: mock.fetch, timeoutMs: 5000, maxRetries: 0 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const started = Date.now();
    let caught: unknown = null;
    try {
      await client.invoke("Operations_List", {}, { signal: controller.signal });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("an already-aborted signal is refused before any request", async () => {
    const mock = createMockHttp([{ status: 200, body: { value: [] } }]);
    const client = new GuardedClient({ fetch: mock.fetch, maxRetries: 0 });
    const controller = new AbortController();
    controller.abort();
    let caught: unknown = null;
    try {
      await client.invoke("Operations_List", {}, { signal: controller.signal });
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).toContain("aborted before send");
    expect(mock.requests.length).toBe(0);
  });

  test("a guarded call without a signal behaves like the plain client", async () => {
    const mock = createMockHttp([{ status: 200, body: { value: [{ name: "One" }] } }]);
    const client = new GuardedClient({ fetch: mock.fetch, maxRetries: 0 });
    const result = await client.operationsList();
    expect(result.value.length).toBe(1);
    expect(mock.requests.length).toBe(1);
  });

  test("the abort listener is detached after a successful call", async () => {
    const mock = createMockHttp([{ status: 200, body: { value: [] } }]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    const controller = new AbortController();
    const original = controller.signal;
    const added: string[] = [];
    const removed: string[] = [];
    const tracked: AbortSignal = {
      get aborted(): boolean {
        return original.aborted;
      },
      get reason(): unknown {
        return original.reason;
      },
      get onabort(): ((event: Event) => void) | null {
        return original.onabort;
      },
      set onabort(_handler: ((event: Event) => void) | null) {
        original.onabort = _handler;
      },
      addEventListener: (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        added.push(type);
        original.addEventListener(type, listener, options);
      },
      removeEventListener: (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | EventListenerOptions
      ) => {
        removed.push(type);
        original.removeEventListener(type, listener, options);
      },
      dispatchEvent: (event: Event) => original.dispatchEvent(event),
      throwIfAborted: () => original.throwIfAborted(),
    };
    await client.invoke("Operations_List", {}, { signal: tracked });
    expect(added).toEqual(["abort"]);
    expect(removed).toEqual(["abort"]);
  });
});
