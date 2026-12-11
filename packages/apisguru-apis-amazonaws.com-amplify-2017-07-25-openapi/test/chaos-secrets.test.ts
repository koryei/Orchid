import { describe, expect, test } from "bun:test";
import { AmplifyClient, AmplifyApiError } from "../src/client";
import { MockServer, jsonReply } from "./mock-server";

const APP_ID = "d1abcdefghijkl";

describe("chaos: credentials survive the retry loop", () => {
  test("a Bearer token is still redacted after a retried request", async () => {
    const server = new MockServer().start();
    try {
      const token = "rotated-token-abcdef123456";
      server.push(
        jsonReply({}, 503),
        jsonReply({ message: `denied for ${token}`, token }, 401)
      );
      const client = new AmplifyClient({
        baseUrl: server.url,
        headers: { Authorization: `Bearer ${token}` },
        maxRetries: 1,
      });

      let caught: unknown;
      try {
        await client.getApp(APP_ID);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(AmplifyApiError);
      const apiError = caught as AmplifyApiError;
      expect(apiError.status).toBe(401);
      expect(apiError.message).not.toContain(token);
      expect(JSON.stringify(apiError.body)).not.toContain(token);
      expect(server.requests).toHaveLength(2);
    } finally {
      server.stop();
    }
  });
});
