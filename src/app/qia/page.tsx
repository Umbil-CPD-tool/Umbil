"use client";

import { QiaDashboard } from "@/components/qia/QiaDashboard";

export default function QiaDashboardPage() {
  return (
    <section className="bg-[var(--umbil-bg)] min-h-screen">
      <div className="container mx-auto max-w-[1000px] px-5 py-8 pb-20">
        <QiaDashboard />
      </div>
    </section>
  );
}
