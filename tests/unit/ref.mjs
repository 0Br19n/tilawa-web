// (7.50) The engine's reference as the tests have always read it ({ version, ayahs: [{ s, a, w }] }), from the packed
// file engine 3.0.0 ships (public/v6/reference/ref-v6-45.json: `dict`, each word once, and `packedAyahs`).
import fs from "fs";
export const refOf = (p = "/home/claude/app/web2/public/v6/reference/ref-v6-45.json") => {
  const k = JSON.parse(fs.readFileSync(p, "utf8"));
  return { version: "ref-v3", ayahs: k.packedAyahs.map((x) => ({ s: x[0], a: x[1], w: x[2].map((i) => k.dict[i][0]) })) };
};
