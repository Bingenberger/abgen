/** Prüft die gezeichneten Blätter vor dem Druck auf tatsächlichen Inhaltsverlust. */
export function layoutWarnings(root: ParentNode = document): string[] {
  const warnings: string[] = [];
  root.querySelectorAll<HTMLElement>('.sheet').forEach((sheet, pageIndex) => {
    const header = sheet.querySelector('.ab-frame-header')?.getBoundingClientRect();
    const footer = sheet.querySelector('.ab-frame-footer')?.getBoundingClientRect();
    sheet.querySelectorAll<HTMLElement>('[data-item-id]').forEach((item, index) => {
      const bounds = item.getBoundingClientRect();
      const overlaps = (other: DOMRect | undefined) =>
        other &&
        bounds.left < other.right &&
        bounds.right > other.left &&
        bounds.top < other.bottom &&
        bounds.bottom > other.top;
      if (overlaps(header) || overlaps(footer))
        warnings.push(
          `Seite ${pageIndex + 1}, Feld ${index + 1}: überlagert die Kopf- oder Fußzeile.`,
        );
      const clipped = [...item.querySelectorAll<HTMLElement>('.ab-field')].some(
        (field) =>
          field.scrollHeight > field.clientHeight + 2 || field.scrollWidth > field.clientWidth + 2,
      );
      if (clipped)
        warnings.push(
          `Seite ${pageIndex + 1}, Feld ${index + 1}: Inhalt wird möglicherweise abgeschnitten. Feld vergrößern oder weniger Aufgaben wählen.`,
        );
    });
  });
  return warnings;
}
