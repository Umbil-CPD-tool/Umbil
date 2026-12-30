import type { Metadata } from "next";
import { MessProfileView } from "@/components/mess-room/MessProfileView";

export const metadata: Metadata = {
  title: "Clinician Profile · Mess Room",
  robots: { index: false, follow: false },
};

export default async function MessProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  return <MessProfileView handle={handle} />;
}
