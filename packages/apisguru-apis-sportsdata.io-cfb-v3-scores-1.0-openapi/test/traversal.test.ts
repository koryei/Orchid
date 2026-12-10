import { describe, expect, test } from "bun:test";
import { createClient } from "../src/client.js";

interface RecordedCall {
  url: string;
}

function makeFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL): Promise<Response> => {
    calls.push({ url: String(input) });
    return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("path parameter hardening", () => {
  test("rejects path traversal segments", () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.playersByTeam("../admin")).toThrow("Invalid path parameter");
    expect(() => client.gamesByDate("..")).toThrow("Invalid path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects empty path parameters", () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.schedules("")).toThrow('Path parameter "season" is required');
    expect(mock.calls.length).toBe(0);
  });

  test("encodes path parameters before building the URL", async () => {
    const mock = makeFetch();
    const client = createClient({ fetch: mock.fetch });

    await client.playersByTeam(" SF ");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/cfb/scores/JSON/Players/%20SF%20");
  });
});
