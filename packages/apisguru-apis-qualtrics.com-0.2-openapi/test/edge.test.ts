import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

describe("OrchidClient edge cases", () => {
  test("times out a hanging request via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getSurvey("SV_1")).rejects.toThrow("timeout");
  });

  test("keeps the base path of the OpenAPI server URL", () => {
    const client = new OrchidClient();
    expect(client.buildUrl("/distributions").toString()).toBe(
      "https://fra1.qualtrics.com/API/v3/distributions"
    );
    expect(client.baseUrl).toBe("https://fra1.qualtrics.com/API/v3");
  });

  test("surfaces raw text bodies for non-JSON error responses", async () => {
    const fetchImpl: FetchLike = async () => new Response("upstream exploded", { status: 502 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.getSurvey("SV_1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("treats an empty body as undefined", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 200 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.generateDistributionLinks({ surveyId: "SV_1" })).resolves.toBeUndefined();
  });

  test("retries network failures up to maxRetries", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("ECONNRESET");
      }
      return new Response(JSON.stringify({ result: { result: { id: "WH_1" } } }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.getEventSubscriptions("SUB_1");
    expect(result).toEqual({ result: { result: { id: "WH_1" } } });
    expect(calls).toBe(2);
  });
});
