import Constants from "expo-constants";

const teachingApiReady = async (origin: string, id: string): Promise<boolean> => {
  try {
    const response = await fetch(`${origin}/api/public/teaching-feedback?id=${id}`, {
      headers: { Accept: "application/json" },
    });
    const type = response.headers.get("content-type") || "";
    return type.includes("application/json");
  } catch {
    return false;
  }
};

const devMachineOrigin = (): string | null => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost ||
    "";
  const host = hostUri.split(":")[0];
  if (!host || host === "localhost" || host === "127.0.0.1") return null;
  return `http://${host}:3000`;
};

/**
 * Learner links must open a site that actually serves the teaching form.
 * The live site is used once that page is published. Until then, a phone on the
 * same Wi-Fi can open the local preview running on the development computer.
 */
export const resolveTeachingShareOrigin = async (apiUrl: string, id: string): Promise<string> => {
  const configured = apiUrl.replace(/\/$/, "");
  if (configured && (await teachingApiReady(configured, id))) return configured;

  const local = devMachineOrigin();
  if (local && (await teachingApiReady(local, id))) return local;

  return configured || "https://umbil.co.uk";
};
