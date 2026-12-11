import { describe, expect, test } from "bun:test";
import { InspectorApiError, InspectorClient, type JsonObject } from "../src/client";
import { DeadlineError, backoffDelay, normalizeRetryAfter, parseRetryAfter } from "../src/resilience";
import { createChaosClient } from "../src/transport";
import {
  emptyResponse,
  jsonResponse,
  startMock,
  textResponse,
  type MockServer,
  type MockStep,
} from "./support/mock-server";

const RUN_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc/template/0-def/run/0-ghi";
const TARGET_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc";

async function withMock<T>(steps: MockStep[], run: (server: MockServer) => Promise<T>): Promise<T> {
  const server = startMock(steps);
  try {
    return await run(server);
  } finally {
    server.stop();
  }
}

function clientFor(server: MockServer, maxRetries = 2): InspectorClient {
  return new InspectorClient({ baseUrl: server.baseUrl, maxRetries });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After retries and then succeeds", async () => {
    await withMock(
      [
        () => textResponse("slow down", 429, { "Retry-After": "0" }),
        () => jsonResponse({ assessmentRunArn: RUN_ARN }),
      ],
      async (server) => {
        const res = await clientFor(server).startAssessmentRun({ assessmentTemplateArn: TARGET_ARN });
        expect(res.assessmentRunArn).toBe(RUN_ARN);
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("survives a 502 -> 503 -> 504 outage sequence", async () => {
    await withMock(
      [
        () => textResponse("bad gateway", 502),
        () => textResponse("unavailable", 503),
        () => textResponse("gateway timeout", 504),
        () => jsonResponse({ tags: [{ key: "team", value: "sec" }] }),
      ],
      async (server) => {
        const res = await clientFor(server, 3).listTagsForResource({ resourceArn: TARGET_ARN });
        expect(res.tags).toHaveLength(1);
        expect(server.calls).toHaveLength(4);
      }
    );
  });

  test("500 is retried as a transient failure", async () => {
    await withMock(
      [() => textResponse("boom", 500), () => jsonResponse({ valid: true })],
      async (server) => {
        const res = await clientFor(server, 1).describeCrossAccountAccessRole();
        expect(res.valid).toBe(true);
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("exhausted 503 retries surface an InspectorApiError with the status", async () => {
    await withMock(
      [() => textResponse("unavailable", 503)],
      async (server) => {
        let caught: unknown;
        try {
          await clientFor(server, 1).describeCrossAccountAccessRole();
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(InspectorApiError);
        expect((caught as InspectorApiError).status).toBe(503);
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("a 400 is terminal and never retried", async () => {
    await withMock(
      [() => jsonResponse({ __type: "InvalidInputException", message: "bad arn" }, 400)],
      async (server) => {
        let caught: unknown;
        try {
          await clientFor(server, 3).describeFindings({ findingArns: ["nope"] });
        } catch (error) {
          caught = error;
        }
        expect((caught as InspectorApiError).status).toBe(400);
        expect(server.calls).toHaveLength(1);
      }
    );
  });

  test("the request body and target header are identical on every attempt", async () => {
    await withMock(
      [() => textResponse("unavailable", 503), () => jsonResponse({ assessmentRunArn: RUN_ARN })],
      async (server) => {
        await clientFor(server, 1).stopAssessmentRun({
          assessmentRunArn: RUN_ARN,
          stopAction: "SKIP_EVALUATION",
        });
        expect(server.calls).toHaveLength(2);
        const first = server.calls[0];
        const second = server.calls[1];
        expect(first?.body).toBe(second?.body);
        expect(first?.target).toBe("InspectorService.StopAssessmentRun");
        expect(second?.target).toBe("InspectorService.StopAssessmentRun");
        const sent = JSON.parse(first?.body ?? "{}") as JsonObject;
        expect(sent.stopAction).toBe("SKIP_EVALUATION");
      }
    );
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("a truncated JSON body is returned verbatim instead of throwing", async () => {
    await withMock(
      [() => textResponse('{"roleArn": "arn:aws:iam::1:role/x", "valid": tr', 200)],
      async (server) => {
        const res = await clientFor(server).describeCrossAccountAccessRole();
        expect(typeof res).toBe("string");
        expect(res as unknown as string).toContain("roleArn");
      }
    );
  });

  test("an empty 204 resolves to undefined", async () => {
    await withMock(
      [() => emptyResponse(204)],
      async (server) => {
        const res = await clientFor(server).deleteAssessmentTarget({
          assessmentTargetArn: TARGET_ARN,
        });
        expect(res).toBeUndefined();
      }
    );
  });

  test("an empty 200 body resolves to undefined", async () => {
    await withMock(
      [() => new Response(null, { status: 200 })],
      async (server) => {
        const res = await clientFor(server).setTagsForResource({ resourceArn: TARGET_ARN });
        expect(res).toBeUndefined();
      }
    );
  });
});

describe("chaos: deadlines and aborts", () => {
  test("a hung request is rejected by the deadline race", async () => {
    const stuck = (): Promise<Response> => new Promise<Response>(() => {});
    const { client } = createChaosClient({
      fetch: stuck as unknown as typeof globalThis.fetch,
      timeoutMs: 20,
      maxRetries: 0,
    });
    await expect(client.describeCrossAccountAccessRole()).rejects.toBeInstanceOf(DeadlineError);
  });

  test("a pre-aborted signal short-circuits before touching the network", async () => {
    let touched = 0;
    const baseFetch = (): Promise<Response> => {
      touched += 1;
      return Promise.resolve(jsonResponse({}));
    };
    const { client } = createChaosClient({
      fetch: baseFetch as unknown as typeof globalThis.fetch,
    });
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.describeCrossAccountAccessRole({ signal: controller.signal })
    ).rejects.toThrow(/aborted/i);
    expect(touched).toBe(0);
  });
});

describe("chaos: retry-after parsing", () => {
  test("parses delta-seconds", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("-5")).toBeNull();
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("   ")).toBeNull();
  });

  test("parses HTTP-date values relative to now", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", now)).toBe(3000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:00 GMT", now)).toBe(0);
    expect(parseRetryAfter("not-a-date", now)).toBeNull();
  });

  test("normalizeRetryAfter rewrites an HTTP-date into seconds", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    const response = new Response("slow", {
      status: 429,
      headers: { "Retry-After": "Mon, 01 Jan 2024 00:00:04 GMT" },
    });
    expect(normalizeRetryAfter(response, now).headers.get("Retry-After")).toBe("4");
  });

  test("normalizeRetryAfter leaves numeric and absent headers untouched", () => {
    const numeric = new Response("slow", { status: 429, headers: { "Retry-After": "7" } });
    expect(normalizeRetryAfter(numeric).headers.get("Retry-After")).toBe("7");
    const absent = new Response("slow", { status: 429 });
    expect(normalizeRetryAfter(absent).headers.get("Retry-After")).toBeNull();
  });

  test("backoffDelay grows, honours hints, and stays capped", () => {
    const noJitter = (): number => 1;
    expect(backoffDelay(0, 100, null, 2000, noJitter)).toBe(100);
    expect(backoffDelay(1, 100, null, 2000, noJitter)).toBe(200);
    expect(backoffDelay(9, 100, null, 2000, noJitter)).toBe(2000);
    expect(backoffDelay(0, 100, 500, 2000, noJitter)).toBe(500);
    expect(backoffDelay(0, 100, 0, 2000, noJitter)).toBe(0);
  });
});
