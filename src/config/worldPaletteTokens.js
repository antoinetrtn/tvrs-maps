/**
 * TVRS / Orchids. Four sRGB inks per Blue Marble class, from shade to fleck.
 * The alternate print can be compared by opening the same view with ?tirage=bleu.
 * Ocean colour and bathymetry are independent of these inks.
 */
const blue = new URLSearchParams(globalThis.location?.search).get("tirage") === "bleu";

const foliage = ["#44441a", "#7d851d", "#b2bc26", "#e7eb56"];
const pollen = ["#a13d34", "#dd7935", "#ffb72b", "#fff29a"];
const petal = ["#640f32", "#99143e", "#d62c59", "#ff50a4"];
const paper = ["#99879c", "#e1cdd1", "#f6f3e7", "#fffefa"];

const indigo = ["#171261", "#3934b9", "#746de0", "#b2b6ff"];
const lilac = ["#3634a8", "#706be8", "#adaeff", "#e4e0ff"];
const porcelain = ["#7974d6", "#b7b7f4", "#e5e3f3", "#f8f7ef"];

export const WORLD_PALETTE = {
  water: ["#1d3b5a", "#24506e", "#2f6584", "#4f86a0"],
  shallow: ["#1f5868", "#2a7080", "#3a8a94", "#5aa8a8"],
  ice: blue ? porcelain : paper,
  tundra: blue ? lilac : ["#773447", "#b4564f", "#e48663", "#ffb59c"],
  taiga: blue ? indigo : ["#25351a", "#486320", "#839027", "#c8d643"],
  temperate: blue ? indigo : foliage,
  meadow: blue ? lilac : ["#727318", "#a9ae24", "#d8d834", "#f8ee78"],
  tropical: blue ? indigo : ["#173819", "#366121", "#78941e", "#c5e328"],
  savanna: blue ? lilac : ["#81541a", "#af8c19", "#e4bb20", "#ffde64"],
  steppe: blue ? lilac : pollen,
  sand: blue ? porcelain : ["#c96930", "#f29d1c", "#ffcc32", "#ffea86"],
  rock: blue ? indigo : petal,
  alpine: blue ? porcelain : ["#7a2146", "#c04a72", "#ec9caa", "#f8f7ef"],
  wetland: blue ? indigo : foliage,
};

export const SKY = blue
  ? { ground: "#f8f7ef", dust: "#0803de", veil: "#4b44cf", star: "#0803de", flare: "#0803de" }
  : { ground: "#0c091b", dust: "#6761ff", veil: "#e13094", star: "#f8f7ef", flare: "#ffcb35" };
