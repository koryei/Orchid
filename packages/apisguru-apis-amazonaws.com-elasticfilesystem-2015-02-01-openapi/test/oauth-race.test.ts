import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { TokenSource, maskToken } from "../src/auth";
import { EfsApiError, EfsClient } from "../src/client";
import { callTool } from "../src/mcp";
import { createChaosServer, sleep } from "./chaos-harness";

const server = createChaosServer();

beforeEach(() => {
  server.reset();
});

afterAll(() => {
  server.stop();
});

describe("oauth: single-flight refresh races", () => {
  test("concurrent getters share exactly one provider call", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      await sleep(5);
      return "shared-token";
    });
    const values = await Promise.all([source.get(), source.get(), source.get(), source.get()]);
    expect(calls).toBe(1);
    expect(values).toEqual(["shared-token", "shared-token", "shared-token", "shared-token"]);
  });

  test("a cached token is returned without calling the provider again", async () => {
    let calls = 0;
    const source = new TokenSource(() => {
      calls += 1;
      return "cached-token";
    });
    await source.get();
    await source.get();
    await source.get();
    expect(calls).toBe(1);
  });

  test("invalidate during an in-flight refresh forces a second refresh afterwards", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      await sleep(5);
      return `token-${calls}`;
    });
    const first = source.get();
    source.invalidate();
    expect(await first).toBe("token-1");
    expect(await source.get()).toBe("token-2");
    expect(calls).toBe(2);
  });

  test("a failing provider clears the in-flight slot so the next call retries", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("credential store unavailable");
      }
      return "recovered-token";
    });
    await expect(source.get()).rejects.toThrow(/credential store unavailable/);
    expect(await source.get()).toBe("recovered-token");
    expect(calls).toBe(2);
  });

  test("all concurrent waiters reject together when the refresh fails", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      await sleep(5);
      throw new Error("refresh denied");
    });
    const results = await Promise.allSettled([source.get(), source.get(), source.get()]);
    expect(calls).toBe(1);
    for (const result of results) {
      expect(result.status).toBe("rejected");
    }
  });

  test("an empty provider value is rejected and never cached", async () => {
    let calls = 0;
    const source = new TokenSource(() => {
      calls += 1;
      return calls === 1 ? "" : "good-token";
    });
    await expect(source.get()).rejects.toThrow(/empty credential/);
    expect(await source.get()).toBe("good-token");
  });

  test("a provider returning control characters is rejected", async () => {
    const source = new TokenSource(() => "abc\r\nX-Injected: 1");
    await expect(source.get()).rejects.toThrow(/control characters/);
  });

  test("an unconfigured source resolves null and reports not configured", async () => {
    const source = new TokenSource();
    expect(source.configured).toBe(false);
    expect(await source.get()).toBeNull();
  });

  test("maskToken never reveals short credentials", () => {
    expect(maskToken("tiny")).toBe("[REDACTED]");
    expect(maskToken("abcdefghijklmno")).toBe("[REDACTED:lmno]");
  });

  test("concurrent requests during a refresh all carry the same bearer token", async () => {
    let calls = 0;
    server.reset([{ kind: "ok" }, { kind: "ok" }, { kind: "ok" }, { kind: "ok" }]);
    const efs = new EfsClient({
      baseUrl: server.baseUrl,
      token: async () => {
        calls += 1;
        await sleep(5);
        return "race-token";
      },
    });
    await Promise.all([
      efs.describeFileSystems(),
      efs.describeFileSystems(),
      efs.describeFileSystems(),
      efs.describeFileSystems(),
    ]);
    expect(calls).toBe(1);
    expect(server.seen).toHaveLength(4);
    for (const call of server.seen) {
      expect(call.authorization).toBe("Bearer race-token");
    }
  });

  test("a refresh race during a 429 retry keeps a single credential", async () => {
    let calls = 0;
    server.reset([{ kind: "status", status: 429, retryAfter: "0" }, { kind: "ok" }]);
    const efs = new EfsClient({
      baseUrl: server.baseUrl,
      maxRetries: 1,
      token: async () => {
        calls += 1;
        await sleep(3);
        return "retry-token";
      },
    });
    await efs.describeFileSystems();
    expect(calls).toBe(1);
    expect(server.seen).toHaveLength(2);
    expect(server.seen[1]?.authorization).toBe("Bearer retry-token");
  });

  test("a rejected refresh fails every request waiting on it", async () => {
    server.reset([{ kind: "ok" }, { kind: "ok" }]);
    const efs = new EfsClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      token: async () => {
        await sleep(3);
        throw new Error("refresh failed");
      },
    });
    const results = await Promise.allSettled([efs.describeFileSystems(), efs.describeFileSystems()]);
    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(server.seen).toHaveLength(0);
  });

  test("credentials never leak into EfsApiError messages", async () => {
    const secret = "super-secret-race-token";
    server.reset([{ kind: "status", status: 403, body: `Authorization: Bearer ${secret}` }]);
    const efs = new EfsClient({ baseUrl: server.baseUrl, maxRetries: 0, token: () => secret });
    const error = await efs.describeFileSystems().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EfsApiError);
    expect((error as EfsApiError).message).not.toContain(secret);
    expect((error as EfsApiError).message).toContain("403");
  });
});

describe("chaos: MCP dispatch over the mock server", () => {
  test("MCP tool retries a 503 and returns the parsed payload", async () => {
    server.reset([{ kind: "status", status: 503 }, { kind: "ok", body: { FileSystems: [{ FileSystemId: "fs-1" }] } }]);
    const efs = new EfsClient({ baseUrl: server.baseUrl, maxRetries: 1 });
    const res = await callTool("DescribeFileSystems", { MaxItems: 1 }, efs);
    expect(res).toEqual({ FileSystems: [{ FileSystemId: "fs-1" }] });
    expect(server.seen).toHaveLength(2);
    expect(server.seen[0]?.search).toBe("?MaxItems=1");
  });

  test("MCP tool surfaces the EfsApiError for a non-retryable status", async () => {
    server.reset([{ kind: "status", status: 404 }]);
    const efs = new EfsClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await callTool("DeleteFileSystem", { FileSystemId: "fs-01234567" }, efs).catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(EfsApiError);
    expect((error as EfsApiError).status).toBe(404);
  });

  test("MCP tool rejects schema-invalid input without touching the network", async () => {
    const efs = new EfsClient({ baseUrl: server.baseUrl });
    await expect(callTool("DeleteMountTarget", { MountTargetId: "bad" }, efs)).rejects.toThrow();
    expect(server.seen).toHaveLength(0);
  });

  test("MCP tool serialises a body and tolerates an empty 204", async () => {
    server.reset([{ kind: "empty" }]);
    const efs = new EfsClient({ baseUrl: server.baseUrl });
    const res = await callTool("TagResource", { ResourceId: "fs-01234567", Tags: [{ Key: "k", Value: "v" }] }, efs);
    expect(res).toBeUndefined();
    expect(server.seen[0]?.method).toBe("POST");
    expect(JSON.parse(server.seen[0]?.body ?? "{}")).toEqual({ Tags: [{ Key: "k", Value: "v" }] });
  });
});
