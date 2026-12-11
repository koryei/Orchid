import { describe, expect, test } from "bun:test";
import { CodeCatalystApiError, CodeCatalystClient, type JsonObject } from "../src/client";
import { callTool } from "../src/mcp";
import {
  chaosServer,
  delay,
  emptyResponse,
  jsonResponse,
  malformedJson,
  rateLimited,
  textResponse,
  truncatedStream,
} from "./chaos-server";

const SPACE = "my-space";
const PROJECT = "my-project";

describe("chaos: 429 rate limits and Retry-After backoff", () => {
  test("retries a 429 carrying Retry-After and then succeeds", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1 ? rateLimited("0.01") : jsonResponse({ identity: "user-1" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 2 });

    const res = await client.verifySession();

    expect(res.identity).toBe("user-1");
    expect(server.requests).toHaveLength(2);
  });

  test("waits for the Retry-After delay before the next attempt", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1 ? rateLimited("0.05") : jsonResponse({ identity: "user-1" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    const started = performance.now();
    await client.verifySession();
    const elapsed = performance.now() - started;

    expect(elapsed).toBeGreaterThanOrEqual(40);
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to linear backoff when Retry-After is missing", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1 ? rateLimited(null) : jsonResponse({ identity: "user-1" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    const res = await client.verifySession();

    expect(res.identity).toBe("user-1");
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to linear backoff when Retry-After is an HTTP date", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1
        ? rateLimited("Wed, 21 Oct 2015 07:28:00 GMT")
        : jsonResponse({ identity: "user-1" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    await expect(client.verifySession()).resolves.toEqual({ identity: "user-1" });
    expect(server.requests).toHaveLength(2);
  });

  test("surfaces the 429 as an API error once retries are exhausted", async () => {
    const server = chaosServer(() => rateLimited("0.01"));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    let caught: unknown;
    try {
      await client.getSpace(SPACE);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CodeCatalystApiError);
    expect((caught as CodeCatalystApiError).status).toBe(429);
    expect((caught as CodeCatalystApiError).body).toBe("slow down");
    expect(server.requests).toHaveLength(2);
  });

  test("keeps the token and body identical across a 429 retry", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1 ? rateLimited("0.01") : jsonResponse({ name: PROJECT }, 201)
    );
    const client = new CodeCatalystClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      tokenProvider: () => "tok-1",
    });

    await client.createProject(SPACE, { displayName: "Proj" });

    const [first, second] = server.requests;
    expect(server.requests).toHaveLength(2);
    expect(first?.authorization).toBe("Bearer tok-1");
    expect(second?.authorization).toBe("Bearer tok-1");
    expect(first?.body).toBe(second?.body);
    expect(first?.method).toBe("PUT");
    expect(second?.method).toBe("PUT");
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1 ? textResponse("bad gateway", 502, "text/plain") : jsonResponse({ https: "git" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    const res = await client.getSourceRepositoryCloneUrls(SPACE, PROJECT, "repo");

    expect(res.https).toBe("git");
    expect(server.requests).toHaveLength(2);
  });

  test("rides through a 503 then 504 outage", async () => {
    const server = chaosServer((_request, sequence) => {
      if (sequence === 1) return textResponse("unavailable", 503, "text/plain");
      if (sequence === 2) return textResponse("gateway timeout", 504, "text/plain");
      return jsonResponse({ name: SPACE });
    });
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 2 });

    const res = await client.getSpace(SPACE);

    expect(res.name).toBe(SPACE);
    expect(server.requests).toHaveLength(3);
  });

  test("surfaces a 504 after the retry budget is spent", async () => {
    const server = chaosServer(() => textResponse("gateway timeout", 504, "text/plain"));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 2 });

    await expect(client.getSpace(SPACE)).rejects.toBeInstanceOf(CodeCatalystApiError);
    expect(server.requests).toHaveLength(3);
  });

  test("does not retry a 500 when maxRetries is zero", async () => {
    const server = chaosServer(() => textResponse("boom", 500, "text/plain"));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    await expect(client.getSpace(SPACE)).rejects.toBeInstanceOf(CodeCatalystApiError);
    expect(server.requests).toHaveLength(1);
  });

  test("does not retry a non-retryable 400", async () => {
    const server = chaosServer(() => jsonResponse({ message: "bad" }, 400));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 2 });

    await expect(client.getSpace(SPACE)).rejects.toBeInstanceOf(CodeCatalystApiError);
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: timeouts", () => {
  test("aborts an attempt that exceeds timeoutMs", async () => {
    const server = chaosServer(() => delay(200).then(() => jsonResponse({ ok: true })));
    const client = new CodeCatalystClient({
      baseUrl: server.baseUrl,
      timeoutMs: 20,
      maxRetries: 0,
    });

    await expect(client.getSpace(SPACE)).rejects.toThrow();
    expect(server.requests).toHaveLength(1);
  });

  test("retries after a timeout and succeeds when the server recovers", async () => {
    const server = chaosServer(async (_request, sequence) => {
      if (sequence === 1) {
        await delay(200);
      }
      return jsonResponse({ identity: "user-1" });
    });
    const client = new CodeCatalystClient({
      baseUrl: server.baseUrl,
      timeoutMs: 20,
      maxRetries: 1,
    });

    const res = await client.verifySession();

    expect(res.identity).toBe("user-1");
    expect(server.requests.length).toBeGreaterThanOrEqual(2);
  });

  test("stays usable after a timed-out request", async () => {
    const server = chaosServer(async (_request, sequence) => {
      if (sequence === 1) {
        await delay(200);
      }
      return jsonResponse({ name: SPACE });
    });
    const client = new CodeCatalystClient({
      baseUrl: server.baseUrl,
      timeoutMs: 20,
      maxRetries: 0,
    });

    await expect(client.getSpace(SPACE)).rejects.toThrow();
    await expect(client.getSpace(SPACE)).resolves.toEqual({ name: SPACE });
  });
});

describe("chaos: malformed, empty and truncated bodies", () => {
  test("returns the raw text when a 200 body is malformed JSON", async () => {
    const server = chaosServer(() => malformedJson());
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    const res = await client.listSpaces();

    expect(res as unknown).toBe('{"items": [1, 2');
  });

  test("returns undefined for an empty 204 response", async () => {
    const server = chaosServer(() => emptyResponse(204));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    const res = await client.deleteSpace(SPACE);

    expect(res).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("keeps the raw error text in the API error body", async () => {
    const server = chaosServer(() => textResponse("<html>denied</html>", 403, "text/html"));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getSpace(SPACE);
    } catch (error) {
      caught = error;
    }

    expect((caught as CodeCatalystApiError).status).toBe(403);
    expect((caught as CodeCatalystApiError).body).toBe("<html>denied</html>");
  });

  test("retries a truncated response stream and then succeeds", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1 ? truncatedStream() : jsonResponse({ items: [], nextToken: "n1" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    const res = await client.listSpaces();

    expect(res.nextToken).toBe("n1");
    expect(server.requests).toHaveLength(2);
  });

  test("propagates a truncated stream once retries are exhausted", async () => {
    const server = chaosServer(() => truncatedStream());
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    await expect(client.listSpaces()).rejects.toThrow(/reset/i);
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: stateful sequences and MCP dispatch", () => {
  test("walks a mixed failure sequence in order", async () => {
    const server = chaosServer((_request, sequence) => {
      if (sequence === 1) return textResponse("busy", 503, "text/plain");
      if (sequence === 2) return textResponse("bad gateway", 502, "text/plain");
      if (sequence === 3) return rateLimited("0.01");
      return jsonResponse({ name: SPACE, regionName: "us-west-2" });
    });
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 3 });

    const res = await client.getSpace(SPACE);

    expect(res.regionName).toBe("us-west-2");
    expect(server.requests).toHaveLength(4);
  });

  test("preserves query parameters across a retry", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1
        ? textResponse("bad gateway", 502, "text/plain")
        : jsonResponse({ userName: "ada" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    const res = await client.getUserDetails({ userName: "ada" });

    expect(res.userName).toBe("ada");
    expect(server.requests[0]?.search).toBe("?userName=ada");
    expect(server.requests[1]?.search).toBe("?userName=ada");
  });

  test("MCP tool dispatch survives a 429 retry", async () => {
    const server = chaosServer((_request, sequence) =>
      sequence === 1 ? rateLimited("0.01") : jsonResponse({ identity: "user-1" })
    );
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    const res = await callTool("VerifySession", {}, client);

    expect((res as JsonObject).identity).toBe("user-1");
    expect(server.requests).toHaveLength(2);
    expect(server.requests[0]?.path).toBe("/session");
  });

  test("MCP tool dispatch surfaces a permanent outage as an API error", async () => {
    const server = chaosServer(() => textResponse("unavailable", 503, "text/plain"));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 0 });

    await expect(callTool("GetSpace", { name: SPACE }, client)).rejects.toBeInstanceOf(
      CodeCatalystApiError
    );
    expect(server.requests).toHaveLength(1);
  });

  test("sends the configured content type to the mock server", async () => {
    const server = chaosServer(() => jsonResponse({ name: SPACE }));
    const client = new CodeCatalystClient({ baseUrl: server.baseUrl });

    await client.updateSpace(SPACE, { description: "d" });

    expect(server.requests[0]?.contentType).toBe("application/json");
    expect(server.requests[0]?.method).toBe("PATCH");
  });
});
