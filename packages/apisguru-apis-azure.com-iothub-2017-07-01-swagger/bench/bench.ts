import { IotHubClient } from "../src/client";

const client = new IotHubClient();
const params = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "hub" };

function iterations(fn: () => void, ms: number): number {
  let count = 0;
  const end = Date.now() + ms;
  while (Date.now() < end) {
    fn();
    count += 1;
  }
  return count;
}

const template = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}";
const windowMs = 200;
const total = iterations(() => {
  client.expandPath(template, params);
}, windowMs);
const opsPerSec = Math.round((total / windowMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: total }));
