// Free TCP ports for throwaway servers and browsers (the kernel hands one out for port 0), so parallel check runs never collide.
import { createServer } from "node:net";

/** @param {number} n @returns {Promise<number[]>} n different free loopback ports */
export async function freePorts(n) {
  const held = [], ports = [];
  for (let i = 0; i < n; i++) {
    const s = createServer();
    await new Promise((ok, no) => { s.once("error", no); s.listen(0, "127.0.0.1", () => ok(undefined)); });
    ports.push(/** @type {import("node:net").AddressInfo} */ (s.address()).port); held.push(s);
  }
  await Promise.all(held.map((s) => new Promise((ok) => s.close(() => ok(undefined)))));
  return ports;
}
