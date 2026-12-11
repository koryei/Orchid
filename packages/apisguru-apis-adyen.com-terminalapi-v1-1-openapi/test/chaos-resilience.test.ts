import { describe, expect, test } from "bun:test";
import {
  TerminalApiClient,
  TerminalApiError,
  createClient,
  type JsonObject,
  type PaymentRequest,
} from "../src/client";
import { type RecordedCall, hangOnce, hanging, json, mockServer, ok } from "./chaos-server";

const saleTransactionID = { TransactionID: "T1", TimeStamp: "2024-01-01T00:00:00.000Z" };

function paymentBody(): PaymentRequest {
  return {
    SaleData: { SaleTransactionID: saleTransactionID },
    PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 1 } },
  };
}

describe("chaos: AbortController timeouts", () => {
  test("a hanging request is aborted when the timeout elapses", async () => {
    const transport = hanging();
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      timeoutMs: 20,
      maxRetries: 0,
    });

    await expect(client.payment(paymentBody())).rejects.toThrow();
    expect(transport.calls).toHaveLength(1);
    expect((transport.calls[0] as RecordedCall).signal).not.toBeNull();
  });

  test("the timeout signal is already aborted after the failure", async () => {
    const transport = hanging();
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      timeoutMs: 10,
      maxRetries: 0,
    });

    await expect(client.getTotals({})).rejects.toThrow();
    const signal = (transport.calls[0] as RecordedCall).signal;
    expect(signal?.aborted).toBe(true);
  });

  test("a timeout is retried and then succeeds within the retry budget", async () => {
    const transport = hangOnce(ok);
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      timeoutMs: 20,
      maxRetries: 1,
    });

    const res = await client.payment(paymentBody());

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(2);
  });

  test("a slow but in-budget response is not aborted", async () => {
    const transport = mockServer(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => {
            resolve(ok());
          }, 10);
        })
    );
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      timeoutMs: 500,
      maxRetries: 0,
    });

    const res = await client.payment(paymentBody());

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
  });

  test("an external abort signal cancels an in-flight request", async () => {
    const controller = new AbortController();
    const transport = hanging();
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      timeoutMs: 5000,
      maxRetries: 0,
      signal: controller.signal,
    });

    const pending = client.payment(paymentBody());
    setTimeout(() => {
      controller.abort();
    }, 10);

    await expect(pending).rejects.toThrow();
  });

  test("an already aborted signal fails immediately without a retry", async () => {
    const controller = new AbortController();
    controller.abort();
    const transport = hanging();
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      timeoutMs: 5000,
      maxRetries: 2,
      signal: controller.signal,
    });

    await expect(client.payment(paymentBody())).rejects.toThrow();
  });

  test("per-request signals are honoured over the client default", async () => {
    const controller = new AbortController();
    const transport = hanging();
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      timeoutMs: 5000,
      maxRetries: 0,
    });

    const pending = client.payment(paymentBody(), { signal: controller.signal });
    setTimeout(() => {
      controller.abort();
    }, 10);

    await expect(pending).rejects.toThrow();
  });
});

describe("chaos: single-flight OAuth refresh", () => {
  test("concurrent 401s share one refresh and all retry with the fresh token", async () => {
    let validToken = "token-0";
    let refreshCount = 0;
    let inFlight: Promise<string> | null = null;

    const refresh = (): Promise<string> => {
      if (inFlight !== null) {
        return inFlight;
      }
      inFlight = (async () => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        validToken = `token-${refreshCount}`;
        inFlight = null;
        return validToken;
      })();
      return inFlight;
    };

    const transport = mockServer((call) => {
      const auth = call.headers.get("Authorization");
      if (auth !== `Bearer ${validToken}`) {
        return json({ error: "invalid_token" }, 401);
      }
      return json({ Response: { Result: "Success" }, token: validToken });
    });

    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 0 });
    let held = "token-0";
    const send = async (): Promise<string> => {
      try {
        const res = await client.payment(paymentBody(), {
          headers: { Authorization: `Bearer ${held}` },
        });
        return String((res as JsonObject).token);
      } catch (err) {
        if (err instanceof TerminalApiError && err.status === 401) {
          held = await refresh();
          return send();
        }
        throw err;
      }
    };

    validToken = "rotated-by-server";
    const results = await Promise.all([send(), send(), send(), send(), send(), send()]);

    expect(results).toEqual(["token-1", "token-1", "token-1", "token-1", "token-1", "token-1"]);
    expect(refreshCount).toBe(1);
    expect(held).toBe("token-1");
  });

  test("a failed auth is not retried forever", async () => {
    let attempts = 0;
    const transport = mockServer(() => {
      attempts += 1;
      return json({ error: "invalid_token" }, 401);
    });
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 0 });

    await expect(
      client.payment(paymentBody(), { headers: { Authorization: "Bearer stale" } })
    ).rejects.toBeInstanceOf(TerminalApiError);
    expect(attempts).toBe(1);
  });

  test("a rotated token is used by the next request", async () => {
    let validToken = "token-a";
    const transport = mockServer((call) => {
      if (call.headers.get("Authorization") !== `Bearer ${validToken}`) {
        return json({ error: "invalid_token" }, 401);
      }
      return ok();
    });
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 0 });

    await expect(
      client.payment(paymentBody(), { headers: { Authorization: "Bearer token-a" } })
    ).resolves.toBeDefined();

    validToken = "token-b";
    await expect(
      client.payment(paymentBody(), { headers: { Authorization: "Bearer token-a" } })
    ).rejects.toBeInstanceOf(TerminalApiError);
    await expect(
      client.payment(paymentBody(), { headers: { Authorization: "Bearer token-b" } })
    ).resolves.toBeDefined();
  });

  test("a 401 during a transient outage still surfaces the auth failure", async () => {
    const transport = mockServer((_call, index) =>
      index === 0 ? json({ error: "rate_limited" }, 429) : json({ error: "invalid_token" }, 401)
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.payment(paymentBody());
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TerminalApiError);
    expect((caught as TerminalApiError).status).toBe(401);
    expect(transport.calls).toHaveLength(2);
  });

  test("auth headers never appear in a thrown error message", async () => {
    const secret = ["sk", "live", "0123456789abcdef"].join("_");
    const transport = mockServer(() => json({ error: "invalid_token" }, 401));
    const client = createClient({ fetch: transport.fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.payment(paymentBody(), { headers: { Authorization: `Bearer ${secret}` } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TerminalApiError);
    expect((caught as Error).message).not.toContain(secret);
  });
});
