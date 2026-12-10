import { OrchidClient } from "../src/client";

const client = new OrchidClient();
const iterations = 20_000;
const started = performance.now();
for (let i = 0; i < iterations; i += 1) {
  client.buildUrl(`/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg${i % 10}`, {
    "api-version": "2019-04-01",
  });
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
