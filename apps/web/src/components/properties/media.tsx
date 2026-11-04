import { useRef, useState } from 'react';
import type {
  AudioItem,
  Differentiation,
  Item,
  LinkItem,
  PictogramItem,
  QrItem,
} from '@abgen/model';
import { setItemProperty } from '../../state/actions.js';
import { Checkbox, Select } from './shared.js';

/**
 * Einstellungen der Medienfelder (Phase 7.4/7.5): QR-Code, Link und
 * Vorlese-Feld. Töne lassen sich hochladen oder im Browser aufnehmen.
 */

export function QrProperties({ item }: { item: QrItem }) {
  return (
    <label className="field">
      <span>Inhalt (Adresse oder Text)</span>
      <input
        aria-label="Inhalt"
        value={item.content}
        onChange={(event) =>
          setItemProperty([item.id], 'content' as keyof Item, event.target.value as never)
        }
      />
    </label>
  );
}

export function LinkProperties({ item }: { item: LinkItem }) {
  const set = <K extends keyof LinkItem>(key: K, value: LinkItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  return (
    <>
      <label className="field">
        <span>Adresse</span>
        <input
          aria-label="Adresse"
          value={item.url}
          onChange={(event) => set('url', event.target.value)}
        />
      </label>
      <label className="field">
        <span>Beschriftung</span>
        <input
          aria-label="Beschriftung"
          value={item.label ?? ''}
          onChange={(event) => set('label', event.target.value)}
        />
      </label>
      <Select
        label="Sicherheit"
        value={item.security}
        options={[
          { value: 'confirm', label: 'nachfragen' },
          { value: 'open', label: 'direkt öffnen' },
          { value: 'allowlist', label: 'nur erlaubte Seiten' },
        ]}
        onChange={(security) => set('security', (security ?? 'confirm') as LinkItem['security'])}
      />
    </>
  );
}

export function AudioProperties({ item }: { item: AudioItem }) {
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const set = <K extends keyof AudioItem>(key: K, value: AudioItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  /** Tondatei hochladen und als Asset speichern. */
  const upload = async (file: File) => {
    const body = new FormData();
    body.set('file', file);
    body.set('name', file.name);
    body.set('license.spdx', 'own');
    body.set('license.author', 'Aufnahme im Unterricht');
    body.set('license.attributionRequired', 'false');
    const response = await fetch('/api/assets', {
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      credentials: 'same-origin',
      body,
    });
    if (!response.ok) {
      setProblem('Der Ton ließ sich nicht speichern.');
      return;
    }
    const result = (await response.json()) as { asset: { id: string } };
    set('soundAssetId', result.asset.id);
    setProblem(null);
  };

  /** Im Browser aufnehmen (Phase 7.4). */
  const record = async () => {
    if (recording) {
      recorder.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const media = new MediaRecorder(stream);
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks, { type: media.mimeType || 'audio/webm' });
        void upload(new File([blob], 'aufnahme.webm', { type: blob.type }));
      };
      recorder.current = media;
      media.start();
      setRecording(true);
      setProblem(null);
    } catch {
      setProblem('Das Mikrofon ist nicht verfügbar.');
    }
  };

  return (
    <>
      <label className="field">
        <span>Vorlesetext</span>
        <textarea
          aria-label="Vorlesetext"
          rows={3}
          value={item.speechText ?? ''}
          onChange={(event) => set('speechText', event.target.value)}
        />
      </label>

      <label className="field">
        <span>Sprache</span>
        <input
          aria-label="Sprache"
          value={item.lang}
          onChange={(event) => set('lang', event.target.value)}
        />
      </label>

      <Checkbox
        label="Unsichtbare Tippfläche"
        checked={item.invisible}
        onChange={(invisible) => set('invisible', invisible)}
      />

      <div className="button-row">
        <button type="button" onClick={() => fileInput.current?.click()}>
          Ton hochladen
        </button>
        <button type="button" onClick={() => void record()}>
          {recording ? 'Aufnahme beenden' : 'Aufnehmen'}
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="audio/*"
        aria-label="Tondatei"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          event.target.value = '';
        }}
      />
      {item.soundAssetId ? <p className="hint">Ein eigener Ton ist hinterlegt.</p> : null}
      {problem ? (
        <p className="error" role="alert">
          {problem}
        </p>
      ) : null}
    </>
  );
}

/** Symbole für Arbeitsaufträge (Phase 8.2). */
const PICTOGRAMS: { value: PictogramItem['symbol']; label: string }[] = [
  { value: 'cut', label: 'Ausschneiden' },
  { value: 'glue', label: 'Aufkleben' },
  { value: 'paint', label: 'Anmalen' },
  { value: 'read', label: 'Lesen' },
  { value: 'write', label: 'Schreiben' },
  { value: 'listen', label: 'Zuhören' },
  { value: 'speak', label: 'Sprechen' },
  { value: 'partner', label: 'Partnerarbeit' },
  { value: 'group', label: 'Gruppenarbeit' },
  { value: 'think', label: 'Nachdenken' },
  { value: 'check', label: 'Kontrollieren' },
  { value: 'computer', label: 'Am Gerät' },
];

export function PictogramProperties({ item }: { item: PictogramItem }) {
  const set = <K extends keyof PictogramItem>(key: K, value: PictogramItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  return (
    <>
      <Select
        label="Symbol"
        presentation="choices"
        value={item.symbol}
        options={PICTOGRAMS.map((entry) => ({ value: entry.value, label: entry.label }))}
        onChange={(symbol) => {
          const next = (symbol ?? 'cut') as PictogramItem['symbol'];
          set('symbol', next);
          // Beschriftung mitziehen, solange sie der Vorgabe entspricht.
          const label = PICTOGRAMS.find((entry) => entry.value === next)?.label;
          if (label && PICTOGRAMS.some((entry) => entry.label === item.label)) {
            set('label', label);
          }
        }}
      />
      <label className="field">
        <span>Beschriftung</span>
        <input
          aria-label="Beschriftung"
          value={item.label ?? ''}
          onChange={(event) => set('label', event.target.value)}
        />
      </label>
    </>
  );
}

/** Differenzierungsstufe eines Feldes (Phase 8.2). */
export function DifferentiationSection({ items }: { items: Item[] }) {
  const item = items[0];
  if (!item || items.length > 1) return null;
  const level = item.differentiation ?? 'none';

  return (
    <Select
      label="Niveau"
      value={level}
      options={[
        { value: 'none', label: 'für alle' },
        { value: 'basic', label: 'Grundniveau ★' },
        { value: 'standard', label: 'mittleres Niveau ★★' },
        { value: 'advanced', label: 'erweitertes Niveau ★★★' },
      ]}
      onChange={(value) =>
        setItemProperty(
          [item.id],
          'differentiation' as keyof Item,
          (value ?? 'none') as Differentiation as never,
        )
      }
    />
  );
}

/** Tafelbild-Verhalten eines Feldes (Phase 7.6). */
export function BoardSection({ items }: { items: Item[] }) {
  const item = items[0];
  if (!item || items.length > 1) return null;
  const board = item.board ?? { movable: false, visibleAtStart: true, toggleOnTap: false };

  const set = (patch: Partial<typeof board>) => {
    setItemProperty([item.id], 'board' as keyof Item, { ...board, ...patch } as never);
  };

  return (
    <fieldset>
      <legend>Tafelbild</legend>
      <Checkbox
        label="Beweglich"
        checked={board.movable}
        onChange={(movable) => set({ movable })}
      />
      <Checkbox
        label="Beim Start sichtbar"
        checked={board.visibleAtStart}
        onChange={(visibleAtStart) => set({ visibleAtStart })}
      />
      <Checkbox
        label="Sichtbarkeit per Antippen"
        checked={board.toggleOnTap}
        onChange={(toggleOnTap) => set({ toggleOnTap })}
      />
    </fieldset>
  );
}
