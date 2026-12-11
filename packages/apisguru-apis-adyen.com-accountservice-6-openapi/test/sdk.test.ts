import { describe, expect, test } from "bun:test";
import { AccountApiError, AccountServiceClient, createClient } from "../src/client";
import { BASE, captureError, json, mockFetch } from "./helpers";

describe("SDK basics", () => {
  test("createClient returns a configured client", () => {
    const client = createClient({ baseUrl: "https://example.test/v6" });
    expect(client).toBeInstanceOf(AccountServiceClient);
    expect(client.buildUrl("/closeAccount")).toBe("https://example.test/v6/closeAccount");
  });

  test("a POST carries the JSON body and default headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ resultCode: "Success" }));
    const client = new AccountServiceClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.createAccountHolder({
      accountHolderCode: "AH1",
      legalEntity: "Business",
      accountHolderDetails: { address: { country: "US" } },
    });

    expect(res.resultCode).toBe("Success");
    const call = calls[0];
    expect(call?.url).toBe(`${BASE}/createAccountHolder`);
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("X-API-Key")).toBe("test-key");
    expect(JSON.parse(call?.body ?? "{}").accountHolderCode).toBe("AH1");
  });

  test("non-2xx responses raise AccountApiError with the parsed body", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "702", status: 400 }, 400));
    const client = new AccountServiceClient({ fetch });
    const error = await captureError(() => client.getTaxForm({ accountHolderCode: "AH1" }));
    expect(error).toBeInstanceOf(AccountApiError);
    expect((error as AccountApiError).status).toBe(400);
  });

  test("closeStores posts the store list", async () => {
    const { fetch, calls } = mockFetch(() => json({ resultCode: "Success" }));
    const client = new AccountServiceClient({ fetch });
    await client.closeStores({ accountHolderCode: "AH1", stores: ["S1", "S2"] });
    expect(JSON.parse(calls[0]?.body ?? "{}").stores).toEqual(["S1", "S2"]);
  });
});
