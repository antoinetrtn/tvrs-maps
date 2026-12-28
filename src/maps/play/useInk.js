import { Color } from "three";

import { COUNTRY_STAGES } from "../../config/designSystem";
import { level, mastered } from "../solo";

// Keep the full pigment for borders. The satellite shader gets a softer tint.
const land = COUNTRY_STAGES.map((c) => `#${new Color(c).multiplyScalar(0.53).getHexString()}`);
export const inkAt = (i) => land[i];
export const stageColor = (row, border = false) =>
  (border ? COUNTRY_STAGES : land)[mastered(row) ? 3 : level(row) - 1];
