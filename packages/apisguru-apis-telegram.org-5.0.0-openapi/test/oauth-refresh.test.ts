/**
 * Concurrent single-flight token rotation race suite.
 *
 * Exercises {@link TelegramClient.refreshToken} under concurrency: many callers
 * share one in-flight rotation, a late rotation can never re-install a stale
 * token (epoch guard), a failed rotation releases the lock, and MCP dispatch
 * keeps working while a rotation is in flight.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { TelegramClient } from "../src/client";
import { callMcpTool } from "../src/mcp";
import { ok, startMock } from "./mock-server";
import type { MockServer } from "./mock-server";

const TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";

let mock: MockServer;

beforeAll(() => {
  mock = startMock();
});

afterAll(() => {
  mock.stop();
});

beforeEach(() => {
  mock.reset();
});

function makeClient(): TelegramClient {
  return new TelegramClient({ token: TOKEN, baseUrl: mock.baseUrl, maxRetries: 0 });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("oauth: single-flight rotation", () => {
  test("concurrent refreshes collapse into one rotation", async () => {
    let rotations = 0;
    const rotate = async (): Promise<string> => {
      rotations += 1;
      await delay(10);
      return "777:ROTATED";
    };
    const client = makeClient();
    const results = await Promise.all([
      client.refreshToken(rotate),
      client.refreshToken(rotate),
      client.refreshToken(rotate),
      client.refreshToken(rotate),
    ]);
    expect(rotations).toBe(1);
    expect(results).toEqual(["777:ROTATED", "777:ROTATED", "777:ROTATED", "777:ROTATED"]);
  });

  test("the shared promise is reused while a rotation is pending", async () => {
    const client = makeClient();
    const first = client.refreshToken(async () => {
      await delay(5);
      return "888:SHARED";
    });
    const second = client.refreshToken(async () => "999:IGNORED");
    expect(second).toBe(first);
    expect(await second).toBe("888:SHARED");
  });

  test("a rotation that resolves late never overwrites a newer token", async () => {
    mock.script([ok(true)]);
    const client = makeClient();
    const slow = client.refreshToken(async () => {
      await delay(15);
      return "111:SLOW";
    });
    await client.refreshToken("222:FAST");
    await slow;
    await client.getMe();
    expect(mock.hits[0]?.path).toBe("/bot222:FAST/getMe");
  });

  test("a failed rotation releases the lock for the next caller", async () => {
    const client = makeClient();
    const failing = client.refreshToken(async () => {
      throw new Error("token endpoint down");
    });
    await expect(failing).rejects.toThrow(/token endpoint down/);
    await expect(client.refreshToken(async () => "333:RECOVERED")).resolves.toBe("333:RECOVERED");
  });

  test("rotation stays single-flight after a failure with concurrent waiters", async () => {
    const client = makeClient();
    let attempts = 0;
    const flaky = async (): Promise<string> => {
      attempts += 1;
      await delay(5);
      if (attempts === 1) {
        throw new Error("first attempt fails");
      }
      return "444:SECOND";
    };
    const first = client.refreshToken(flaky);
    const second = client.refreshToken(flaky);
    expect(second).toBe(first);
    await expect(first).rejects.toThrow(/first attempt fails/);
    expect(attempts).toBe(1);
    await expect(client.refreshToken(flaky)).resolves.toBe("444:SECOND");
  });

  test("requests issued during a rotation use a consistent token", async () => {
    mock.script([ok(true), ok(true)]);
    const client = makeClient();
    const rotation = client.refreshToken(async () => {
      await delay(5);
      return "555:AFTER";
    });
    await client.getMe();
    await rotation;
    await client.getMe();
    expect(mock.hits[0]?.path).toBe(`/bot${TOKEN}/getMe`);
    expect(mock.hits[1]?.path).toBe("/bot555:AFTER/getMe");
  });

  test("an explicit rotation invalidates a pending one", async () => {
    const client = makeClient();
    const pending = client.refreshToken(async () => {
      await delay(10);
      return "666:LATE";
    });
    await expect(client.refreshToken("667:EARLY")).resolves.toBe("667:EARLY");
    await expect(pending).resolves.toBe("666:LATE");
    mock.script([ok(true)]);
    await client.getMe();
    expect(mock.hits[0]?.path).toBe("/bot667:EARLY/getMe");
  });

  test("rejects unsafe and empty tokens", async () => {
    const client = makeClient();
    await expect(client.refreshToken("")).rejects.toThrow(/must not be empty/);
    await expect(client.refreshToken("bad token\r\nInjected: 1")).rejects.toThrow(/unsafe characters/);
    await expect(client.refreshToken(async () => "bad/token")).rejects.toThrow(/unsafe characters/);
  });

  test("MCP dispatch keeps working while a rotation is in flight", async () => {
    mock.script([ok({ message_id: 1, date: 1, chat: { id: 1, type: "private" } })]);
    const client = makeClient();
    const rotation = client.refreshToken(async () => {
      await delay(10);
      return "999:LATER";
    });
    const result = await callMcpTool("send_message", { chat_id: 1, text: "hello" }, client);
    expect(result).toMatchObject({ message_id: 1 });
    await rotation;
    expect(mock.hits[0]?.path).toBe(`/bot${TOKEN}/sendMessage`);
  });
});
