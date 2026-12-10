// Instagram-Reel im Hochformat: Schlagzeile oben, App-Ausschnitt (4:5) in der Mitte, Abspann mit
// Logo und Adresse. Schnitte und Einblendungen fallen auf Schläge der Musik (reels/vorbereiten.mjs).
import { loadFont } from "@remotion/google-fonts/SourceSans3";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Freeze,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const { fontFamily } = loadFont("normal", { weights: ["600", "700", "800"], subsets: ["latin", "latin-ext"] });

const FARBE = {
  akzent: "#1f5fbf",
  akzentDunkel: "#143f80",
  hintergrund: "#f4f5f7",
  koralle: "#ef6f6c",
  mint: "#47b39d",
};
export const ADRESSE = "abgen.foerster.rocks";

const KARTE = { x: 100, y: 560, b: 880, h: 1100 }; // 4:5

type Ausschnitt = { x: number; y: number; b: number; h: number };
type Clip =
  | { video: string; von: number; ab: number; laenge: number; tempo: number; ausschnitt: Ausschnitt; zeile: string | null }
  | { bild: string; ab: number; laenge: number; zeile: string | null }
  | { chat: 1 | 2 | 3; ab: number; laenge: number; zeile: string | null };
type ChatText = { anhang: string; anhangInfo: string; auftrag: string; antwort: string; datei: string };
export type ReelPlan = {
  name: string;
  schlagzeile: string;
  chat?: ChatText;
  musik: string;
  musikAb: number;
  dauer: number;
  schlaege: number[];
  clips: Clip[];
  abspann: { ab: number; laenge: number };
};

const Logo: React.FC<{ groesse: number }> = ({ groesse }) => (
  <span style={{ fontSize: groesse, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
    <span style={{ color: FARBE.koralle }}>ab</span>
    <span style={{ color: FARBE.mint }}>gen</span>
  </span>
);

const Pille: React.FC<{ children: React.ReactNode; groesse: number }> = ({ children, groesse }) => (
  <div style={{ background: "white", borderRadius: 999, padding: `${groesse * 0.22}px ${groesse * 0.5}px`,
    display: "inline-flex", boxShadow: "0 8px 24px rgba(0,0,0,0.18)" }}>
    {children}
  </div>
);

// Leichtes Pochen im Takt (für die Karte)
function puls(frame: number, schlaege: number[]): number {
  const letzter = [...schlaege].reverse().find((s) => s <= frame);
  if (letzter == null) return 0;
  return Math.max(0, 1 - (frame - letzter) / 8);
}

// Gedrucktes Blatt (aus den Erklärvideos) mit langsamer Fahrt
const BlattBild: React.FC<{ datei: string; laenge: number }> = ({ datei, laenge }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ein = spring({ frame, fps, config: { damping: 15 } });
  const fahrt = interpolate(frame, [0, laenge], [1, 1.07]);
  return (
    <div style={{ width: KARTE.b, height: KARTE.h, background: "#e9ecf1", display: "flex", justifyContent: "center",
      alignItems: "center", overflow: "hidden" }}>
      <Img src={staticFile(datei)} style={{ height: KARTE.h - 70, boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
        transform: `translateY(${(1 - ein) * 120}px) scale(${fahrt})` }} />
    </div>
  );
};

// Ausgedachter KI-Chat, bewusst neutral (kein bestimmtes Produkt). Schritt 1: Anleitung anhängen,
// 2: Auftrag tippen, 3: Antwort mit .ablatt-Datei. Jeder Schritt zeigt die vorigen fertig.
const CHAT = { grau: "#eef0f4", linie: "#dfe3ea", text: "#1d2433", leise: "#6b7385" };

const Dateikarte: React.FC<{ name: string; info: string; farbe: string; hell?: boolean }> = ({ name, info, farbe, hell }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 22, background: hell ? "rgba(255,255,255,0.16)" : "white",
    border: hell ? "2px solid rgba(255,255,255,0.35)" : `2px solid ${CHAT.linie}`, borderRadius: 22, padding: "18px 24px" }}>
    <div style={{ width: 92, height: 76, borderRadius: 10, background: farbe, color: "white", fontSize: 20,
      fontWeight: 800, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 10,
      boxSizing: "border-box", flexShrink: 0 }}>
      {name.split(".").pop()!.toUpperCase()}
    </div>
    <div style={{ lineHeight: 1.2 }}>
      <div style={{ fontSize: 34, fontWeight: 700, color: hell ? "white" : CHAT.text }}>{name}</div>
      <div style={{ fontSize: 28, color: hell ? "rgba(255,255,255,0.8)" : CHAT.leise }}>{info}</div>
    </div>
  </div>
);

const Chat: React.FC<{ schritt: 1 | 2 | 3; text: ChatText; laenge: number }> = ({ schritt, text, laenge }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const anhang = schritt === 1 ? spring({ frame: frame - 6, fps, config: { damping: 14 } }) : 1;
  // Auftrag tippt sich in Schritt 2 (bis kurz vor Schluss), danach steht er ganz da
  const zeichen = schritt < 2 ? 0 : schritt > 2 ? text.auftrag.length
    : Math.round(interpolate(frame, [4, laenge - 14], [0, text.auftrag.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const tippt = schritt === 2 && zeichen < text.auftrag.length;
  const cursor = tippt && Math.floor(frame / 8) % 2 === 0;
  // Schritt 3: erst „schreibt …“, dann die Antwort
  const denken = schritt === 3 && frame < 26;
  const antwort = schritt === 3 ? spring({ frame: frame - 26, fps, config: { damping: 15 } }) : 0;
  return (
    <div style={{ width: KARTE.b, height: KARTE.h, background: "#f7f8fb", display: "flex", flexDirection: "column" }}>
      <div style={{ height: 116, background: "white", borderBottom: `2px solid ${CHAT.linie}`, display: "flex",
        alignItems: "center", gap: 22, padding: "0 40px", flexShrink: 0 }}>
        <div style={{ width: 64, height: 64, borderRadius: 999, background: `linear-gradient(135deg, ${FARBE.mint}, ${FARBE.akzent})`,
          color: "white", fontSize: 28, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>KI</div>
        <div style={{ fontSize: 40, fontWeight: 700, color: CHAT.text }}>KI-Assistent</div>
      </div>
      <div style={{ flex: 1, padding: "40px 36px", display: "flex", flexDirection: "column", gap: 34 }}>
        <div style={{ alignSelf: "flex-end", maxWidth: 700, background: FARBE.akzent, borderRadius: "34px 34px 10px 34px",
          padding: 22, display: "flex", flexDirection: "column", gap: 20, opacity: anhang,
          transform: `translateY(${(1 - anhang) * 60}px) scale(${0.9 + 0.1 * anhang})`, transformOrigin: "bottom right" }}>
          <Dateikarte name={text.anhang} info={text.anhangInfo} farbe={FARBE.koralle} hell />
          {zeichen > 0 && (
            <div style={{ color: "white", fontSize: 40, lineHeight: 1.3, padding: "0 10px 6px" }}>
              {text.auftrag.slice(0, zeichen)}
              <span style={{ opacity: cursor ? 1 : 0 }}>|</span>
            </div>
          )}
        </div>
        {denken && (
          <div style={{ alignSelf: "flex-start", background: "white", border: `2px solid ${CHAT.linie}`,
            borderRadius: "34px 34px 34px 10px", padding: "26px 34px", display: "flex", gap: 14 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ width: 18, height: 18, borderRadius: 999, background: CHAT.leise,
                opacity: 0.35 + 0.65 * Math.max(0, Math.sin((frame - i * 4) / 4)) }} />
            ))}
          </div>
        )}
        {schritt === 3 && !denken && (
          <div style={{ alignSelf: "flex-start", maxWidth: 720, background: "white", border: `2px solid ${CHAT.linie}`,
            borderRadius: "34px 34px 34px 10px", padding: 26, display: "flex", flexDirection: "column", gap: 22,
            opacity: antwort, transform: `translateY(${(1 - antwort) * 50}px)`, transformOrigin: "bottom left" }}>
            <div style={{ fontSize: 40, lineHeight: 1.3, color: CHAT.text, padding: "0 6px" }}>{text.antwort}</div>
            <Dateikarte name={text.datei} info="Arbeitsblatt für abgen" farbe={FARBE.mint} />
          </div>
        )}
      </div>
      <div style={{ height: 110, background: "white", borderTop: `2px solid ${CHAT.linie}`, display: "flex",
        alignItems: "center", padding: "0 40px", fontSize: 34, color: CHAT.leise, flexShrink: 0 }}>
        Nachricht schreiben …
      </div>
    </div>
  );
};

const ClipBild: React.FC<{ clip: Extract<Clip, { video: string }> }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const a = clip.ausschnitt;
  const k = KARTE.b / a.b;
  return (
    <div style={{ width: KARTE.b, height: KARTE.h, overflow: "hidden", position: "relative", background: "#fdf7f0" }}>
      <div style={{ position: "absolute", left: -a.x * k, top: -a.y * k, width: 1920 * k, height: 1080 * k }}>
        <Freeze frame={Math.round(frame * clip.tempo)}>
          <OffthreadVideo src={staticFile(clip.video)} trimBefore={clip.von} muted style={{ width: "100%", height: "100%" }} />
        </Freeze>
      </div>
    </div>
  );
};

const Zeile: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });
  return (
    <div style={{ position: "absolute", top: 410, width: "100%", display: "flex", justifyContent: "center",
      transform: `scale(${0.7 + 0.3 * s})`, opacity: s }}>
      <div style={{ background: FARBE.koralle, color: "white", fontSize: 50, fontWeight: 700, padding: "14px 34px",
        borderRadius: 18, maxWidth: 940, textAlign: "center", lineHeight: 1.15 }}>
        {text}
      </div>
    </div>
  );
};

const Abspann: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = spring({ frame, fps, config: { damping: 12 } });
  const text = spring({ frame: frame - 8, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${FARBE.akzent}, ${FARBE.akzentDunkel})`,
      justifyContent: "center", alignItems: "center", gap: 56, flexDirection: "column" }}>
      <div style={{ transform: `scale(${logo})` }}>
        <Pille groesse={180}><Logo groesse={180} /></Pille>
      </div>
      <div style={{ opacity: text, transform: `translateY(${(1 - text) * 40}px)`, color: "white", textAlign: "center" }}>
        <div style={{ fontSize: 56, fontWeight: 600, marginBottom: 28 }}>Arbeitsblätter selbst gestalten</div>
        <div style={{ fontSize: 68, fontWeight: 800, background: "rgba(255,255,255,0.16)", borderRadius: 20,
          padding: "16px 40px" }}>{ADRESSE}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Reel: React.FC<{ plan: ReelPlan; mitMusik: boolean }> = ({ plan, mitMusik }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kopf = spring({ frame, fps, config: { damping: 13, stiffness: 160 } });
  const p = puls(frame, plan.schlaege);
  const ausblenden = interpolate(frame, [plan.dauer - fps * 1.5, plan.dauer - 1], [1, 0], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ fontFamily, background: `linear-gradient(170deg, ${FARBE.akzent} 0%, ${FARBE.akzentDunkel} 100%)` }}>
      {mitMusik && <Audio src={staticFile(plan.musik)} trimBefore={plan.musikAb} volume={() => 0.9 * ausblenden} />}

      <div style={{ position: "absolute", top: 120, width: "100%", display: "flex", justifyContent: "center" }}>
        <Pille groesse={56}><Logo groesse={56} /></Pille>
      </div>
      <div style={{ position: "absolute", top: 230, width: "100%", padding: "0 70px", boxSizing: "border-box",
        textAlign: "center", color: "white", fontSize: 76, fontWeight: 800, lineHeight: 1.05,
        transform: `translateY(${(1 - kopf) * -40}px)`, opacity: kopf, textShadow: "0 4px 18px rgba(0,0,0,0.25)" }}>
        {plan.schlagzeile}
      </div>

      <div style={{ position: "absolute", left: KARTE.x, top: KARTE.y + 40, borderRadius: 36, overflow: "hidden",
        boxShadow: "0 30px 70px rgba(0,0,0,0.35)", border: `6px solid rgba(255,255,255,${0.55 + 0.45 * p})`,
        transform: `scale(${1 + 0.012 * p})` }}>
        {plan.clips.map((c, i) => (
          <Sequence key={i} from={c.ab} durationInFrames={c.laenge} layout="none">
            {"chat" in c ? <Chat schritt={c.chat} text={plan.chat!} laenge={c.laenge} />
              : "bild" in c ? <BlattBild datei={c.bild} laenge={c.laenge} /> : <ClipBild clip={c} />}
          </Sequence>
        ))}
      </div>
      {plan.clips.map((c, i) =>
        c.zeile ? (
          <Sequence key={`z${i}`} from={c.ab} durationInFrames={c.laenge} layout="none">
            <Zeile text={c.zeile} />
          </Sequence>
        ) : null,
      )}

      <Sequence from={plan.abspann.ab}>
        <Abspann />
      </Sequence>
    </AbsoluteFill>
  );
};
