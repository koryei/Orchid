import { describe, expect, test } from "bun:test";
import { ApiError, FrontDoorClient, tokenSource, type FetchLike } from "../src/client";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const FD = "frontDoor1";

interface Recorder {
  readonly fetch: FetchLike;
  readonly auth: (string | null)[];
}

/** Fetch double that records the Authorization header of every attempt. */
function recordingFetch(respond: (call: number) => Response): Recorder {
  const auth: (string | null)[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    auth.push(new Headers(init?.headers).get("Authorization"));
    return respond(auth.length);
  };
  return { fetch: fetchImpl, auth };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let release = (): void => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, resolve: release };
}

describe("OAuth refresh race", () => {
  test("concurrent calls share a single in-flight token load", async () => {
    let loads = 0;
    const gate = deferred();
    const { fetch, auth } = recordingFetch(() => json({ value: [] }));
    const client = new FrontDoorClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => {
        loads += 1;
        await gate.promise;
        return `token-${loads}`;
      },
    });
    const pending = [
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
    ];
    gate.resolve();
    await Promise.all(pending);
    expect(loads).toBe(1);
    expect(auth).toHaveLength(6);
    expect(new Set(auth)).toEqual(new Set(["Bearer token-1"]));
  });

  test("a token is cached across sequential calls", async () => {
    let loads = 0;
    const client = new FrontDoorClient({
      fetch: recordingFetch(() => json({ value: [] })).fetch,
      subscriptionId: SUB,
      getToken: async () => {
        loads += 1;
        return "cached";
      },
    });
    await client.call("FrontDoors_List");
    await client.call("FrontDoors_List");
    await client.call("FrontDoors_List");
    expect(loads).toBe(1);
  });

  test("a 401 invalidates the token and the next call refreshes it", async () => {
    let loads = 0;
    const { fetch, auth } = recordingFetch((call) => (call === 1 ? json({ code: "Expired" }, 401) : json({ value: [] })));
    const client = new FrontDoorClient({
      fetch,
      subscriptionId: SUB,
      maxRetries: 0,
      getToken: async () => {
        loads += 1;
        return `t${loads}`;
      },
    });
    await expect(client.call("FrontDoors_List")).rejects.toBeInstanceOf(ApiError);
    await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
    expect(loads).toBe(2);
    expect(auth).toEqual(["Bearer t1", "Bearer t2"]);
  });

  test("a failed token load is not cached", async () => {
    let loads = 0;
    const client = new FrontDoorClient({
      fetch: recordingFetch(() => json({ value: [] })).fetch,
      subscriptionId: SUB,
      getToken: async () => {
        loads += 1;
        if (loads === 1) {
          throw new Error("token endpoint down");
        }
        return "recovered";
      },
    });
    await expect(client.call("FrontDoors_List")).rejects.toThrow("token endpoint down");
    await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
    expect(loads).toBe(2);
  });

  test("concurrent callers all observe a rejected token load", async () => {
    let loads = 0;
    const client = new FrontDoorClient({
      fetch: recordingFetch(() => json({ value: [] })).fetch,
      subscriptionId: SUB,
      getToken: async () => {
        loads += 1;
        throw new Error("no credentials");
      },
    });
    const results = await Promise.allSettled([
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
      client.call("FrontDoors_List"),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(loads).toBe(1);
  });

  test("tokenSource exposes single-flight get and clear", async () => {
    let loads = 0;
    const source = tokenSource(async () => {
      loads += 1;
      return `s${loads}`;
    });
    const [a, b, c] = await Promise.all([source.get(), source.get(), source.get()]);
    expect([a, b, c]).toEqual(["s1", "s1", "s1"]);
    expect(loads).toBe(1);
    source.clear();
    expect(await source.get()).toBe("s2");
    expect(loads).toBe(2);
  });

  test("refresh after 401 is single-flight across concurrent retries", async () => {
    let loads = 0;
    let expired = true;
    const { fetch } = recordingFetch(() => (expired ? json({ code: "Expired" }, 401) : json({ value: [] })));
    const client = new FrontDoorClient({
      fetch,
      subscriptionId: SUB,
      maxRetries: 0,
      getToken: async () => {
        loads += 1;
        return `r${loads}`;
      },
    });
    await expect(client.call("FrontDoors_List")).rejects.toBeInstanceOf(ApiError);
    expired = false;
    await Promise.all([client.call("FrontDoors_List"), client.call("FrontDoors_List"), client.call("FrontDoors_List")]);
    expect(loads).toBe(2);
  });

  test("a token containing CRLF is rejected before any request", async () => {
    const { fetch, auth } = recordingFetch(() => json({ value: [] }));
    const client = new FrontDoorClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => "bad\r\ntoken",
    });
    await expect(client.call("FrontDoors_List")).rejects.toThrow("CRLF");
    expect(auth).toHaveLength(0);
  });

  test("no Authorization header is sent without a token source", async () => {
    const { fetch, auth } = recordingFetch(() => json({ value: [] }));
    const client = new FrontDoorClient({ fetch, subscriptionId: SUB });
    await client.call("FrontDoors_Get", { params: { resourceGroupName: RG, frontDoorName: FD } });
    expect(auth).toEqual([null]);
  });

  test("tokens are attached to mutating requests too", async () => {
    const { fetch, auth } = recordingFetch(() => new Response(null, { status: 202 }));
    const client = new FrontDoorClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => "write-token",
    });
    await client.call("FrontDoors_CreateOrUpdate", {
      params: { resourceGroupName: RG, frontDoorName: FD },
      body: { location: "westus" },
    });
    expect(auth).toEqual(["Bearer write-token"]);
  });
});
