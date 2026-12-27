const regions = {
  Europe: [17, 53, 64, 42],
  Africa: [16, 1, 86, 80],
  Asia: [95, 26, 135, 75],
  Americas: [-86, 12, 155, 148],
  Oceania: [147, -17, 95, 68],
  Antarctic: [0, -65, 360, 86],
  France: [2.2, 46.4, 16, 11],
  South: [-89, 33, 40, 20],
  Northeast: [-74, 42, 16, 13],
  Midwest: [-92, 43, 29, 18],
  West: [-114, 40, 32, 28],
};
const groupNames = { South: "Sud", Northeast: "Nord-Est", Midwest: "Midwest", West: "Ouest" };

function bounds(points) {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const left = Math.min(...xs),
    bottom = Math.min(...ys);
  const w = Math.max(...xs) - left,
    h = Math.max(...ys) - bottom;
  return { x: left + w / 2, y: bottom + h / 2, w, h };
}

function parts(feature) {
  const { type, coordinates } = feature.geometry;
  return (type === "Polygon" ? [coordinates] : coordinates)
    .filter((r) => r[0]?.length)
    .map((rings) => ({
      rings,
      box: bounds(rings[0]),
    }));
}

function place(key, entry, shapes, mode, lang, found) {
  const line = entry.path?.map(([lat, lon]) => [lon, lat]);
  const chunks = shapes?.length ? shapes : line ? [{ rings: [line], box: bounds(line) }] : [];
  const main = chunks.map((p) => p.box).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const near = chunks.filter(
    ({ box }) => Math.abs(box.x - main.x) < 16 && Math.abs(box.y - main.y) < 14
  );
  const box = near.length
    ? bounds(near.flatMap((part) => part.rings[0]))
    : { x: entry.lng, y: entry.lat, w: 0, h: 0 };
  const name = entry[`name_${lang}`] || entry.name_en || key;
  const capital = (lang === "fr" && entry.capital_fr) || entry.capital;
  const city = mode === "capitals" && capital;
  return {
    key,
    parts: chunks,
    line: Boolean(line),
    box,
    region: entry.region,
    missed: !found.has(key),
    name,
    capital,
    answer: city ? capital : name,
    hint: city ? name : capital,
  };
}

export function buildAtlas({ mode, world, departments, states, data, foundList, lang, t }) {
  const regional = mode === "departments" || mode === "us_states";
  const features = mode === "departments" ? departments : mode === "us_states" ? states : world;
  const byID = new Map();
  for (const f of features || []) {
    const key = f.properties.ADMIN ?? f.properties.code ?? f.properties.name;
    byID.set(key, [...(byID.get(key) || []), ...parts(f)]);
  }
  const found = new Set(foundList);
  const items = Object.entries(data).map(([key, entry]) =>
    place(key, entry, byID.get(key), mode, lang, found)
  );
  const land = regional || mode === "rivers_mountains" ? (world || []).flatMap(parts) : [];
  const groups = Object.entries(regions)
    .map(([key, focus]) => {
      const all = items.filter((c) => c.region === key);
      const missed = all.filter((c) => c.missed);
      const label = groupNames[key] ? (lang === "fr" ? groupNames[key] : key) : t(`region_${key}`);
      return { key, focus, missed, label, total: all.length, count: all.length - missed.length };
    })
    .filter((g) => g.total);
  const focus =
    mode === "departments" ? regions.France : mode === "us_states" ? [-96, 38, 64, 31] : null;
  return { items, land, groups, focus, missed: items.filter((c) => c.missed) };
}

export function choicesFor(items, target) {
  const others = items.filter((x) => x.answer !== target.answer);
  const pool = others.filter((x) => x.region === target.region);
  const options = [target];
  while (options.length < 3 && others.length) {
    const list = pool.length ? pool : others;
    const option = list[Math.floor(Math.random() * list.length)];
    if (!options.some((x) => x.answer === option.answer)) options.push(option);
    others.splice(others.indexOf(option), 1);
    if (list === pool) pool.splice(pool.indexOf(option), 1);
  }
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}
