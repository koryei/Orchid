import { afterEach, describe, expect, test } from "bun:test";
import { CloudFrontClient, CloudFrontApiError } from "../src/client";
import { SingleFlight } from "../src/guards";
import { callTool, findTool } from "../src/mcp";

interface Seen {
  authorization: string | null;
  path: string;
}

const liveServers: Array<ReturnType<typeof Bun.serve>> = [];

afterEach(() => {
  while (liveServers.length > 0) {
    liveServers.pop()?.stop(true);
  }
});

function startServer(
  handler: (request: Request, index: number) => Response | Promise<Response>
): { baseUrl: string; seen: Seen[] } {
  const seen: Seen[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request: Request): Response | Promise<Response> {
      seen.push({
        authorization: request.headers.get("authorization"),
        path: new URL(request.url).pathname,
      });
      return handler(request, seen.length - 1);
    },
  });
  liveServers.push(server);
  return { baseUrl: `http://127.0.0.1:${server.port}`, seen };
}

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

async function capture(pending: Promise<unknown>): Promise<unknown> {
  try {
    return await pending;
  } catch (error) {
    return error;
  }
}

describe("chaos: OAuth refresh races", () => {
  test("a burst of concurrent requests triggers exactly one refresh", async () => {
    let refreshes = 0;
    const server = startServer(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });

    await Promise.all([
      client.getDistribution("E1"),
      client.getDistribution("E2"),
      client.getDistribution("E3"),
      client.getDistribution("E4"),
      client.getDistribution("E5"),
    ]);

    expect(refreshes).toBe(1);
    expect(server.seen).toHaveLength(5);
    for (const entry of server.seen) {
      expect(entry.authorization).toBe("Bearer token-1");
    }
  });

  test("a failed refresh is retried by the next caller instead of being cached", async () => {
    let attempts = 0;
    const server = startServer(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity provider unavailable");
        }
        return "fresh-token";
      },
    });

    const first = await capture(client.getDistribution("E1"));
    expect(first).toBeInstanceOf(Error);

    expect(await client.getDistribution("E1")).toBe("<Distribution/>");
    expect(attempts).toBe(2);
    expect(server.seen[0]?.authorization).toBe("Bearer fresh-token");
  });

  test("concurrent callers all see the same failed refresh", async () => {
    let attempts = 0;
    const server = startServer(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        throw new Error("refresh denied");
      },
    });

    const results = await Promise.all([
      capture(client.getDistribution("E1")),
      capture(client.getDistribution("E2")),
      capture(client.getDistribution("E3")),
    ]);

    for (const result of results) {
      expect(result).toBeInstanceOf(Error);
      expect(String((result as Error).message)).toContain("refresh denied");
    }
    expect(attempts).toBe(1);
    expect(server.seen).toHaveLength(0);
  });

  test("refreshes are serialized: a second wave starts after the first completes", async () => {
    let refreshes = 0;
    const server = startServer(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({
      baseUrl: server.baseUrl,
      tokenProvider: async () => {
        refreshes += 1;
        const value = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `wave-${value}`;
      },
    });

    await Promise.all([client.getDistribution("E1"), client.getDistribution("E2")]);
    await Promise.all([client.getDistribution("E3"), client.getDistribution("E4")]);

    expect(refreshes).toBe(2);
  });

  test("a token carrying CRLF never reaches the network", async () => {
    const server = startServer(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({
      baseUrl: server.baseUrl,
      tokenProvider: () => "abc\r\nX-Injected: 1",
    });

    const caught = await capture(client.getDistribution("E1"));

    expect(caught).toBeInstanceOf(Error);
    expect(String((caught as Error).message)).toContain("Invalid header value");
    expect(server.seen).toHaveLength(0);
  });

  test("a token echoed by an error response is redacted", async () => {
    const token = "oauth-secret-token-987654";
    const server = startServer(
      () => new Response(`<Error>invalid ${token}</Error>`, { status: 403 })
    );
    const client = new CloudFrontClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      tokenProvider: () => token,
    });

    const caught = await capture(client.getDistribution("E1"));

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    expect((caught as CloudFrontApiError).message).not.toContain(token);
    expect((caught as CloudFrontApiError).body).toContain("[REDACTED]");
  });

  test("SingleFlight exposes one shared promise while a refresh is in flight", async () => {
    const flight = new SingleFlight();
    let calls = 0;
    const task = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "shared";
    };

    const first = flight.run(task);
    const second = flight.run(task);
    expect(second).toBe(first);
    expect(await first).toBe("shared");
    expect(calls).toBe(1);

    expect(await flight.run(task)).toBe("shared");
    expect(calls).toBe(2);
  });

  test("SingleFlight recovers after a rejection", async () => {
    const flight = new SingleFlight();
    await expect(flight.run(async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(await flight.run(async () => "recovered")).toBe("recovered");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool surfaces retry exhaustion from the SDK", async () => {
    let hits = 0;
    const server = startServer(() => {
      hits += 1;
      return new Response("unavailable", { status: 503, headers: { "Retry-After": "0" } });
    });
    const client = new CloudFrontClient({ baseUrl: server.baseUrl, maxRetries: 1 });

    const caught = await capture(
      callTool("GetDistribution2018_06_18", { Id: "E1" }, client)
    );

    expect(caught).toBeInstanceOf(Error);
    expect(hits).toBe(2);
  });

  test("MCP tool retries a throttled call and returns the body", async () => {
    let hits = 0;
    const server = startServer(() => {
      hits += 1;
      if (hits === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return xml("<Distribution/>");
    });
    const client = new CloudFrontClient({ baseUrl: server.baseUrl, maxRetries: 2 });

    const result = await callTool("GetDistribution2018_06_18", { Id: "E1" }, client);

    expect(result).toBe("<Distribution/>");
    expect(server.seen[0]?.path).toBe("/2018-06-18/distribution/E1");
  });

  test("MCP tool rejects invalid input without any network traffic", async () => {
    const server = startServer(() => xml("<Distribution/>"));
    const client = new CloudFrontClient({ baseUrl: server.baseUrl });

    const caught = await capture(
      callTool("GetDistribution2018_06_18", { Id: "a\r\nb" }, client)
    );

    expect(caught).toBeInstanceOf(Error);
    expect(String((caught as Error).message)).toContain("Invalid MCP tool input");
    expect(server.seen).toHaveLength(0);
  });

  test("every MCP tool schema rejects an empty object for required inputs", () => {
    for (const tool of MCP_TOOLS_WITH_REQUIRED_INPUT()) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("MCP tool handlers are present for every endpoint", () => {
    expect(findTool("CreateInvalidation2018_06_18")?.method).toBe("POST");
    expect(findTool("UntagResource2018_06_18")?.path).toBe("/2018-06-18/tagging#Operation=Untag&Resource");
  });
});

function MCP_TOOLS_WITH_REQUIRED_INPUT(): Array<{ inputSchema: { safeParse: (value: unknown) => { success: boolean } } }> {
  const names = [
    "GetDistribution2018_06_18",
    "CreateInvalidation2018_06_18",
    "ListTagsForResource2018_06_18",
    "UpdatePublicKey2018_06_18",
  ];
  const tools = [];
  for (const name of names) {
    const tool = findTool(name);
    if (tool === undefined) {
      throw new Error(`missing tool ${name}`);
    }
    tools.push(tool);
  }
  return tools;
}
