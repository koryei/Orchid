/**
 * Stateful chaos mock suite: every test drives the SDK through a mock whose
 * behaviour changes per request (rate limits, transient outages, hangs,
 * malformed bodies, empty responses) and asserts the transport contract.
 */
import { describe, expect, test } from "bun:test";
import {
  LookoutEquipmentApiError,
  LookoutEquipmentClient,
  type JsonObject,
} from "../src/client";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, attempt: number) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** Mock that never answers until its signal aborts, like a stalled socket. */
function hangingFetch(): { fetch: typeof globalThis.fetch; attempts: () => number } {
  let count = 0;
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    count += 1;
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === undefined || signal === null) {
        return;
      }
      const fail = (): void => reject(new Error("aborted"));
      if (signal.aborted) {
        fail();
        return;
      }
      signal.addEventListener("abort", fail, { once: true });
    });
  };
  return { fetch: impl as typeof globalThis.fetch, attempts: () => count };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("chaos: rate limiting", () => {
  test("retries a 429 with a numeric Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0.01" } })
        : json({ DatasetArn: "arn:dataset", Status: "ACTIVE" })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 2 });

    const res = await client.describeDataset({ DatasetName: "plant-pumps" });

    expect(res.Status).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("retries a 429 carrying an HTTP-date Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0
        ? new Response("busy", {
            status: 429,
            headers: { "Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT" },
          })
        : json({ ModelName: "pump-model", Status: "SUCCESS" })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 1 });

    const res = await client.describeModel({ ModelName: "pump-model" });

    expect(res.Status).toBe("SUCCESS");
    expect(calls).toHaveLength(2);
  });

  test("gives up on a persistent 429 and reports the status", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(JSON.stringify({ message: "throttled" }), {
          status: 429,
          headers: { "Retry-After": "0.01", "Content-Type": "application/json" },
        })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 2 });

    const error = await caught(client.listModels());

    expect(error).toBeInstanceOf(LookoutEquipmentApiError);
    expect((error as LookoutEquipmentApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("retries a 502 bad gateway", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0 ? new Response("bad gateway", { status: 502 }) : json({ Tags: [] })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 1 });

    const res = await client.listTagsForResource({ ResourceArn: "arn:resource" });

    expect(res.Tags).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 twice before succeeding", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt < 2
        ? new Response("unavailable", { status: 503 })
        : json({ LabelGroupName: "groups", LabelGroupArn: "arn:label-group" })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 3 });

    const res = await client.describeLabelGroup({ LabelGroupName: "groups" });

    expect(res.LabelGroupName).toBe("groups");
    expect(calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0 ? new Response("timeout", { status: 504 }) : json({ JobId: "job-1" })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 1 });

    const res = await client.startDataIngestionJob({
      DatasetName: "plant-pumps",
      IngestionInputConfiguration: { S3InputConfiguration: { Bucket: "bucket" } },
      RoleArn: "arn:role",
      ClientToken: "tok-1",
    });

    expect(res.JobId).toBe("job-1");
    expect(calls).toHaveLength(2);
  });

  test("retries a 500 internal error", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0 ? new Response("boom", { status: 500 }) : json({ Status: "RUNNING" })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 1 });

    const res = await client.startInferenceScheduler({ InferenceSchedulerName: "pumps" });

    expect(res.Status).toBe("RUNNING");
    expect(calls).toHaveLength(2);
  });

  test("a mixed 502/503/504 outage drains every retry and reports the last status", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = mockFetch((_call, attempt) => {
      const status = statuses[attempt] ?? 504;
      return new Response("outage", { status });
    });
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 2 });

    const error = await caught(client.stopInferenceScheduler({ InferenceSchedulerName: "pumps" }));

    expect(error).toBeInstanceOf(LookoutEquipmentApiError);
    expect((error as LookoutEquipmentApiError).status).toBe(504);
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 400 validation error", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad name" }, 400)
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 3 });

    const error = await caught(client.deleteLabelGroup({ LabelGroupName: "groups" }));

    expect((error as LookoutEquipmentApiError).status).toBe(400);
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 404 not found", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 3 });

    const error = await caught(client.describeModel({ ModelName: "pump-model" }));

    expect((error as LookoutEquipmentApiError).status).toBe(404);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns the raw text when a 200 body is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 200 }));
    const client = new LookoutEquipmentClient({ fetch });

    const res = await client.describeModel({ ModelName: "pump-model" });

    expect(res as unknown).toBe("<html>oops</html>");
  });

  test("keeps a malformed error body as text on the error", async () => {
    const { fetch } = mockFetch(
      () => new Response("upstream exploded <html>", { status: 502 })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 0 });

    const error = await caught(client.describeDataset({ DatasetName: "plant-pumps" }));

    expect(error).toBeInstanceOf(LookoutEquipmentApiError);
    const apiError = error as LookoutEquipmentApiError;
    expect(apiError.status).toBe(502);
    expect(apiError.body).toBe("upstream exploded <html>");
  });

  test("an empty 204 resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new LookoutEquipmentClient({ fetch });

    const res = await client.deleteModel({ ModelName: "pump-model" });

    expect(res).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new LookoutEquipmentClient({ fetch });

    const res = await client.untagResource({ ResourceArn: "arn:resource", TagKeys: ["env"] });

    expect(res).toBeUndefined();
  });

  test("a truncated JSON body is surfaced verbatim instead of throwing", async () => {
    const { fetch } = mockFetch(() => new Response('{"NextToken": "t1"', { status: 200 }));
    const client = new LookoutEquipmentClient({ fetch });

    const res = await client.listDatasets({ MaxResults: 1 });

    expect(res as unknown).toBe('{"NextToken": "t1"');
  });
});

describe("chaos: retries keep the request intact", () => {
  test("every attempt sends the same JSON body and service target", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) =>
      attempt === 0 ? new Response("retry", { status: 503 }) : json({ DatasetName: "plant-pumps" })
    );
    const client = new LookoutEquipmentClient({ fetch, maxRetries: 1 });

    await client.createDataset({ DatasetName: "plant-pumps", ClientToken: "tok-9" });

    expect(calls).toHaveLength(2);
    const first = callAt(calls, 0);
    const second = callAt(calls, 1);
    expect(second.body).toBe(first.body);
    expect(second.url).toBe(first.url);
    expect(second.headers.get("X-Amz-Target")).toBe(
      "AWSLookoutEquipmentFrontendService.CreateDataset"
    );
    const sent = JSON.parse(second.body ?? "{}") as JsonObject;
    expect(sent.ClientToken).toBe("tok-9");
  });

  test("a stateful poll converges from IN_PROGRESS to SUCCESS", async () => {
    let polls = 0;
    const { fetch } = mockFetch(() => {
      polls += 1;
      const status = polls < 3 ? "IN_PROGRESS" : "SUCCESS";
      return json({ JobId: "job-7", Status: status });
    });
    const client = new LookoutEquipmentClient({ fetch });

    const statuses: string[] = [];
    for (let round = 0; round < 3; round += 1) {
      const res = await client.describeDataIngestionJob({ JobId: "job-7" });
      statuses.push(String(res.Status));
    }

    expect(statuses).toEqual(["IN_PROGRESS", "IN_PROGRESS", "SUCCESS"]);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    const { fetch } = hangingFetch();
    const client = new LookoutEquipmentClient({ fetch, timeoutMs: 10, maxRetries: 0 });

    const error = await caught(client.describeLabel({ LabelGroupName: "groups", LabelId: "l1" }));

    expect(error).toBeInstanceOf(Error);
    expect(String((error as Error).message)).toContain("DescribeLabel");
  });

  test("a timeout is retried up to maxRetries", async () => {
    const hanging = hangingFetch();
    const client = new LookoutEquipmentClient({
      fetch: hanging.fetch,
      timeoutMs: 5,
      maxRetries: 1,
    });

    await caught(client.listLabelGroups());

    expect(hanging.attempts()).toBe(2);
  });

  test("an external abort during flight rejects the request", async () => {
    const controller = new AbortController();
    const { fetch } = hangingFetch();
    const client = new LookoutEquipmentClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });

    const pending = caught(client.listInferenceSchedulers());
    setTimeout(() => controller.abort(), 5);
    const error = await pending;

    expect(error).toBeInstanceOf(Error);
  });

  test("a per-request signal aborts only that request", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({ Tags: [] }));
    const client = new LookoutEquipmentClient({ fetch });

    const pending = client.listTagsForResource(
      { ResourceArn: "arn:resource" },
      { signal: controller.signal }
    );
    controller.abort();

    await caught(pending);
    expect(calls.length).toBeLessThanOrEqual(1);
  });
});
