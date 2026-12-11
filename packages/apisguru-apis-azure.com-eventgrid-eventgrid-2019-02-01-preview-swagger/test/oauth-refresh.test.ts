import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, RefreshingTokenSource, createTokenSource } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { jsonResponse, startMock } from "./mock-server";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";
const topicParams = { subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC };
const TOPIC_PAYLOAD = { name: TOPIC, location: "westus2", type: "Microsoft.EventGrid/topics" };

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("OAuth refresh single-flight", () => {
  test("concurrent callers share exactly one refresh", async () => {
    let refreshes = 0;
    const gate = deferred();
    const source = new RefreshingTokenSource({
      refresh: async () => {
        refreshes += 1;
        await gate.promise;
        return "token-1";
      },
    });
    const pending = [source.getToken(), source.getToken(), source.getToken(), source.getToken()];
    expect(refreshes).toBe(1);
    gate.resolve();
    const tokens = await Promise.all(pending);
    expect(tokens).toEqual(["token-1", "token-1", "token-1", "token-1"]);
    expect(refreshes).toBe(1);
  });

  test("a cached token never triggers another refresh", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    }, "seed-token");
    await expect(source.getToken()).resolves.toBe("seed-token");
    await expect(source.getToken()).resolves.toBe("seed-token");
    expect(refreshes).toBe(0);
  });

  test("invalidate forces a fresh refresh after the flight settles", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    await expect(source.getToken()).resolves.toBe("token-1");
    source.invalidate("token-1");
    await expect(source.getToken()).resolves.toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("invalidate with a stale token keeps the current one", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    await source.getToken();
    source.invalidate("stale-token");
    await expect(source.getToken()).resolves.toBe("token-1");
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const source = createTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-after-retry";
    });
    await expect(source.getToken()).rejects.toThrow("refresh failed");
    await expect(source.getToken()).resolves.toBe("token-after-retry");
    expect(attempts).toBe(2);
  });

  test("setToken installs an externally obtained token", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      return "refreshed";
    });
    source.setToken("from-callback");
    await expect(source.getToken()).resolves.toBe("from-callback");
    expect(refreshes).toBe(0);
  });

  test("concurrent 401s share one refresh and every caller retries once", async () => {
    let refreshes = 0;
    const mock = startMock((hit) => {
      if (hit.authorization === "Bearer token-1") {
        return jsonResponse(TOPIC_PAYLOAD);
      }
      return jsonResponse({ code: "ExpiredToken" }, 401);
    });
    try {
      const source = new RefreshingTokenSource({
        initialToken: "token-0",
        refresh: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          return "token-1";
        },
      });
      const client = new OrchidClient({
        baseUrl: mock.baseUrl,
        tokenSource: source,
        baseDelayMs: 1,
        maxRetries: 0,
      });
      const expired = await Promise.all([
        client.topicsGet(topicParams).catch((err: unknown) => err),
        client.topicsGet(topicParams).catch((err: unknown) => err),
      ]);
      expect(expired.every((entry) => entry instanceof ApiError)).toBe(true);
      expect(mock.hits.map((hit) => hit.authorization)).toEqual(["Bearer token-0", "Bearer token-0"]);
      source.invalidate("token-0");
      const [a, b] = await Promise.all([client.topicsGet(topicParams), client.topicsGet(topicParams)]);
      expect(a).toEqual(TOPIC_PAYLOAD);
      expect(b).toEqual(TOPIC_PAYLOAD);
      expect(refreshes).toBe(1);
    } finally {
      mock.stop();
    }
  });

  test("rotated tokens reach the wire without leaking between clients", async () => {
    const mock = startMock(() => jsonResponse(TOPIC_PAYLOAD));
    try {
      const source = createTokenSource(async () => "rotated-token");
      const client = new OrchidClient({ baseUrl: mock.baseUrl, tokenSource: source });
      const other = new OrchidClient({ baseUrl: mock.baseUrl, accessToken: "static-token" });
      await Promise.all([client.topicsGet(topicParams), other.topicsGet(topicParams)]);
      expect(mock.hits.map((hit) => hit.authorization).sort()).toEqual([
        "Bearer rotated-token",
        "Bearer static-token",
      ]);
    } finally {
      mock.stop();
    }
  });

  test("a rejected token source never dispatches a request", async () => {
    const mock = startMock(() => jsonResponse(TOPIC_PAYLOAD));
    try {
      const source = createTokenSource(async () => {
        throw new Error("refresh denied");
      });
      const client = new OrchidClient({ baseUrl: mock.baseUrl, tokenSource: source, maxRetries: 0 });
      await expect(client.topicsGet(topicParams)).rejects.toThrow("refresh denied");
      expect(mock.hits).toHaveLength(0);
    } finally {
      mock.stop();
    }
  });

  test("token secrets are scrubbed from error messages", async () => {
    const mock = startMock(() => jsonResponse({ code: "Unauthorized" }, 401));
    try {
      const source = createTokenSource(async () => "sup3r-s3cret-value");
      const client = new OrchidClient({ baseUrl: mock.baseUrl, tokenSource: source, maxRetries: 0 });
      const error = await client.topicsGet(topicParams).catch((err: unknown) => err);
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain("sup3r-s3cret-value");
      expect(message).toContain("HTTP 401");
    } finally {
      mock.stop();
    }
  });
});

describe("MCP chaos dispatch", () => {
  test("MCP tool retries a throttled request and returns the payload", async () => {
    const mock = startMock((_hit, index) =>
      index === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse(TOPIC_PAYLOAD)
    );
    try {
      const server = createMcpServer(
        new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxDelayMs: 5, maxRetries: 2 })
      );
      const result = await server.callTool("topics_get", topicParams);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify(TOPIC_PAYLOAD));
      expect(mock.hits).toHaveLength(2);
    } finally {
      mock.stop();
    }
  });

  test("MCP tool reports an exhausted outage with its status", async () => {
    const mock = startMock(() => jsonResponse({ code: "ServiceUnavailable" }, 503));
    try {
      const server = createMcpServer(
        new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxDelayMs: 5, maxRetries: 1 })
      );
      const result = await server.callTool("topics_get", topicParams);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    } finally {
      mock.stop();
    }
  });

  test("MCP tool surfaces malformed JSON as an error result", async () => {
    const mock = startMock(() => new Response("{oops", { status: 200 }));
    try {
      const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 }));
      const result = await server.callTool("topics_get", topicParams);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Malformed JSON");
    } finally {
      mock.stop();
    }
  });

  test("MCP delete tool serializes an empty 204 as null", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    try {
      const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
      const result = await server.callTool("topics_delete", topicParams);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    } finally {
      mock.stop();
    }
  });

  test("MCP tool rejects invalid input without touching the network", async () => {
    const mock = startMock(() => jsonResponse(TOPIC_PAYLOAD));
    try {
      const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
      const result = await server.callTool("topics_get", { subscriptionId: SUB });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Invalid input");
      expect(mock.hits).toHaveLength(0);
    } finally {
      mock.stop();
    }
  });

  test("MCP tool handlers run concurrently without sharing request state", async () => {
    const mock = startMock(async (hit) => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      return jsonResponse({ path: hit.path });
    });
    try {
      const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
      const results = await Promise.all([
        server.callTool("topics_get", topicParams),
        server.callTool("topics_list_by_resource_group", { subscriptionId: SUB, resourceGroupName: RG }),
      ]);
      const texts = results.map((result) => result.content[0]?.text ?? "");
      expect(texts[0]).toContain(`/topics/${TOPIC}`);
      expect(texts[1]).toContain(`/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics`);
    } finally {
      mock.stop();
    }
  });
});
