/** So viele Probleme zeigt die Liste; der Rest wird gezählt. */
const SHOWN = 10;

/**
 * Probleme einer abgelehnten Datei mit Feldpfad – zum Selbstkorrigieren oder um sie an die KI
 * zurückzugeben, die die Datei gebaut hat.
 */
export function ImportProblems({ problems }: { problems: { path: string; message: string }[] }) {
  if (!problems.length) return null;
  const rest = problems.length - SHOWN;
  return (
    <div className="import-problems">
      <ul>
        {problems.slice(0, SHOWN).map((problem, index) => (
          <li key={`${problem.path}-${index}`}>
            <code>{problem.path}</code>: {problem.message}
          </li>
        ))}
      </ul>
      {rest > 0 ? <p>… und {rest} weitere</p> : null}
    </div>
  );
}
