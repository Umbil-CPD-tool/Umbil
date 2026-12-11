import { supabaseService } from "@/lib/supabaseService";
import {
  isActivationDeviceId,
  type ActivationEvent,
  type BlockReason,
} from "./activationEvents";

export type ActivationEventInput = {
  userId: string | null;
  event: ActivationEvent;
  deviceId: string | null;
  reason?: BlockReason | null;
  channel?: "web" | "app" | null;
};

const claimDevice = async (userId: string, deviceId: string): Promise<void> => {
  const { error } = await supabaseService
    .from("profiles")
    .update({ activation_device_id: deviceId })
    .eq("id", userId)
    .is("activation_device_id", null);
  if (error) {
    console.error("[Umbil] Could not link the browser to the account:", error.message);
  }
};

/** Writes one signup-to-first-question step. Failures are logged and never thrown. */
export const recordActivationEvent = async (input: ActivationEventInput): Promise<void> => {
  try {
    const deviceId = isActivationDeviceId(input.deviceId) ? input.deviceId : null;
    if (input.userId && deviceId) {
      await claimDevice(input.userId, deviceId);
    }

    const metadata: Record<string, string> = {};
    if (deviceId) metadata.device_id = deviceId;
    if (input.reason) metadata.reason = input.reason;
    if (input.channel) metadata.channel = input.channel;

    const { error } = await supabaseService.from("app_analytics").insert({
      user_id: input.userId,
      event_type: input.event,
      metadata,
    });
    if (error) {
      console.error("[Umbil] Activation event insert failed:", error.message);
    }
  } catch (error) {
    console.error("[Umbil] Activation event failed:", error instanceof Error ? error.message : error);
  }
};
