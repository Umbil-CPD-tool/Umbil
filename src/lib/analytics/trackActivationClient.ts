"use client";

import { supabase } from "@/lib/supabase";
import { getDeviceId } from "@/lib/store/usage";
import { isActivationDeviceId, type ActivationEvent, type BlockReason } from "./activationEvents";

/** Fire-and-forget. A failed beacon must not block signup or the ask box. */
export const trackActivationEvent = (
  event: ActivationEvent,
  details: { reason?: BlockReason } = {}
) => {
  void (async () => {
    try {
      const deviceId = getDeviceId();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      await fetch("/api/analytics/activation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(isActivationDeviceId(deviceId) ? { "x-device-id": deviceId } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          event,
          channel: "web",
          ...(details.reason ? { reason: details.reason } : {}),
        }),
        keepalive: true,
      });
    } catch {
      // Analytics must not affect the page the clinician is on.
    }
  })();
};
