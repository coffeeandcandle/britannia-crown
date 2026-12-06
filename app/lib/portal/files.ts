// Shared rules for files staff upload to the portal (family documents and team documents).
export const MAX_BYTES = 4 * 1024 * 1024; // Vercel limits a request to about 4.5 MB.
export const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  rtf: "application/rtf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
};

// A quick check that the bytes match the extension for the common types.
export function looksRight(ext: string, b: Buffer) {
  if (ext === "pdf") return b.subarray(0, 4).toString() === "%PDF";
  if (ext === "png") return b.subarray(1, 4).toString() === "PNG";
  if (ext === "jpg" || ext === "jpeg") return b[0] === 0xff && b[1] === 0xd8;
  return true;
}

