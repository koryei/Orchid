import { describe, expect, test } from "bun:test";
import { ApiError, LookoutVisionClient, type FetchLike } from "../src/client";
import { retryAfterMs } from "../src/http";
import { hang, jsonResponse, withServer } from "./mock-server";

const project = { projectName: "edge-project" };
const modelRef = { projectName: "edge-project", modelVersion: "1" };

function clientFor(url: string, options: Partial<ConstructorParameters<typeof LookoutVisionClient>[0]> = {}) {
  return new LookoutVisionClient({ baseUrl: url, baseDelayMs: 1, maxRetries: 2, ...options });
}

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After is retried once and then succeeds", async () => {
    await withServer(
      (_request, call) =>
        call === 1
          ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0.02" })
          : jsonResponse({ Projects: [{ ProjectName: "edge-project" }] }),
      async (server) => {
        const client = clientFor(server.url);
        const result = await client.listProjects();
        expect(result.Projects?.[0]?.ProjectName).toBe("edge-project");
        expect(server.calls).toHaveLength(2);
        expect(server.calls[0]?.path).toBe("/2020-11-20/projects");
      }
    );
  });

  test("exhausted 429 retries surface an ApiError with the upstream status", async () => {
    await withServer(
      () => jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" }),
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 1 });
        const error = await client.listProjects().catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
          expect(error.body).toEqual({ message: "throttled" });
        }
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("502 and 503 outages are retried until the API recovers", async () => {
    await withServer(
      (_request, call) => {
        if (call === 1) return jsonResponse({ message: "bad gateway" }, 502);
        if (call === 2) return jsonResponse({ message: "unavailable" }, 503);
        return jsonResponse({ ProjectDescription: { ProjectName: "edge-project" } });
      },
      async (server) => {
        const client = clientFor(server.url);
        const result = await client.describeProject(project);
        expect(result.ProjectDescription?.ProjectName).toBe("edge-project");
        expect(server.calls).toHaveLength(3);
      }
    );
  });

  test("persistent 504 gateway timeouts are bounded by maxRetries", async () => {
    await withServer(
      () => jsonResponse({ message: "gateway timeout" }, 504),
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 2 });
        const error = await client.describeModel(modelRef).catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(504);
        }
        expect(server.calls).toHaveLength(3);
      }
    );
  });

  test("500 is retried and recovers on the second attempt", async () => {
    await withServer(
      (_request, call) =>
        call === 1 ? jsonResponse({ message: "boom" }, 500) : jsonResponse({ Models: [] }),
      async (server) => {
        const client = clientFor(server.url);
        await expect(client.listModels(project)).resolves.toEqual({ Models: [] });
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("non retryable 400 is surfaced immediately", async () => {
    await withServer(
      () => jsonResponse({ message: "bad request" }, 400),
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 3 });
        const error = await client.createProject({ ProjectName: "edge-project" }).catch(
          (caught: unknown) => caught
        );
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(400);
        }
        expect(server.calls).toHaveLength(1);
      }
    );
  });

  test("network failures are retried before the call succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("connection reset");
      }
      return jsonResponse({ Tags: [{ Key: "env", Value: "prod" }] });
    };
    const client = new LookoutVisionClient({ fetch: flaky, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listTagsForResource({ resourceArn: "arn:aws:lookoutvision:::m/1" });
    expect(result.Tags?.[0]?.Key).toBe("env");
    expect(attempts).toBe(2);
  });

  test("exhausted network failures throw a redacted Error", async () => {
    const failing: FetchLike = async () => {
      throw new TypeError("socket hang up");
    };
    const client = new LookoutVisionClient({ fetch: failing, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProjects().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    expect(String((error as Error).message)).toContain("socket hang up");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout cancels a hung request", async () => {
    await withServer(hang, async (server) => {
      const client = clientFor(server.url, { timeoutMs: 25, maxRetries: 0 });
      const started = Date.now();
      const error = await client.listProjects().catch((caught: unknown) => caught);
      expect(error instanceof Error).toBe(true);
      expect(Date.now() - started).toBeLessThan(2_000);
      expect(server.calls).toHaveLength(1);
    });
  });

  test("a caller signal aborts an in-flight request", async () => {
    await withServer(hang, async (server) => {
      const controller = new AbortController();
      const client = clientFor(server.url, { timeoutMs: 5_000, maxRetries: 0 });
      const pending = client.listProjects({}, { signal: controller.signal });
      setTimeout(() => controller.abort(), 10);
      const error = await pending.catch((caught: unknown) => caught);
      expect(error instanceof Error).toBe(true);
      expect(server.calls).toHaveLength(1);
    });
  });

  test("timeout does not fire once the response arrived", async () => {
    await withServer(
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return jsonResponse({ Projects: [] });
      },
      async (server) => {
        const client = clientFor(server.url, { timeoutMs: 2_000, maxRetries: 0 });
        await expect(client.listProjects()).resolves.toEqual({ Projects: [] });
      }
    );
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on 200 is returned as raw text instead of throwing", async () => {
    await withServer(
      () => new Response('{"Projects": [', { status: 200, headers: { "Content-Type": "application/json" } }),
      async (server) => {
        const client = clientFor(server.url);
        const result = await client.request<string>("ListProjects");
        expect(result).toBe('{"Projects": [');
      }
    );
  });

  test("malformed JSON on an error keeps the raw text in ApiError.body", async () => {
    await withServer(
      () => new Response("<html>bad gateway</html>", { status: 502 }),
      async (server) => {
        const client = clientFor(server.url, { maxRetries: 0 });
        const error = await client.listProjects().catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(502);
          expect(error.body).toBe("<html>bad gateway</html>");
        }
      }
    );
  });

  test("empty 204 responses resolve to an empty object", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const client = clientFor(server.url);
        await expect(
          client.deleteDataset({ projectName: "edge-project", datasetType: "train" })
        ).resolves.toEqual({});
        await expect(
          client.untagResource({ resourceArn: "arn:aws:lookoutvision:::m/1" }, ["env"])
        ).resolves.toEqual({});
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("truncated JSON stream body is surfaced verbatim", async () => {
    await withServer(
      () => new Response('{"NextToken":"abc', { status: 200 }),
      async (server) => {
        const client = clientFor(server.url);
        const raw = await client.request<string>("ListProjects");
        expect(raw).toBe('{"NextToken":"abc');
      }
    );
  });
});

describe("chaos: Retry-After parsing", () => {
  test("delta-seconds, HTTP dates and garbage values", () => {
    expect(retryAfterMs(null)).toBe(0);
    expect(retryAfterMs("")).toBe(0);
    expect(retryAfterMs("2")).toBe(2000);
    expect(retryAfterMs("-5")).toBe(0);
    expect(retryAfterMs("not-a-date")).toBe(0);
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(retryAfterMs("Mon, 01 Jan 2024 00:00:03 GMT", now)).toBe(3000);
    expect(retryAfterMs("Mon, 01 Jan 2024 00:00:00 GMT", now)).toBe(0);
  });
});
