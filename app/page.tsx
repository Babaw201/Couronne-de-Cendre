"use client";

import { lazy, Suspense, useState } from "react";
import { KingdomView } from "./components/KingdomView";

type Screen = "kingdom" | "battle";

const BattleView = lazy(() =>
  import("./components/BattleView").then((module) => ({
    default: module.BattleView,
  })),
);

export default function Home() {
  const [screen, setScreen] = useState<Screen>("kingdom");

  return screen === "battle" ? (
    <Suspense
      fallback={
        <div className="loading-screen">
          <span className="brand__sigil">C</span>
          <p>Le champ de bataille se prépare…</p>
        </div>
      }
    >
      <BattleView onBack={() => setScreen("kingdom")} />
    </Suspense>
  ) : (
    <KingdomView onStartBattle={() => setScreen("battle")} />
  );
}
