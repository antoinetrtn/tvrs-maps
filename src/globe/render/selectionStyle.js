/** Selection + unfound-land look, shared by the GLSL shaders and their TSL twins. */
// Bright amber pixel outline.
export const SELECT_EDGE_RGB_VALUE = [1.0, 0.76, 0.32];
// Soft halo inside the thin border: opacity per ring value, gentle stepped pulse.
export const SELECT_HALO_ALPHA_VALUE = 0.55;
export const SELECT_PULSE_S_VALUE = 2.4;
export const SELECT_PULSE_STEPS_VALUE = 4;
// Rivers & mountains: one-off brightening of the feature just found (seconds, stepped like the halo).
export const FEATURE_FOUND_PULSE_S_VALUE = 0.6;
// Mask band of the newly found feature (inside the found band [0.10, 0.20)).
export const FEATURE_NEW_FOUND_THRESHOLD = 0.18;
export const FEATURE_FOUND_PULSE_RGB = [0.86, 1.0, 0.92];
export const FEATURE_FOUND_PULSE_ALPHA = 0.6;
// Scale each geographic ink in display space. Keep the unlit side cool,
// leaving full exposure and city lights for a successful discovery.
export const DIM_EXPOSURE = [0.46, 0.49, 0.57];
export const DIM_AMBIENT = [0.016, 0.028, 0.052];
// Unfound land in game: warm night umber; Home/End keep the original cool grey.
export const BLACKOUT_TINT_RGB = [1.08, 0.97, 0.8];
export const BLACKOUT_TINT_HOME_RGB = [0.97, 0.99, 1.03];

const v3 = (rgb) => `vec3(${rgb.map((v) => v.toFixed(3)).join(", ")})`;
export const SELECTION_STYLE_DEFS = `
  #define SELECT_EDGE_RGB ${v3(SELECT_EDGE_RGB_VALUE)}
  #define BLACKOUT_TINT ${v3(BLACKOUT_TINT_RGB)}
  #define BLACKOUT_TINT_HOME ${v3(BLACKOUT_TINT_HOME_RGB)}
  #define SELECT_HALO_ALPHA ${SELECT_HALO_ALPHA_VALUE.toFixed(3)}
  #define SELECT_PULSE_S ${SELECT_PULSE_S_VALUE.toFixed(3)}
  #define SELECT_PULSE_STEPS ${SELECT_PULSE_STEPS_VALUE.toFixed(1)}
  #define FEATURE_FOUND_PULSE_S ${FEATURE_FOUND_PULSE_S_VALUE.toFixed(3)}
  #define FEATURE_NEW_FOUND_T ${FEATURE_NEW_FOUND_THRESHOLD.toFixed(3)}
  #define FEATURE_FOUND_PULSE_RGB ${v3(FEATURE_FOUND_PULSE_RGB)}
  #define FEATURE_FOUND_PULSE_ALPHA ${FEATURE_FOUND_PULSE_ALPHA.toFixed(3)}
`;
