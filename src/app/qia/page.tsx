import { redirect } from "next/navigation";

export default function QiaDashboardPage() {
  redirect("/psq?tab=qia");
}
