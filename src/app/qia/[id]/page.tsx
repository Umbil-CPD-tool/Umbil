"use client";

import { Suspense } from "react";
import { QiaWorkspace } from "@/components/qia/QiaWorkspace";

export default function QiaProjectPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 flex justify-center">
          <div className="animate-spin w-8 h-8 border-4 border-teal-500 rounded-full border-t-transparent" />
        </div>
      }
    >
      <QiaWorkspace />
    </Suspense>
  );
}
