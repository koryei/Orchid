import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

describe("path parameter handling", () => {
  test("every placeholder present in a path is required by buildUrl", () => {
    const client = new OrchidClient();
    const path = "/2010-04-01/Accounts/{AccountSid}/Calls/{Sid}.json";
    expect(() => client.buildUrl(path, {})).toThrow("Missing path parameter: AccountSid");
    expect(() => client.buildUrl(path, { AccountSid: "AC1" })).toThrow("Missing path parameter: Sid");
    const url = client.buildUrl(path, { AccountSid: "AC1", Sid: "CA2" });
    expect(url.pathname).toBe("/2010-04-01/Accounts/AC1/Calls/CA2.json");
  });

  test("placeholders are percent-encoded so they cannot escape the path", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/2010-04-01/Accounts/{AccountSid}/Calls/{Sid}.json", {
      AccountSid: "AC1",
      Sid: "../../Keys/SK1",
    });
    expect(url.pathname).toBe("/2010-04-01/Accounts/AC1/Calls/..%2F..%2FKeys%2FSK1.json");
  });
});
