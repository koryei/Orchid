import { expect, test } from "bun:test";
import { IxApiClient, type FetchLike } from "../src/client";

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify({ status: "pass" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

test("health call resolves through the hardened request pipeline", async () => {
  const client = new IxApiClient({ fetch: fetchImpl });
  const value = await client.apiHealthRead();
  expect(value).toEqual({ status: "pass" });
});
