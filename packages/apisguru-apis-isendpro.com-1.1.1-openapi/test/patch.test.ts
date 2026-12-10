import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

describe("query parameter serialization", () => {
  test("delListeNoire forwards keyid, delListeNoire and num", async () => {
    const { fetch, calls } = mockFetch(() => new Response('{"etat":{}}', { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.delListeNoire({ keyid: "abc", delListeNoire: "1", num: "0612345678" });
    const url = calls[0]?.url;
    expect(calls[0]?.method).toBe("POST");
    expect(url?.pathname).toBe("/cgi-bin/dellistenoire");
    expect(url?.searchParams.get("keyid")).toBe("abc");
    expect(url?.searchParams.get("delListeNoire")).toBe("1");
    expect(url?.searchParams.get("num")).toBe("0612345678");
  });

  test("getListeNoire returns the zipped blacklist payload as text", async () => {
    const { fetch, calls } = mockFetch(() => new Response("zip-bytes", { status: 200 }));
    const client = new OrchidClient({ fetch, keyid: "k" });
    const payload = await client.getListeNoire({ getListeNoire: "1" });
    expect(payload).toBe("zip-bytes");
    const url = calls[0]?.url;
    expect(url?.searchParams.get("keyid")).toBe("k");
    expect(url?.searchParams.get("getListeNoire")).toBe("1");
  });

  test("missing keyid is reported before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getCredit({ credit: "1" })).rejects.toThrow("Missing required keyid");
    expect(calls).toHaveLength(0);
  });

  test("del_liste_noire MCP handler runs the SDK call", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ etat: { etat: [{ listeNoire: "OK", tel: "0612345678" }] } }), {
          status: 200,
        })
    );
    const tools = createMcpTools(new OrchidClient({ fetch, keyid: "k" }));
    const tool = tools.find((entry) => entry.name === "del_liste_noire");
    if (!tool) {
      throw new Error("del_liste_noire tool missing");
    }
    const result = await tool.handler({ delListeNoire: "1", num: "0612345678" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("listeNoire");
  });
});
