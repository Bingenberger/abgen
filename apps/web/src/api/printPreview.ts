/** Open synchronously to keep the browser's popup permission, navigate after saving. */
export async function openPrintPreview(
  url: string,
  beforeOpen?: () => Promise<void> | void,
): Promise<void> {
  const preview = window.open('about:blank', '_blank');
  if (!preview) throw new Error('Bitte erlaube Pop-ups, um die Druckvorschau zu öffnen.');
  preview.opener = null;
  try {
    await beforeOpen?.();
    preview.location.href = url;
  } catch (cause) {
    preview.close();
    throw cause;
  }
}
