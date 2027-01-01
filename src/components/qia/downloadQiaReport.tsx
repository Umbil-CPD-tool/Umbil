"use client";

import { pdf } from "@react-pdf/renderer";
import type { QiaReport } from "@/lib/qia/report";
import { QiaReportPdf } from "./QiaReportPdf";

export const downloadQiaReport = async (report: QiaReport) => {
  const blob = await pdf(<QiaReportPdf report={report} />).toBlob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${report.docTitle}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};
