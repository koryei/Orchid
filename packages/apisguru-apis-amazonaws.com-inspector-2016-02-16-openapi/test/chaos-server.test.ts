import { describe, expect, test } from "bun:test";
import { InspectorApiError } from "../src/client";
import { jsonResponse, startMock, textResponse } from "./support/mock-server";
import { createChaosClient } from "../src/transport";

const TARGET_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc";

describe("chaos: stateful mock server", () => {
  test("replays a scripted sequence in order and then repeats the last step", async () => {
    const server = startMock([
      () => textResponse("throttled", 429, { "Retry-After": "0" }),
      () => textResponse("unavailable", 503),
    ]);
    try {
      const fetchImpl = globalThis.fetch;
      await fetchImpl(server.baseUrl);
      await fetchImpl(server.baseUrl);
      await fetchImpl(server.baseUrl);
      expect(server.calls).toHaveLength(3);
    } finally {
      server.stop();
    }
  });

  test("records the X-Amz-Target header of each request", async () => {
    const server = startMock([() => jsonResponse({})]);
    try {
      const { client } = createChaosClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      await client.listRulesPackages();
      expect(server.calls[0]?.target).toBe("InspectorService.ListRulesPackages");
    } finally {
      server.stop();
    }
  });

  test("a flapping endpoint settles once the outage clears", async () => {
    const server = startMock([
      () => textResponse("unavailable", 503),
      () => textResponse("gateway timeout", 504),
      () => textResponse("bad gateway", 502),
      () => jsonResponse({ assessmentRunArn: "arn:run" }),
    ]);
    try {
      const { client } = createChaosClient({ baseUrl: server.baseUrl, maxRetries: 3 });
      const res = await client.startAssessmentRun({ assessmentTemplateArn: TARGET_ARN });
      expect(res.assessmentRunArn).toBe("arn:run");
      expect(server.calls).toHaveLength(4);
    } finally {
      server.stop();
    }
  });

  test("a permanent outage ends in InspectorApiError after exhausting retries", async () => {
    const server = startMock([() => textResponse("unavailable", 503)]);
    try {
      const { client } = createChaosClient({ baseUrl: server.baseUrl, maxRetries: 2 });
      let caught: unknown;
      try {
        await client.previewAgents({ previewAgentsArn: TARGET_ARN });
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(InspectorApiError);
      expect((caught as InspectorApiError).operationId).toBe("PreviewAgents");
      expect(server.calls).toHaveLength(3);
    } finally {
      server.stop();
    }
  });
});
