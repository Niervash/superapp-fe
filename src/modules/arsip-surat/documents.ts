import { downloadFile } from "../../lib/api";
import { ArsipSurat, rupiahSafeFilename } from "./types";

export type DocumentAction = "open" | "download";

export async function openOrDownloadArsipDocument(
  surat: ArsipSurat,
  action: DocumentAction
): Promise<void> {
  const blob = await downloadFile(`/arsip-surat/${surat.id}/dokumen`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  if (action === "open") {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  } else {
    link.download = rupiahSafeFilename(surat);
  }
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), action === "open" ? 60000 : 1500);
}
