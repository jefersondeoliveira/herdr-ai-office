// The two views of the office (see build/generate.js). The floor's cells and the seats are the same in both; where
// they are in the picture is each view's own.
import * as angle from "./scene-angle.js";
import * as top from "./scene-top.js";

export const VIEWS = { angle, top };
export const VIEW_NAMES = { angle: "em ângulo", top: "de cima" };
