import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient } from "../src/client";

describe("client construction", () => {
  test("defaults to the Twilio API origin", () => {
    const client = new OrchidClient();
    expect(client.baseUrl).toBe("https://api.twilio.com");
  });

  test("createClient honours a custom base URL without a trailing slash", () => {
    const client = createClient({ baseUrl: "https://proxy.test/twilio/" });
    const url = client.buildUrl("/healthcheck");
    expect(url.toString()).toBe("https://proxy.test/twilio/healthcheck");
  });
});
