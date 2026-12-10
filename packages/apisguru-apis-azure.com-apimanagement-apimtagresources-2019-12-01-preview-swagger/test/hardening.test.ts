/**
 * Cancellation, timeout and path-template resolution coverage for the SDK.
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { SERVICE_TEMPLATE, abortableFetch } from "./fixtures";

describe("cancellation and timeouts", () => {
  test("an aborted signal rejects the in-flight request", async () => {
    const client = new OrchidClient({
      fetch: abortableFetch("aborted"),
      subscriptionId: "subid",
      maxRetries: 0,
    });
    const controller = new AbortController();
    const pending = client.tagResourceListByService(
      { resourceGroupName: "rg1", serviceName: "svc" },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("times out slow requests", async () => {
    const client = new OrchidClient({
      fetch: abortableFetch("timed out"),
      subscriptionId: "subid",
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(
      client.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("timed out");
  });
});

describe("path template resolution", () => {
  test("leaves unknown placeholders untouched and encodes known ones", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    const resolved = client.resolvePath(SERVICE_TEMPLATE, {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(resolved).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/{serviceName}"
    );
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      client.resolvePath(SERVICE_TEMPLATE, {
        subscriptionId: "subid",
        resourceGroupName: "",
        serviceName: "svc",
      })
    ).toThrow("Path parameter must not be empty");
  });
});
