/**
 * TVRS / Orchids. Four sRGB inks per Blue Marble class, from shade to fleck.
 * Ocean colour and bathymetry are independent of these inks.
 */
const blue = new URLSearchParams(globalThis.location?.search).get("tirage") === "bleu";

const indigo = ["#171261", "#3934b9", "#746de0", "#b2b6ff"];
const lilac = ["#3634a8", "#706be8", "#adaeff", "#e4e0ff"];
const porcelain = ["#7974d6", "#b7b7f4", "#e5e3f3", "#f8f7ef"];

export const WORLD_PALETTE = {
  water: ["#153875", "#2259a5", "#4281ce", "#83b4ec"],
  shallow: ["#214e89", "#396ea7", "#569ccc", "#8dc8e1"],
  ice: blue ? porcelain : ["#8694a7", "#c5ced5", "#efeee6", "#fffefa"],
  tundra: blue ? lilac : ["#665550", "#a47b62", "#ceab81", "#ecd1b0"],
  taiga: blue ? indigo : ["#203e37", "#376447", "#678556", "#abb581"],
  temperate: blue ? indigo : ["#284832", "#507d46", "#8eaa60", "#c8d88d"],
  meadow: blue ? lilac : ["#536438", "#82974d", "#b2bf70", "#dcdd98"],
  tropical: blue ? indigo : ["#123929", "#286038", "#5a924c", "#9bbb60"],
  savanna: blue ? lilac : ["#795837", "#ac8848", "#d9b560", "#ebd692"],
  steppe: blue ? lilac : ["#965043", "#c27b50", "#e1a961", "#f3d996"],
  sand: blue ? porcelain : ["#b06945", "#da9755", "#edbf72", "#f7e1a8"],
  rock: blue ? indigo : ["#683639", "#96504a", "#c66d58", "#eb9d81"],
  alpine: blue ? porcelain : ["#66434b", "#9c6a69", "#cea59b", "#f8f7ef"],
  wetland: blue ? indigo : ["#214b46", "#3e745a", "#79a57f", "#acc6a4"],
};

export const RIVER_INK = {
  deep: [0.06, 0.21, 0.59],
  light: [0.24, 0.61, 0.94],
};

const day = {
  ground: "#f8f7ef",
  dust: "#0803de",
  veil: "#4b44cf",
  star: "#0803de",
};
const night = {
  ground: "#0c091b",
  dust: "#6761ff",
  veil: "#d14886",
  star: "#f8f7ef",
};
export const SKY = {
  day,
  night,
  slate: { ground: "#161d21", dust: "#738c91", veil: "#58717a", star: "#f2efe1" },
  horizon: { ground: "#1d303e", dust: "#adc7ca", veil: "#718db2", star: "#f8f7ef" },
  dusk: ["#273d49", "#223342", "#1a2939", "#151d30", "#101526", "#0c091b"],
  cycle: !blue,
};
