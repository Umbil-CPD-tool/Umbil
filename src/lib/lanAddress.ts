import os from "os";

const isPrivateIPv4 = (address: string): boolean =>
  address.startsWith("10.") ||
  address.startsWith("192.168.") ||
  /^172\.(1[6-9]|2\d|3[0-1])\./.test(address);

/** Address a phone on the same Wi-Fi can use to reach this computer. */
export const firstPrivateIPv4 = (): string | null => {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const entry of entries ?? []) {
      const family = entry.family as string | number;
      const isIpv4 = family === "IPv4" || family === 4;
      if (isIpv4 && !entry.internal && isPrivateIPv4(entry.address)) return entry.address;
    }
  }
  return null;
};
