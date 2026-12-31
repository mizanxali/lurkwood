import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

export { C, ELEMENT } from "../../src/ui/theme";
export { RARITY_COLOR } from "../../src/core/species";

export const F = { display: "Skranji-Bold", body: "AlegreyaSans-Medium", bold: "AlegreyaSans-ExtraBold" } as const;

for (const family of Object.values(F)) loadFont({ family, url: staticFile(`fonts/${family}.ttf`) });
