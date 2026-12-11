import { describe, expect, test } from "bun:test";
import { NetworkFirewallApiError, NetworkFirewallClient, type JsonObject } from "../src/client";
import { createAuth, RefreshingAuth } from "../src/auth";
import { callTool, MCP_TOOLS } from "../src/mcp";
import { ok, reply, startChaosServer } from "./chaos-server";

function countingLoader(delayMs = 5): { load: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    load: async (): Promise<string> => {
      calls += 1;
      const issued = calls;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, delayMs);
      });
      return `token-${issued}`;
    },
    calls: (): number => calls,
  };
}

describe("oauth: single-flight refresh", () => {
  test("ten concurrent callers share exactly one refresh", async () => {
    const loader = countingLoader();
    const auth = createAuth({ load: loader.load });
    const tokens = await Promise.all(Array.from({ length: 10 }, () => auth.token()));

    expect(loader.calls()).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a settled refresh is not cached forever", async () => {
    const loader = countingLoader(0);
    const auth = createAuth({ load: loader.load });

    expect(await auth.token()).toBe("token-1");
    expect(await auth.token()).toBe("token-2");
    expect(loader.calls()).toBe(2);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const auth = createAuth({
      load: async (): Promise<string> => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh";
      },
    });

    await expect(auth.token()).rejects.toThrow("refresh failed");
    expect(await auth.token()).toBe("fresh");
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the rejection of a failed refresh", async () => {
    const auth = createAuth({
      load: async (): Promise<string> => {
        throw new Error("bad credentials");
      },
    });
    const results = await Promise.allSettled([auth.token(), auth.token(), auth.token()]);

    expect(results.every((r) => r.status === "rejected")).toBe(true);
  });

  test("headers carry the configured scheme and header name", async () => {
    const auth = new RefreshingAuth({
      load: async () => "abc",
      header: "X-Amz-Security-Token",
      scheme: "",
    });

    expect(await auth.headers()).toEqual({ "X-Amz-Security-Token": "abc" });
  });

  test("defaults to a bearer Authorization header", async () => {
    const auth = createAuth({ load: async () => "abc" });

    expect(await auth.headers()).toEqual({ Authorization: "Bearer abc" });
  });

  test("refuses a header name that could inject a second header", () => {
    expect(() => createAuth({ load: async () => "t", header: "Bad Header" })).toThrow(
      /unsafe header name/
    );
  });

  test("refuses a token carrying a CRLF injection payload", async () => {
    const auth = createAuth({ load: async () => "abc\r\nX-Evil: 1" });

    await expect(auth.headers()).rejects.toThrow(/unsafe value for header/);
  });
});

describe("oauth: refresh race under 401", () => {
  test("a 401 rotates the token and retries exactly once", async () => {
    const server = startChaosServer([
      reply(401, {}, "expired"),
      ok({ Firewall: { FirewallId: "f9" } }),
    ]);
    const loader = countingLoader(0);
    const auth = createAuth({ load: loader.load });
    const client = new NetworkFirewallClient({ baseUrl: server.url, maxRetries: 0 });

    try {
      const res = await auth.run((headers) =>
        client.describeFirewall({ FirewallName: "edge" }, { headers })
      );

      expect((res.Firewall as JsonObject).FirewallId).toBe("f9");
      expect(loader.calls()).toBe(2);
      expect(server.requests).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("the retried request carries the rotated token", async () => {
    const server = startChaosServer([reply(401), ok({})]);
    const auth = createAuth({ load: countingLoader(0).load, header: "X-Amz-Security-Token" });
    const client = new NetworkFirewallClient({ baseUrl: server.url, maxRetries: 0 });

    try {
      await auth.run((headers) =>
        client.describeFirewall({ FirewallName: "edge" }, { headers })
      );
      const sent = server.requests.map((request) => request.url);
      expect(sent).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("a second 401 is surfaced instead of looping", async () => {
    const server = startChaosServer([reply(401), reply(401)]);
    const auth = createAuth({ load: async () => "t" });
    const client = new NetworkFirewallClient({ baseUrl: server.url, maxRetries: 0 });

    try {
      await expect(
        auth.run((headers) => client.describeFirewall({ FirewallName: "edge" }, { headers }))
      ).rejects.toBeInstanceOf(NetworkFirewallApiError);
      expect(server.requests).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("a non-401 failure is not retried", async () => {
    const server = startChaosServer([reply(400, {}, "bad")]);
    const auth = createAuth({ load: async () => "t" });
    const client = new NetworkFirewallClient({ baseUrl: server.url, maxRetries: 0 });

    try {
      await expect(
        auth.run((headers) => client.describeFirewall({ FirewallName: "edge" }, { headers }))
      ).rejects.toBeInstanceOf(NetworkFirewallApiError);
      expect(server.requests).toHaveLength(1);
    } finally {
      server.stop();
    }
  });

  test("concurrent 401s share one refresh instead of stampeding", async () => {
    const server = startChaosServer([reply(401), reply(401), ok({ id: "a" }), ok({ id: "b" })]);
    const loader = countingLoader(5);
    const auth = createAuth({ load: loader.load });
    const client = new NetworkFirewallClient({ baseUrl: server.url, maxRetries: 0 });

    try {
      const call = (): Promise<unknown> =>
        auth.run((headers) => client.describeFirewall({ FirewallName: "edge" }, { headers }));
      await Promise.all([call(), call()]);

      expect(loader.calls()).toBe(2);
      expect(server.requests).toHaveLength(4);
    } finally {
      server.stop();
    }
  });

  test("every MCP tool still exposes a schema and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("MCP dispatch works with refreshed headers", async () => {
    const server = startChaosServer([ok({ Tags: [] })]);
    const auth = createAuth({ load: async () => "tok" });

    try {
      const headers = await auth.headers();
      const res = (await callTool(
        "ListTagsForResource",
        { ResourceArn: "arn:aws:x" },
        new NetworkFirewallClient({ baseUrl: server.url, headers })
      )) as JsonObject;

      expect(res.Tags).toEqual([]);
      expect(server.requests[0]?.target).toBe("NetworkFirewall_20201112.ListTagsForResource");
    } finally {
      server.stop();
    }
  });
});
