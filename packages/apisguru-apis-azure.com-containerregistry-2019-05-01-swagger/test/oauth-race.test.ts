import { describe, expect, test } from "bun:test";
import { TokenSource, authorizedFetch } from "../src/auth";
import type { FetchLike } from "../src/client";
import { json } from "./mock-server";

const deferred = (): { promise: Promise<void>; resolve: () => void } => {
  let release: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, resolve: release };
};

describe("oauth: single-flight refresh", () => {
  test("ten concurrent 401s trigger exactly one refresh", async () => {
    const counter = { calls: 0 };
    const source = new TokenSource(async () => {
      counter.calls += 1;
      return counter.calls === 1 ? "stale" : `fresh-${counter.calls}`;
    });
    const seen: string[] = [];
    const base: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      return header === "Bearer stale" ? new Response("expired", { status: 401 }) : json({ ok: true });
    };
    const fetchImpl = authorizedFetch(base, source);
    const responses = await Promise.all(Array.from({ length: 10 }, () => fetchImpl("http://localhost/x")));
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(counter.calls).toBe(2);
    expect(seen.filter((header) => header === "Bearer stale")).toHaveLength(10);
    expect(seen.filter((header) => header === "Bearer fresh-2")).toHaveLength(10);
  });

  test("concurrent callers share one in-flight provider invocation", async () => {
    const counter = { calls: 0 };
    const gate = deferred();
    const source = new TokenSource(async () => {
      counter.calls += 1;
      await gate.promise;
      return "shared-token";
    });
    const pending = Array.from({ length: 8 }, () => source.get());
    expect(counter.calls).toBe(1);
    gate.resolve();
    const tokens = await Promise.all(pending);
    expect(new Set(tokens)).toEqual(new Set(["shared-token"]));
    expect(counter.calls).toBe(1);
  });

  test("a later get reuses the cached token without refreshing", async () => {
    const counter = { calls: 0 };
    const source = new TokenSource(async () => {
      counter.calls += 1;
      return `token-${counter.calls}`;
    });
    expect(await source.get()).toBe("token-1");
    expect(await source.get()).toBe("token-1");
    expect(counter.calls).toBe(1);
  });

  test("a failed refresh clears the pending promise so the next call retries", async () => {
    const counter = { calls: 0 };
    const source = new TokenSource(async () => {
      counter.calls += 1;
      if (counter.calls === 1) {
        throw new Error("identity provider unavailable");
      }
      return "recovered";
    });
    await expect(source.get()).rejects.toThrow("identity provider unavailable");
    expect(await source.get()).toBe("recovered");
    expect(counter.calls).toBe(2);
  });

  test("invalidate only drops the token that actually expired", async () => {
    const counter = { calls: 0 };
    const source = new TokenSource(async () => {
      counter.calls += 1;
      return `token-${counter.calls}`;
    });
    const first = await source.get();
    source.invalidate("some-other-token");
    expect(await source.get()).toBe(first);
    expect(counter.calls).toBe(1);
    source.invalidate(first);
    expect(await source.get()).toBe("token-2");
    expect(counter.calls).toBe(2);
  });

  test("refresh(used) is single-flight even when many callers pass the stale token", async () => {
    const counter = { calls: 0 };
    let gate = deferred();
    const source = new TokenSource(async () => {
      counter.calls += 1;
      const issued = counter.calls;
      await gate.promise;
      return `token-${issued}`;
    });
    const firstPending = source.get();
    gate.resolve();
    const first = await firstPending;
    expect(first).toBe("token-1");

    gate = deferred();
    const racing = Array.from({ length: 5 }, () => source.refresh(first));
    expect(counter.calls).toBe(2);
    gate.resolve();
    const tokens = await Promise.all(racing);
    expect(new Set(tokens)).toEqual(new Set(["token-2"]));
    expect(counter.calls).toBe(2);
  });

  test("a 401 storm still succeeds for every caller with one refresh", async () => {
    const counter = { calls: 0 };
    const source = new TokenSource(async () => {
      counter.calls += 1;
      return `token-${counter.calls}`;
    });
    const base: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization");
      return header === "Bearer token-1" ? new Response("expired", { status: 401 }) : json({ value: [] });
    };
    const fetchImpl = authorizedFetch(base, source);
    const responses = await Promise.all(Array.from({ length: 6 }, () => fetchImpl("http://localhost/y")));
    expect(responses.every((response) => response.ok)).toBe(true);
    expect(counter.calls).toBe(2);
  });

  test("non-401 responses never trigger a refresh", async () => {
    const counter = { calls: 0 };
    const source = new TokenSource(async () => {
      counter.calls += 1;
      return "only";
    });
    const fetchImpl = authorizedFetch(async () => json({ value: [] }), source);
    await fetchImpl("http://localhost/z");
    await fetchImpl("http://localhost/z");
    expect(counter.calls).toBe(1);
  });
});
