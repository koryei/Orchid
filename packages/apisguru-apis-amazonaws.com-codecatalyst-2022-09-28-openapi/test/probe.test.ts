import { expect, test } from "bun:test";
import { CodeCatalystClient } from "../src/client";
import { chaosServer, delay, jsonResponse, neverResponds } from "./chaos-server";

test("a pre-aborted signal never reaches the network", async () => {
  const server = chaosServer(() => jsonResponse({ identity: "user-1" }));
  const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 2 });
  const controller = new AbortController();
  controller.abort();

  await expect(client.verifySession({ signal: controller.signal })).rejects.toThrow(/aborted/);
  expect(server.requests).toHaveLength(0);
});

test("an external abort cancels an in-flight request without retrying", async () => {
  const server = chaosServer(() => neverResponds());
  const client = new CodeCatalystClient({ baseUrl: server.baseUrl, maxRetries: 2 });
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 10);

  await expect(client.verifySession({ signal: controller.signal })).rejects.toThrow();
  await delay(20);
  expect(server.requests).toHaveLength(1);
});
