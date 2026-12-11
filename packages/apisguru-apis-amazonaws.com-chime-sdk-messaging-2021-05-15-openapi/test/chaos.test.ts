import { describe, expect, test } from "bun:test";
import { ChimeMessagingApiError, ChimeMessagingClient, type ChimeMessagingClientConfig } from "../src/client";
import { callTool } from "../src/mcp";
import {
  emptyResponse,
  hanging,
  jsonResponse,
  rateLimited,
  scripted,
  startMockServer,
  textResponse,
  type MockHandler,
  type MockServer,
} from "./mock-server";

const CHANNEL_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/channel/xyz";
const MEMBER_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/user/u1";

function clientFor(server: MockServer, config: ChimeMessagingClientConfig = {}): ChimeMessagingClient {
  return new ChimeMessagingClient({ baseUrl: server.url, maxRetries: 2, ...config });
}

async function withServer(
  handler: MockHandler,
  run: (server: MockServer) => Promise<void>
): Promise<void> {
  const server = startMockServer(handler);
  try {
    await run(server);
  } finally {
    server.stop();
  }
}

function failingOnce(inner: typeof globalThis.fetch): typeof globalThis.fetch {
  let failed = false;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    if (!failed) {
      failed = true;
      throw new Error("socket closed");
    }
    return inner(input, init);
  };
  return impl as typeof globalThis.fetch;
}

describe("chaos: rate limits and transient outages", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    await withServer(scripted([rateLimited("0.01"), jsonResponse({ Channel: { ChannelArn: CHANNEL_ARN } })]), async (server) => {
      const res = await clientFor(server).describeChannel(CHANNEL_ARN);
      expect((res.Channel as { ChannelArn: string }).ChannelArn).toBe(CHANNEL_ARN);
      expect(server.requests).toHaveLength(2);
      expect(server.requests[0]?.path).toBe(`/channels/${encodeURIComponent(CHANNEL_ARN)}`);
    });
  });

  test("gives up on a persistent 429 after maxRetries and reports the status", async () => {
    await withServer(scripted([rateLimited("0.01")]), async (server) => {
      let caught: unknown;
      try {
        await clientFor(server, { maxRetries: 2 }).describeChannel(CHANNEL_ARN);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(ChimeMessagingApiError);
      expect((caught as ChimeMessagingApiError).status).toBe(429);
      expect(server.requests).toHaveLength(3);
    });
  });

  test("retries a single 502 outage", async () => {
    await withServer(scripted([textResponse("bad gateway", 502), jsonResponse({ ok: true })]), async (server) => {
      const res = await clientFor(server).getMessagingSessionEndpoint();
      expect(res.ok).toBe(true);
      expect(server.requests).toHaveLength(2);
    });
  });

  test("rides out 503 then 504 before succeeding", async () => {
    await withServer(
      scripted([
        textResponse("unavailable", 503),
        textResponse("gateway timeout", 504),
        jsonResponse({ Channel: { ChannelArn: CHANNEL_ARN } }),
      ]),
      async (server) => {
        const res = await clientFor(server, { maxRetries: 3 }).describeChannel(CHANNEL_ARN);
        expect((res.Channel as { ChannelArn: string }).ChannelArn).toBe(CHANNEL_ARN);
        expect(server.requests).toHaveLength(3);
      }
    );
  });

  test("stops retrying a 504 once the retry budget is spent", async () => {
    await withServer(scripted([textResponse("gateway timeout", 504)]), async (server) => {
      await expect(clientFor(server, { maxRetries: 1 }).describeChannel(CHANNEL_ARN)).rejects.toBeInstanceOf(
        ChimeMessagingApiError
      );
      expect(server.requests).toHaveLength(2);
    });
  });

  test("does not retry a non-retryable 400", async () => {
    await withServer(scripted([jsonResponse({ Code: "BadRequestException" }, 400)]), async (server) => {
      await expect(clientFor(server).describeChannel(CHANNEL_ARN)).rejects.toBeInstanceOf(ChimeMessagingApiError);
      expect(server.requests).toHaveLength(1);
    });
  });

  test("keeps the JSON body and bearer header across every retry", async () => {
    await withServer(scripted([textResponse("unavailable", 503), jsonResponse({ ChannelArn: CHANNEL_ARN }, 201)]), async (server) => {
      const client = clientFor(server);
      await client.createChannel(
        {
          AppInstanceArn: "arn:aws:chime:us-east-1:123456789012:app-instance/abc",
          Name: "general",
          ClientRequestToken: "token-1",
        },
        { chimeBearer: MEMBER_ARN }
      );
      expect(server.requests).toHaveLength(2);
      const [first, second] = server.requests;
      expect(first?.method).toBe("POST");
      expect(first?.body).toBe(second?.body);
      expect(first?.bearer).toBe(MEMBER_ARN);
      expect(second?.bearer).toBe(MEMBER_ARN);
      expect(first?.contentType).toBe("application/json");
      expect((JSON.parse(first?.body ?? "{}") as { Name: string }).Name).toBe("general");
    });
  });

  test("handles a stateful 503 -> 429 -> 200 sequence", async () => {
    const states = ["503", "429", "200"];
    const handler: MockHandler = (request) => {
      const state = states[Math.min(request.index, states.length - 1)];
      if (state === "503") return textResponse("unavailable", 503);
      if (state === "429") return rateLimited("0.01");
      return jsonResponse({ ChannelMessage: { MessageId: "m-1" } });
    };
    await withServer(handler, async (server) => {
      const res = await clientFor(server, { maxRetries: 3 }).getChannelMessage(CHANNEL_ARN, "m-1");
      expect((res.ChannelMessage as { MessageId: string }).MessageId).toBe("m-1");
      expect(server.requests).toHaveLength(3);
    });
  });

  test("retries a connection error and then succeeds", async () => {
    await withServer(scripted([jsonResponse({ ok: true })]), async (server) => {
      const client = clientFor(server, { fetch: failingOnce(globalThis.fetch), maxRetries: 1 });
      const res = await client.getMessagingSessionEndpoint();
      expect(res.ok).toBe(true);
      expect(server.requests).toHaveLength(1);
    });
  });

  test("surfaces a connection error once retries are exhausted", async () => {
    await withServer(scripted([jsonResponse({ ok: true })]), async (server) => {
      const alwaysFail = (async (): Promise<Response> => {
        throw new Error("connection refused");
      }) as unknown as typeof globalThis.fetch;
      const client = clientFor(server, { fetch: alwaysFail, maxRetries: 1 });
      await expect(client.getMessagingSessionEndpoint()).rejects.toThrow(/connection refused/);
      expect(server.requests).toHaveLength(0);
    });
  });
});

describe("chaos: payload edge cases", () => {
  test("returns malformed JSON as raw text instead of throwing", async () => {
    await withServer(scripted([textResponse("{not json", 200)]), async (server) => {
      const res = await clientFor(server).getMessagingSessionEndpoint();
      expect(res as unknown).toBe("{not json");
    });
  });

  test("keeps the raw error body when a failure payload is malformed", async () => {
    await withServer(scripted([textResponse("<html>oops</html>", 400)]), async (server) => {
      let caught: unknown;
      try {
        await clientFor(server).describeChannel(CHANNEL_ARN);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(ChimeMessagingApiError);
      expect((caught as ChimeMessagingApiError).body).toBe("<html>oops</html>");
    });
  });

  test("resolves undefined for an empty 204", async () => {
    await withServer(scripted([emptyResponse(204)]), async (server) => {
      const res = await clientFor(server).deleteChannel(CHANNEL_ARN);
      expect(res).toBeUndefined();
      expect(server.requests).toHaveLength(1);
      expect(server.requests[0]?.method).toBe("DELETE");
    });
  });

  test("aborts a hanging request when the timeout elapses", async () => {
    await withServer(hanging(150), async (server) => {
      const client = clientFor(server, { timeoutMs: 20, maxRetries: 0 });
      await expect(client.describeChannel(CHANNEL_ARN)).rejects.toThrow();
      expect(server.requests).toHaveLength(1);
    });
  });

  test("honours an external abort during a hanging request", async () => {
    await withServer(hanging(150), async (server) => {
      const controller = new AbortController();
      const client = clientFor(server, { timeoutMs: 500, maxRetries: 0, signal: controller.signal });
      const pending = client.describeChannel(CHANNEL_ARN);
      controller.abort();
      await expect(pending).rejects.toThrow();
    });
  });
});

describe("chaos: MCP dispatch", () => {
  test("retries a 429 inside a tool handler and returns the parsed body", async () => {
    await withServer(
      scripted([rateLimited("0.01"), jsonResponse({ ChannelMessage: { MessageId: "m-9" } })]),
      async (server) => {
        const client = clientFor(server);
        const res = await callTool("GetChannelMessage", { channelArn: CHANNEL_ARN, messageId: "m-9" }, client);
        expect((res as { ChannelMessage: { MessageId: string } }).ChannelMessage.MessageId).toBe("m-9");
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("validates input before any network call", async () => {
    await withServer(scripted([jsonResponse({})]), async (server) => {
      const client = clientFor(server);
      await expect(callTool("DescribeChannel", { channelArn: "not-an-arn" }, client)).rejects.toThrow();
      expect(server.requests).toHaveLength(0);
    });
  });

  test("propagates a permanent outage as an API error", async () => {
    await withServer(scripted([textResponse("unavailable", 503)]), async (server) => {
      const client = clientFor(server, { maxRetries: 0 });
      await expect(
        callTool("DescribeChannel", { channelArn: CHANNEL_ARN }, client)
      ).rejects.toBeInstanceOf(ChimeMessagingApiError);
    });
  });
});
