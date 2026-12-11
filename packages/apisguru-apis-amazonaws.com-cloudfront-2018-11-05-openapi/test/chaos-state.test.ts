import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { CloudFrontApiError } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  OK,
  capture,
  clientFor,
  createMockServer,
  textReply,
  type MockServer,
} from "./mock-server";

let mock: MockServer;

beforeAll(() => {
  mock = createMockServer();
});

afterAll(() => {
  mock.stop();
});

describe("chaos: SDK state transitions", () => {
  test("a retried POST resends the identical XML body", async () => {
    mock.script([textReply(503, "busy"), OK]);
    const client = clientFor(mock, { maxRetries: 1 });

    await client.createInvalidation("D1", { InvalidationBatch: { CallerReference: "r1" } });

    const requests = mock.requests();
    expect(requests).toHaveLength(2);
    expect(requests[0]?.body).toBe(requests[1]?.body);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.path).toBe("/2018-11-05/distribution/D1/invalidation");
  });

  test("If-Match is forwarded on every retry attempt", async () => {
    mock.script([textReply(502, "bad gateway"), { kind: "empty", status: 204 }]);
    const client = clientFor(mock, { maxRetries: 1 });

    await client.updateDistribution("D1", { DistributionConfig: {} }, "etag-9");

    const requests = mock.requests();
    expect(requests).toHaveLength(2);
    for (const request of requests) {
      expect(request.headers.get("If-Match")).toBe("etag-9");
      expect(request.method).toBe("PUT");
    }
  });

  test("the fragment survives on the wire for tagging requests", async () => {
    mock.script([OK]);
    const client = clientFor(mock);

    await client.tagResource("arn:aws:cloudfront::1:distribution/D1", { Items: [] });

    const request = mock.requests()[0];
    expect(request?.path).toBe(
      "/2018-11-05/tagging?Resource=arn%3Aaws%3Acloudfront%3A%3A1%3Adistribution%2FD1&Operation=Tag"
    );
  });

  test("a path parameter error rejects without touching the network", async () => {
    mock.script([OK]);
    const client = clientFor(mock);

    const error = await capture(client.getDistribution("..%2F..%2Fadmin"));

    expect(error).toBeInstanceOf(Error);
    expect(mock.hits()).toBe(0);
  });

  test("each client keeps its own base URL and headers", async () => {
    mock.script([OK, OK]);
    const first = clientFor(mock, { headers: { "X-Tenant": "a" } });
    const second = clientFor(mock, { headers: { "X-Tenant": "b" } });

    await first.getDistribution("E1");
    await second.getDistribution("E1");

    const requests = mock.requests();
    expect(requests[0]?.headers.get("X-Tenant")).toBe("a");
    expect(requests[1]?.headers.get("X-Tenant")).toBe("b");
  });
});

describe("chaos: MCP server under failure", () => {
  test("every MCP tool exposes a schema that rejects a non-object input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse("nope").success).toBe(false);
    }
  });

  test("a tool handler propagates a 429 after retries are exhausted", async () => {
    mock.script([textReply(429, "throttled", { "Retry-After": "0" })]);
    const client = clientFor(mock, { maxRetries: 1 });

    const error = await capture(
      callTool("GetDistribution2018_11_05", { Id: "E1" }, client)
    );

    expect(error).toBeInstanceOf(CloudFrontApiError);
    expect((error as CloudFrontApiError).status).toBe(429);
  });

  test("a tool handler survives an empty 204 from a delete", async () => {
    mock.script([{ kind: "empty", status: 204 }]);
    const client = clientFor(mock);

    const res = await callTool(
      "DeletePublicKey2018_11_05",
      { Id: "E1", "If-Match": "etag" },
      client
    );

    expect(res).toBe("");
  });

  test("schema validation stops a hostile ARN before any request", async () => {
    mock.script([OK]);
    const client = clientFor(mock);

    const error = await capture(
      callTool("ListTagsForResource2018_11_05", { Resource: "not-an-arn" }, client)
    );

    expect(error).toBeInstanceOf(Error);
    expect(mock.hits()).toBe(0);
  });

  test("findTool resolves every registered name exactly once", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(findTool(name)?.name).toBe(name);
    }
  });
});
