import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact the Umbil team for support, billing, or product feedback.",
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
