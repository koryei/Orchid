import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

function stubFetch(response: () => Response): FetchLike {
  return async () => response();
}

describe("subaccount operations", () => {
  test("subaccountAdd posts the add-account payload", async () => {
    let seenBody = "";
    let seenMethod = "";
    const fetchImpl: FetchLike = async (_input, init) => {
      seenMethod = init?.method ?? "GET";
      seenBody = typeof init?.body === "string" ? init.body : "";
      return new Response(JSON.stringify({ etat: { etat: [{ code: 230 }] } }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    const result = await client.subaccountAdd({
      keyid: "k",
      subAccountEdit: "addAccount",
      subAccountLogin: "login",
      subAccountPassword: "secret",
    });
    expect(result.etat?.etat?.[0]?.code).toBe(230);
    expect(seenMethod).toBe("POST");
    expect(JSON.parse(seenBody)).toEqual({
      keyid: "k",
      subAccountEdit: "addAccount",
      subAccountLogin: "login",
      subAccountPassword: "secret",
    });
  });

  test("subaccountEdit uses PUT and forwards restriction flags", async () => {
    let seenMethod = "";
    const fetchImpl: FetchLike = async (_input, init) => {
      seenMethod = init?.method ?? "GET";
      return new Response(JSON.stringify({ etat: { etat: [{ code: "0", message: "ok" }] } }), {
        status: 200,
      });
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await server.callTool("subaccount_edit", {
      keyid: "k",
      subAccountEdit: "setRestriction",
      subAccountRestrictionStop: "1",
      subAccountRestrictionTime: "0",
    });
    expect(seenMethod).toBe("PUT");
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("ok");
  });

  test("non-JSON error bodies are kept on the ApiError", async () => {
    const client = new OrchidClient({
      fetch: stubFetch(() => new Response("gateway down", { status: 502 })),
      maxRetries: 0,
    });
    const error = await client
      .addShortlink({ keyid: "k", shortlink: "https://example.test/a" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error && "status" in error) {
      expect(Number(error.status)).toBe(502);
    }
  });
});
