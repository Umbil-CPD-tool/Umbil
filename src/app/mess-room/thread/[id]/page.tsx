import type { Metadata } from "next";
import { MessThreadView } from "@/components/mess-room/MessThreadView";

export const metadata: Metadata = {
  title: "Mess Room Thread",
  robots: { index: false, follow: false },
};

export default async function MessThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MessThreadView threadId={id} />;
}
