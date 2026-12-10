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
  | { bild: string; ab: number; laenge: number; zeile: string | null };
export type ReelPlan = {
  name: string;
  schlagzeile: string;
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
            {"bild" in c ? <BlattBild datei={c.bild} laenge={c.laenge} /> : <ClipBild clip={c} />}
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
