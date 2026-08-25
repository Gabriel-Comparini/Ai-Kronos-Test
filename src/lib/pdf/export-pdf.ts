import { renderToBuffer } from "@react-pdf/renderer";
import { KronosPdfDocument } from "./document";
import type { PdfDocumentModel } from "./types";

export async function generateSchedulePdf(model: PdfDocumentModel): Promise<Buffer> {
  return renderToBuffer(KronosPdfDocument({ model }));
}

export const PDF_CONTENT_TYPE = "application/pdf";

export function buildPdfFilename(scope: string, scheduleName: string): string {
  const slug = scheduleName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `kronos-horario-${scope}${slug ? `-${slug}` : ""}.pdf`;
}
