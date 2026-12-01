import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument } from '@abgen/model';
import { PageView } from './components/PageView.js';
import { FIELD_CSS } from './styles.js';

describe('Stil der Übungen', () => {
  it('das Blatt trägt den Stil als Attribut', () => {
    const document = createDocument({ seed: 1, now: new Date(0) });
    expect(renderToStaticMarkup(<PageView document={document} pageIndex={0} />)).toContain(
      'data-task-style="friendly"',
    );
  });

  it('ältere Blätter ohne Angabe sind klassisch', () => {
    const base = createDocument({ seed: 1, now: new Date(0) });
    const setup = { ...base.setup };
    delete setup.taskStyle;
    const html = renderToStaticMarkup(<PageView document={{ ...base, setup }} pageIndex={0} />);
    expect(html).toContain('data-task-style="classic"');
  });

  it('Freundlich und Bunt haben eigene Regeln, Klassisch bleibt unverändert', () => {
    expect(FIELD_CSS).toContain("[data-task-style='friendly']");
    expect(FIELD_CSS).toContain("[data-task-style='colorful']");
    expect(FIELD_CSS).not.toContain("[data-task-style='classic']");
  });
});
