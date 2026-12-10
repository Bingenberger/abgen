import React from "react";
import { Composition } from "remotion";
import { Erklaervideo, type Plan } from "./Erklaervideo";
import { alle } from "./plaene/alle";
import { Reel, type ReelPlan } from "./Reel";
import { alle as alleReels } from "./reels/alle";

// Die Liste schreibt vorbereiten.mjs; jedes vorbereitete Video erscheint hier von selbst.
const plaene = alle as unknown as Plan[];
const reels = alleReels as unknown as ReelPlan[];

export const Root: React.FC = () => (
  <>
    {plaene.map((plan) => (
      <Composition
        key={plan.name}
        id={`video-${plan.name}`}
        component={Erklaervideo}
        durationInFrames={plan.dauer}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ plan }}
      />
    ))}
    {reels.flatMap((plan) =>
      [true, false].map((mitMusik) => (
        <Composition
          key={`${plan.name}-${mitMusik}`}
          id={`reel-${plan.name}${mitMusik ? "" : "-ohne-musik"}`}
          component={Reel}
          durationInFrames={plan.dauer}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ plan, mitMusik }}
        />
      )),
    )}
  </>
);
