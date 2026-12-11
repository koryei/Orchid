/**
 * Stateful chaos mock HTTP suite.
 *
 * A local server whose behaviour changes per request exercises the SDK's
 * rate-limit backoff, transient-outage retries, timeouts, malformed payloads
 * and empty responses, plus the MCP handlers layered on top of it.
 */
import { describe, expect, test } from "bun:test";
import { ManagementApiError } from "../src/client";
import { callTool } from "../src/mcp";
import { retryDelayMs } from "../src/retry";
import type { ChaosHandler, ChaosServer } from "./chaos-mock";
import { chaosClient, jsonResponse, startChaosServer, textResponse } from "./chaos-mock";

async function withServer(handler: ChaosHandler, body: (server: ChaosServer) => Promise<void>): Promise<void> {
  const server = await startChaosServer(handler);
  try {
    await body(server);
  } finally {
    server.stop();
  }
}

describe("chaos: rate limiting and Retry-After", () => {
  test("retries a 429 honoring Retry-After seconds and then succeeds", async () => {
    await withServer(
      (_request, index) => (index === 0 ? textResponse("slow down", 429, { "Retry-After": "0" }) : jsonResponse({ ok: true })),
      async (server) => {
        const res = await chaosClient(server).call<Record<string, unknown>>("GET", "/me");
        expect(res["ok"]).toBe(true);
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("survives two consecutive 429 responses", async () => {
    await withServer(
      (_request, index) => (index < 2 ? textResponse("slow down", 429, { "Retry-After": "0" }) : jsonResponse({ ok: 1 })),
      async (server) => {
        const res = await chaosClient(server, { maxRetries: 3 }).call<Record<string, unknown>>("GET", "/companies");
        expect(res["ok"]).toBe(1);
        expect(server.calls).toHaveLength(3);
      }
    );
  });

  test("accepts an HTTP-date Retry-After that is already in the past", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    await withServer(
      (_request, index) => (index === 0 ? textResponse("wait", 429, { "Retry-After": past }) : jsonResponse({ ok: true })),
      async (server) => {
        const started = performance.now();
        await chaosClient(server).call("GET", "/me");
        expect(server.calls).toHaveLength(2);
        expect(performance.now() - started).toBeLessThan(1000);
      }
    );
  });

  test("clamps a hostile Retry-After to the configured ceiling", async () => {
    await withServer(
      (_request, index) =>
        index === 0 ? textResponse("wait", 429, { "Retry-After": "999999" }) : jsonResponse({ ok: true }),
      async (server) => {
        const started = performance.now();
        await chaosClient(server, { maxRetryDelayMs: 5 }).call("GET", "/me");
        expect(server.calls).toHaveLength(2);
        expect(performance.now() - started).toBeLessThan(1000);
      }
    );
  });

  test("falls back to exponential backoff for a garbage Retry-After", async () => {
    await withServer(
      (_request, index) =>
        index === 0 ? textResponse("wait", 429, { "Retry-After": "later" }) : jsonResponse({ ok: true }),
      async (server) => {
        await chaosClient(server, { maxRetryDelayMs: 2 }).call("GET", "/me");
        expect(server.calls).toHaveLength(2);
        expect(retryDelayMs(0, "later", 2)).toBe(2);
        expect(retryDelayMs(0, null, 1000)).toBe(50);
      }
    );
  });

  test("exposes Retry-After on the error once retries are exhausted", async () => {
    await withServer(
      () => textResponse("wait", 429, { "Retry-After": "0" }),
      async (server) => {
        let caught: unknown;
        try {
          await chaosClient(server, { maxRetries: 1 }).call("GET", "/me");
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(ManagementApiError);
        expect((caught as ManagementApiError).status).toBe(429);
        expect((caught as ManagementApiError).retryAfter).toBe("0");
        expect(server.calls).toHaveLength(2);
      }
    );
  });
});

describe("chaos: transient outages", () => {
  test("retries a 502 and then succeeds", async () => {
    await withServer(
      (_request, index) => (index === 0 ? textResponse("bad gateway", 502) : jsonResponse({ ok: true })),
      async (server) => {
        await chaosClient(server, { maxRetryDelayMs: 2 }).call("GET", "/me");
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("retries a 503 and then succeeds", async () => {
    await withServer(
      (_request, index) => (index === 0 ? textResponse("unavailable", 503) : jsonResponse({ ok: true })),
      async (server) => {
        await chaosClient(server, { maxRetryDelayMs: 2 }).call("GET", "/me");
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("retries a 504 and then succeeds", async () => {
    await withServer(
      (_request, index) => (index === 0 ? textResponse("gateway timeout", 504) : jsonResponse({ ok: true })),
      async (server) => {
        await chaosClient(server, { maxRetryDelayMs: 2 }).call("GET", "/me");
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("exhausts retries on a persistent 503 and reports the status", async () => {
    await withServer(
      () => textResponse("unavailable", 503),
      async (server) => {
        let caught: unknown;
        try {
          await chaosClient(server, { maxRetries: 2, maxRetryDelayMs: 2 }).call("GET", "/me");
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(ManagementApiError);
        expect((caught as ManagementApiError).status).toBe(503);
        expect(server.calls).toHaveLength(3);
      }
    );
  });

  test("does not retry a 500 or a 404", async () => {
    await withServer(
      (_request, index) => (index === 0 ? textResponse("boom", 500) : textResponse("gone", 404)),
      async (server) => {
        const client = chaosClient(server, { maxRetryDelayMs: 2 });
        await expect(client.call("GET", "/me")).rejects.toBeInstanceOf(ManagementApiError);
        await expect(client.call("GET", "/me")).rejects.toBeInstanceOf(ManagementApiError);
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("follows a changing sequence of failures before recovering", async () => {
    const script = [429, 502, 504];
    await withServer(
      (_request, index) => {
        const status = script[index];
        if (status === undefined) return jsonResponse({ ok: "finally" });
        return textResponse(`failure ${status}`, status, { "Retry-After": "0" });
      },
      async (server) => {
        const res = await chaosClient(server, { maxRetries: 3, maxRetryDelayMs: 2 }).call<Record<string, unknown>>(
          "GET",
          "/me"
        );
        expect(res["ok"]).toBe("finally");
        expect(server.calls).toHaveLength(4);
      }
    );
  });

  test("re-sends the request body and query on every retry", async () => {
    await withServer(
      (_request, index) =>
        index < 2 ? textResponse("unavailable", 503, { "Retry-After": "0" }) : jsonResponse({ id: "STORE1" }),
      async (server) => {
        await chaosClient(server, { maxRetries: 2, maxRetryDelayMs: 2 }).call("POST", "/merchants/{merchantId}/stores", {
          pathParams: { merchantId: "M1" },
          query: { pageSize: 5 },
          body: { reference: "Store-1" },
        });
        expect(server.calls).toHaveLength(3);
        for (const call of server.calls) {
          expect(call.method).toBe("POST");
          expect(call.path).toBe("/v3/merchants/M1/stores");
          expect(call.query).toBe("?pageSize=5");
          expect(call.body).toBe('{"reference":"Store-1"}');
        }
      }
    );
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    await withServer(
      () => "hang",
      async (server) => {
        const started = performance.now();
        const client = chaosClient(server, { timeoutMs: 20, maxRetries: 0 });
        await expect(client.call("GET", "/me")).rejects.toThrow();
        expect(performance.now() - started).toBeLessThan(1000);
        expect(server.calls).toHaveLength(1);
      }
    );
  });

  test("retries a timeout when retries are allowed", async () => {
    await withServer(
      () => "hang",
      async (server) => {
        const client = chaosClient(server, { timeoutMs: 20, maxRetries: 1, maxRetryDelayMs: 2 });
        await expect(client.call("GET", "/me")).rejects.toThrow();
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("stops retrying as soon as the caller aborts", async () => {
    await withServer(
      () => textResponse("unavailable", 503, { "Retry-After": "5" }),
      async (server) => {
        const controller = new AbortController();
        const client = chaosClient(server, { maxRetries: 5 });
        const pending = client.call("GET", "/me", { signal: controller.signal });
        setTimeout(() => controller.abort(), 5);
        await expect(pending).rejects.toThrow();
        expect(server.calls.length).toBeLessThan(3);
      }
    );
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    await withServer(
      () => jsonResponse({ ok: true }),
      async (server) => {
        const controller = new AbortController();
        controller.abort();
        await expect(chaosClient(server).call("GET", "/me", { signal: controller.signal })).rejects.toThrow();
      }
    );
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns raw text when a 200 carries malformed JSON", async () => {
    await withServer(
      () => textResponse("{ this is not json", 200),
      async (server) => {
        const res = await chaosClient(server).call<string>("GET", "/me");
        expect(res).toBe("{ this is not json");
      }
    );
  });

  test("returns undefined for an empty 204 response", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const res = await chaosClient(server).call("DELETE", "/me/allowedOrigins/{originId}", {
          pathParams: { originId: "O1" },
        });
        expect(res).toBeUndefined();
        expect(server.calls[0]?.method).toBe("DELETE");
      }
    );
  });

  test("returns undefined for a 200 with an empty body", async () => {
    await withServer(
      () => new Response("", { status: 200 }),
      async (server) => {
        expect(await chaosClient(server).call("GET", "/me")).toBeUndefined();
      }
    );
  });

  test("keeps the raw error text when an error body is not JSON", async () => {
    await withServer(
      () => textResponse("<html>gateway error</html>", 400),
      async (server) => {
        let caught: unknown;
        try {
          await chaosClient(server).call("GET", "/me");
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(ManagementApiError);
        expect((caught as ManagementApiError).body).toBe("<html>gateway error</html>");
      }
    );
  });

  test("parses a truncated JSON error body as text instead of throwing a syntax error", async () => {
    await withServer(
      () => textResponse('{"message": "denied"', 403),
      async (server) => {
        let caught: unknown;
        try {
          await chaosClient(server).call("GET", "/me");
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(ManagementApiError);
        expect((caught as ManagementApiError).status).toBe(403);
        expect(typeof (caught as ManagementApiError).body).toBe("string");
      }
    );
  });
});

describe("chaos: concurrent load", () => {
  test("every concurrent caller recovers from a burst of 429 responses", async () => {
    await withServer(
      (_request, index) =>
        index < 3 ? textResponse("slow down", 429, { "Retry-After": "0" }) : jsonResponse({ ok: true }),
      async (server) => {
        const client = chaosClient(server, { maxRetries: 5, maxRetryDelayMs: 2 });
        const results = await Promise.all([
          client.call("GET", "/me"),
          client.call("GET", "/me"),
          client.call("GET", "/me"),
          client.call("GET", "/me"),
        ]);
        expect(results).toHaveLength(4);
        expect(server.calls.length).toBeGreaterThanOrEqual(4);
      }
    );
  });

  test("MCP handlers inherit the retry policy of the client they are given", async () => {
    await withServer(
      (_request, index) =>
        index === 0 ? textResponse("slow down", 429, { "Retry-After": "0" }) : jsonResponse({ id: "COM1" }),
      async (server) => {
        const res = await callTool("get-companies-companyId", { companyId: "COM1" }, chaosClient(server));
        expect((res as Record<string, unknown>)["id"]).toBe("COM1");
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("MCP handlers return undefined for an empty 204 response", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const res = await callTool(
          "delete-companies-companyId-webhooks-webhookId",
          { companyId: "COM1", webhookId: "WH1" },
          chaosClient(server)
        );
        expect(res).toBeUndefined();
        expect(server.calls[0]?.path).toBe("/v3/companies/COM1/webhooks/WH1");
      }
    );
  });
});
