import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { ALL_REASONS, CHAOS_MATRIX } from "./chaos-matrix";

describe("chaos: stateful mock matrix", () => {
  test("the matrix covers every required chaos family at least twice", () => {
    expect(CHAOS_MATRIX.length).toBeGreaterThanOrEqual(12);
    for (const reason of ALL_REASONS) {
      const matching = CHAOS_MATRIX.filter((scenario) => scenario.reason === reason);
      expect(matching.length).toBeGreaterThanOrEqual(2);
    }
  });

  test("every scenario replays deterministically through the SDK", async () => {
    for (const scenario of CHAOS_MATRIX) {
      const outcome = await scenario.run();
      expect(outcome).toBe(scenario.expected);
    }
  });

  test("scenario names are unique so failures point at one case", () => {
    const names = CHAOS_MATRIX.map((scenario) => scenario.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("no scenario leaks the bearer token into its error text", async () => {
    for (const scenario of CHAOS_MATRIX) {
      const leaked = await scenario.leakCheck();
      expect(leaked).toBe(false);
    }
  });

  test("the client used by the matrix keeps the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    expect(client.buildUrl("/providers/Microsoft.TimeSeriesInsights/operations").origin).toBe(
      "https://management.azure.com"
    );
  });
});
