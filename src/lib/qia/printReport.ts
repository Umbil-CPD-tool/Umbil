const PRINT_FRAME_ID = "qia-print-frame";

const removePrintFrame = () => {
  document.getElementById(PRINT_FRAME_ID)?.remove();
};

export const printQiaReportHtml = (html: string, docTitle: string) => {
  removePrintFrame();

  const iframe = document.createElement("iframe");
  iframe.id = PRINT_FRAME_ID;
  iframe.title = docTitle;
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDoc = iframe.contentDocument;
  if (!frameWindow || !frameDoc) {
    iframe.remove();
    alert("Could not open the print view. Please use Download PDF instead.");
    return;
  }

  const cleanup = () => {
    iframe.remove();
  };

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  window.setTimeout(() => {
    frameWindow.focus();
    frameWindow.print();
  }, 400);
  window.setTimeout(cleanup, 60_000);
};
