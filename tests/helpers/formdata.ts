/* Build a FormData for server-action tests. Strings and File values supported. */
export function makeFormData(obj: Record<string, string | File | undefined>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    fd.append(k, v);
  }
  return fd;
}

export function fakeFile(name = "scan.pdf", type = "application/pdf", content = "%PDF-1.4 test") {
  return new File([content], name, { type });
}
