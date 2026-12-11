import { afterEach, describe, expect, test } from "bun:test";
import {
  CloudFrontApiError,
  CloudFrontClient,
  type CloudFrontClientConfig,
  type JsonObject,
} from "../../src/client";
import {
  hang,
  jsonResponse,
  startMockServer,
  textResponse,
  type MockResponder,
  type MockServer,
} from "./mock-server";

const servers: MockServer[] = [];

function serve(responder: MockResponder): MockServer {
  const server = startMockServer(responder);
  servers.push(server);
  return server;
}

function clientFor(server: MockServer, extra: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient({ baseUrl: server.url, maxRetries: 2, ...extra });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("chaos: 429 rate limiting and Retry-After", () => {
  test("retries a 429 carrying Retry-After and then succeeds", async () => {
    const server = serve((_request, index) =>
      index === 0
        ? textResponse("slow down", 429, { "Retry-After": "0" })
        : jsonResponse({ Distribution: { Id: "D1" } })
    );
    const client = clientFor(server);

    const result = await client.getDistribution({ Id: "D1" });

    expect((result.Distribution as JsonObject).Id).toBe("D1");
    expect(server.requests).toHaveLength(2);
    expect(server.requests[0]?.path).toBe("/2019-03-26/distribution/D1");
    expect(server.requests[1]?.path).toBe("/2019-03-26/distribution/D1");
  });

  test("survives two consecutive 429 responses inside the retry budget", async () => {
    const server = serve((_request, index) =>
      index < 2 ? textResponse("throttled", 429, { "Retry-After": "0" }) : jsonResponse({ ok: true })
    );
    const client = clientFor(server, { maxRetries: 2 });

    const result = await client.listDistributions();

    expect((result as JsonObject).ok).toBe(true);
    expect(server.requests).toHaveLength(3);
  });

  test("raises CloudFrontApiError with the 429 body once retries are exhausted", async () => {
    const server = serve(() =>
      jsonResponse({ message: "rate exceeded" }, 429, { "Retry-After": "0" })
    );
    const client = clientFor(server, { maxRetries: 1 });

    let caught: unknown;
    try {
      await client.getPublicKey({ Id: "K1" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    expect((caught as CloudFrontApiError).status).toBe(429);
    expect(((caught as CloudFrontApiError).body as JsonObject).message).toBe("rate exceeded");
    expect((caught as CloudFrontApiError).operationId).toBe("GetPublicKey2019_03_26");
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to plain backoff when Retry-After is not a number", async () => {
    const server = serve((_request, index) =>
      index === 0
        ? textResponse("throttled", 429, { "Retry-After": "soon" })
        : jsonResponse({ ok: true })
    );
    const client = clientFor(server, { maxRetries: 1 });

    const result = await client.getStreamingDistribution({ Id: "S1" });

    expect((result as JsonObject).ok).toBe(true);
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const server = serve((_request, index) =>
      index === 0 ? textResponse("bad gateway", 502) : jsonResponse({ PublicKey: { Id: "K1" } })
    );
    const client = clientFor(server);

    const result = await client.getPublicKey({ Id: "K1" });

    expect((result.PublicKey as JsonObject).Id).toBe("K1");
    expect(server.requests).toHaveLength(2);
  });

  test("retries a 503 and then succeeds", async () => {
    const server = serve((_request, index) =>
      index === 0 ? textResponse("unavailable", 503) : jsonResponse({ ok: true })
    );
    const client = clientFor(server);

    await client.getFieldLevelEncryption({ Id: "F1" });

    expect(server.requests).toHaveLength(2);
  });

  test("retries a 504 and then succeeds", async () => {
    const server = serve((_request, index) =>
      index === 0 ? textResponse("gateway timeout", 504) : jsonResponse({ ok: true })
    );
    const client = clientFor(server);

    await client.getDistributionConfig({ Id: "D1" });

    expect(server.requests).toHaveLength(2);
  });

  test("rides out a mixed 502/503/504 outage window", async () => {
    const statuses = [502, 503, 504];
    const server = serve((_request, index) => {
      const status = statuses[index];
      return status === undefined ? jsonResponse({ ok: true }) : textResponse("outage", status);
    });
    const client = clientFor(server, { maxRetries: 3 });

    const result = await client.getInvalidation({ DistributionId: "D1", Id: "I1" });

    expect((result as JsonObject).ok).toBe(true);
    expect(server.requests).toHaveLength(4);
  });

  test("stops retrying a persistent 503 after maxRetries", async () => {
    const server = serve(() => textResponse("unavailable", 503));
    const client = clientFor(server, { maxRetries: 2 });

    await expect(client.getDistribution({ Id: "D1" })).rejects.toBeInstanceOf(CloudFrontApiError);
    expect(server.requests).toHaveLength(3);
  });

  test("does not retry a terminal 404", async () => {
    const server = serve(() => jsonResponse({ message: "missing" }, 404));
    const client = clientFor(server, { maxRetries: 3 });

    await expect(client.getDistribution({ Id: "nope" })).rejects.toBeInstanceOf(CloudFrontApiError);
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request on the configured timeout", async () => {
    const server = serve(() => hang());
    const client = clientFor(server, { timeoutMs: 25, maxRetries: 0 });

    const started = Date.now();
    await expect(client.getDistribution({ Id: "D1" })).rejects.toThrow(
      /GetDistribution2019_03_26/
    );
    expect(Date.now() - started).toBeLessThan(2000);
    expect(server.requests).toHaveLength(1);
  });

  test("retries after a timeout when the next attempt answers", async () => {
    const server = serve((_request, index) =>
      index === 0 ? hang() : jsonResponse({ Distribution: { Id: "D1" } })
    );
    const client = clientFor(server, { timeoutMs: 25, maxRetries: 1 });

    const result = await client.getDistribution({ Id: "D1" });

    expect((result.Distribution as JsonObject).Id).toBe("D1");
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns the raw text when a 200 body is not valid JSON", async () => {
    const server = serve(() => textResponse("{not json", 200));
    const client = clientFor(server);

    const result = await client.getDistribution({ Id: "D1" });

    expect(result as unknown as string).toBe("{not json");
  });

  test("keeps a malformed error body as text on the error object", async () => {
    const server = serve(() => textResponse("<html>bad request</html>", 400));
    const client = clientFor(server);

    let caught: unknown;
    try {
      await client.getDistribution({ Id: "D1" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    expect((caught as CloudFrontApiError).body as unknown as string).toBe(
      "<html>bad request</html>"
    );
  });

  test("returns undefined for an empty 204 response", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const client = clientFor(server);

    const result = await client.deleteDistribution({ Id: "D1", "If-Match": "etag" });

    expect(result).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("returns undefined for a 200 with an empty body", async () => {
    const server = serve(() => new Response("", { status: 200 }));
    const client = clientFor(server);

    const result = await client.getDistribution({ Id: "D1" });

    expect(result).toBeUndefined();
  });

  test("refuses a response body larger than maxBodyBytes", async () => {
    const server = serve(() => textResponse("x".repeat(256), 200));
    const client = clientFor(server, { maxBodyBytes: 32, maxRetries: 0 });

    await expect(client.getDistribution({ Id: "D1" })).rejects.toThrow(/exceeds 32 bytes/);
  });
});

describe("chaos: retries stay faithful to the original request", () => {
  test("replays a POST body and method unchanged after a 429", async () => {
    const server = serve((_request, index) =>
      index === 0
        ? textResponse("throttled", 429, { "Retry-After": "0" })
        : jsonResponse({ Distribution: { Id: "D1" } })
    );
    const client = clientFor(server);

    await client.createDistribution({ DistributionConfig: { Enabled: true } });

    expect(server.requests).toHaveLength(2);
    const [first, second] = server.requests;
    expect(first?.method).toBe("POST");
    expect(second?.method).toBe("POST");
    expect(second?.body).toBe(first?.body);
    expect(JSON.parse(second?.body ?? "{}")).toEqual({ DistributionConfig: { Enabled: true } });
  });

  test("keeps If-Match and Content-Type on every retry", async () => {
    const server = serve((_request, index) =>
      index === 0 ? textResponse("unavailable", 503) : jsonResponse({ Distribution: { Id: "D1" } })
    );
    const client = clientFor(server);

    await client.updateDistribution({ Id: "D1", "If-Match": "E2QWRUHAPOMQZL" }, { Comment: "c" });

    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.method).toBe("PUT");
      expect(request.headers.get("If-Match")).toBe("E2QWRUHAPOMQZL");
      expect(request.headers.get("Content-Type")).toBe("application/json");
    }
  });
});
