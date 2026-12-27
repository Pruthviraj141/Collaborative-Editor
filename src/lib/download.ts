export function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportFilename(title: string, extension: string) {
  const name = title.replace(/[<>:"/\\|?*\p{Cc}]/gu, "_").trim().slice(0, 100).replace(/[. ]+$/, "");
  return `${name || "Untitled"}.${extension}`;
}
