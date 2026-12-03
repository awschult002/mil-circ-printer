import { create } from "zustand";
import inserts from "../../data/inserts.json";
import { listArrangements } from "./geometry.mjs";
import type { FinishId, KeyLetter, ShellSize } from "./spec";

export type ShellStyle = "plug" | "wall" | "jam";
export type Gender = "P" | "S";
export type BackshellKind = "none" | "straight" | "elbow45" | "elbow90" | "boot";

interface BenchState {
  style: ShellStyle;
  size: ShellSize;
  arrangementId: string;
  gender: Gender;
  keying: KeyLetter;
  finish: FinishId;
  backshell: BackshellKind;
  mateStyle: ShellStyle;
  mateBackshell: BackshellKind;
  cableDiameter: number;
  mateCableDiameter: number;
  clearance: number;
  slotted: boolean;
  printedPins: boolean;
  showPanel: boolean;
  showMate: boolean;
  explode: number;
  set: (partial: Partial<BenchState>) => void;
  setSize: (size: ShellSize) => void;
}

function firstArrangement(size: number) {
  const list = listArrangements(size);
  return list.find((a) => a.id.endsWith("-35"))?.id ?? list[0]?.id ?? "17-26";
}

export const useBench = create<BenchState>((set, get) => ({
  style: "plug",
  size: 17,
  arrangementId: "17-26",
  gender: "P",
  keying: "N",
  finish: "W",
  backshell: "straight",
  mateStyle: "wall",
  mateBackshell: "boot",
  cableDiameter: 8,
  mateCableDiameter: 8,
  clearance: 0.18,
  slotted: false,
  printedPins: true,
  showPanel: false,
  showMate: true,
  explode: 0.35,
  set: (partial) => set(partial),
  setSize: (size) => {
    const current = get().arrangementId;
    const known = (inserts as Record<string, { shell: number }>)[current];
    const arrangementId = known?.shell === size ? current : firstArrangement(size);
    const cable = size <= 11 ? 6 : size <= 17 ? 9 : size <= 21 ? 12 : 16;
    set({
      size,
      arrangementId,
      cableDiameter: Math.min(get().cableDiameter, cable + 4),
      mateCableDiameter: Math.min(get().mateCableDiameter, cable + 4),
    });
  },
}));
