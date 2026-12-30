import type { Metadata } from "next";
import { Suspense } from "react";
import { MessRoomWorkspace } from "@/components/mess-room/MessRoomWorkspace";

export const metadata: Metadata = {
  title: "Mess Room",
  description:
    "The digital doctors' mess inside Umbil. Connect with clinicians, discuss clinical developments, share papers, and find academic collaborators.",
  robots: { index: false, follow: false },
};

export default function MessRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--umbil-brand-teal)] border-t-transparent" />
        </div>
      }
    >
      <MessRoomWorkspace />
    </Suspense>
  );
}
