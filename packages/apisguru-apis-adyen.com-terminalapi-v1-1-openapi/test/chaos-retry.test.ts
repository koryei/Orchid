import { describe, expect, test } from "bun:test";
import {
  TerminalApiClient,
  TerminalApiError,
  type JsonObject,
  type PaymentRequest,
} from "../src/client";
import {
  type RecordedCall,
  empty,
  json,
  mockServer,
  ok,
  raw,
  retryAfter,
  sequence,
} from "./chaos-server";

const saleTransactionID = { TransactionID: "T1", TimeStamp: "2024-01-01T00:00:00.000Z" };

function paymentBody(): PaymentRequest {
  return {
    SaleData: { SaleTransactionID: saleTransactionID },
    PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 1 } },
  };
}

function call(calls: RecordedCall[], index: number): RecordedCall {
  return calls[index] as RecordedCall;
}

describe("chaos: rate limiting with Retry-After", () => {
  test("429 with a Retry-After header is honoured before the retry", async () => {
    const transport = mockServer(
      sequence(
        () => json({ error: "rate_limited" }, 429, retryAfter(0.05)),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });
    const started = Date.now();

    const res = await client.payment(paymentBody());

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("two consecutive 429s are retried twice and then succeed", async () => {
    const transport = mockServer(
      sequence(
        () => json({ error: "rate_limited" }, 429, retryAfter(0.01)),
        () => json({ error: "rate_limited" }, 429, retryAfter(0.01)),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 2 });

    const res = await client.diagnosis({ HostDiagnosisFlag: true });

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(3);
  });

  test("exhausted 429 retries surface a TerminalApiError with status 429", async () => {
    const transport = mockServer(() => json({ error: "rate_limited" }, 429, retryAfter(0)));
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.logout({ MaintenanceAllowed: false });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TerminalApiError);
    expect((caught as TerminalApiError).status).toBe(429);
    expect(transport.calls).toHaveLength(3);
  });

  test("an unusable Retry-After value falls back to linear backoff", async () => {
    const transport = mockServer(
      sequence(
        () => json({ error: "rate_limited" }, 429, { "Retry-After": "not-a-number" }),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });
    const started = Date.now();

    await client.logout({});

    expect(transport.calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("maxRetries 0 disables retrying entirely", async () => {
    const transport = mockServer(() => json({ error: "rate_limited" }, 429));
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 0 });

    await expect(client.logout({})).rejects.toBeInstanceOf(TerminalApiError);
    expect(transport.calls).toHaveLength(1);
  });
});

describe("chaos: transient upstream outages", () => {
  test("502 is retried and then succeeds", async () => {
    const transport = mockServer(
      sequence(
        () => raw("bad gateway", 502),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    const res = await client.reconciliation({ ReconciliationType: "SaleReconciliation" });

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(2);
  });

  test("503 is retried and then succeeds", async () => {
    const transport = mockServer(
      sequence(
        () => raw("service unavailable", 503),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    const res = await client.getTotals({});

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(2);
  });

  test("504 is retried and then succeeds", async () => {
    const transport = mockServer(
      sequence(
        () => raw("gateway timeout", 504),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    const res = await client.transactionStatus({ ReceiptReprintFlag: true });

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(2);
  });

  test("a mixed 429/502/503 storm is absorbed by a larger retry budget", async () => {
    const transport = mockServer(
      sequence(
        () => json({ error: "rate_limited" }, 429, retryAfter(0)),
        () => raw("bad gateway", 502),
        () => raw("service unavailable", 503),
        () => ok()
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 3 });

    const res = await client.payment(paymentBody());

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(4);
  });

  test("a persistent 503 storm ends in TerminalApiError after the retry budget", async () => {
    const transport = mockServer(() => raw("service unavailable", 503));
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 2 });

    await expect(client.getTotals({})).rejects.toBeInstanceOf(TerminalApiError);
    expect(transport.calls).toHaveLength(3);
  });

  test("non-retryable 400 fails on the first attempt", async () => {
    const transport = mockServer(() =>
      json({ Response: { Result: "Failure", ErrorCondition: "MessageFormat" } }, 400)
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 3 });

    await expect(client.payment(paymentBody())).rejects.toBeInstanceOf(TerminalApiError);
    expect(transport.calls).toHaveLength(1);
  });

  test("500 is not treated as a transient outage", async () => {
    const transport = mockServer(() => raw("internal error", 500));
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 2 });

    await expect(client.payment(paymentBody())).rejects.toBeInstanceOf(TerminalApiError);
    expect(transport.calls).toHaveLength(1);
  });

  test("a thrown network error is retried and then succeeds", async () => {
    let attempt = 0;
    const transport = mockServer(() => {
      attempt += 1;
      if (attempt === 1) {
        throw new TypeError("connection reset");
      }
      return ok();
    });
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    const res = await client.payment(paymentBody());

    expect((res as JsonObject).Response).toEqual({ Result: "Success" });
    expect(transport.calls).toHaveLength(2);
  });

  test("a persistent network error is rethrown after the retry budget", async () => {
    const transport = mockServer(() => {
      throw new TypeError("connection reset");
    });
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    await expect(client.payment(paymentBody())).rejects.toThrow(/connection reset/);
    expect(transport.calls).toHaveLength(2);
  });

  test("every retry resends the same method, headers and payload", async () => {
    const transport = mockServer(
      sequence(
        () => raw("bad gateway", 502),
        () => raw("bad gateway", 502),
        () => ok()
      )
    );
    const client = new TerminalApiClient({
      fetch: transport.fetch,
      headers: { "X-API-Key": "key-1" },
      maxRetries: 2,
    });

    await client.payment(paymentBody());

    expect(transport.calls).toHaveLength(3);
    const first = call(transport.calls, 0);
    for (const current of transport.calls) {
      expect(current.method).toBe("POST");
      expect(current.url).toBe(first.url);
      expect(current.body).toBe(first.body);
      expect(current.headers.get("X-API-Key")).toBe("key-1");
      expect(current.headers.get("Content-Type")).toBe("application/json");
    }
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on a 200 response is returned as raw text", async () => {
    const transport = mockServer(() => raw('{"Response": {"Result": "Suc', 200));
    const client = new TerminalApiClient({ fetch: transport.fetch });

    const res = await client.payment(paymentBody());

    expect(typeof res).toBe("string");
    expect(res as unknown as string).toBe('{"Response": {"Result": "Suc');
  });

  test("an empty 204 response resolves to undefined", async () => {
    const transport = mockServer(() => empty(204));
    const client = new TerminalApiClient({ fetch: transport.fetch });

    const res = await client.logout({});

    expect(res).toBeUndefined();
    expect(transport.calls).toHaveLength(1);
  });

  test("a 204 after a transient 502 still resolves to undefined", async () => {
    const transport = mockServer(
      sequence(
        () => raw("bad gateway", 502),
        () => empty(204)
      )
    );
    const client = new TerminalApiClient({ fetch: transport.fetch, maxRetries: 1 });

    const res = await client.logout({});

    expect(res).toBeUndefined();
    expect(transport.calls).toHaveLength(2);
  });

  test("malformed JSON on a 400 is preserved in the error body", async () => {
    const transport = mockServer(() => raw("{broken", 400));
    const client = new TerminalApiClient({ fetch: transport.fetch });

    let caught: unknown;
    try {
      await client.payment(paymentBody());
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TerminalApiError);
    expect((caught as TerminalApiError).status).toBe(400);
    expect((caught as TerminalApiError).body).toBe("{broken");
  });

  test("an empty error body produces a message without a trailing detail", async () => {
    const transport = mockServer(() => raw("", 404));
    const client = new TerminalApiClient({ fetch: transport.fetch });

    let caught: unknown;
    try {
      await client.payment(paymentBody());
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TerminalApiError);
    expect((caught as TerminalApiError).message).toBe("HTTP 404 for POST /payment");
  });
});
