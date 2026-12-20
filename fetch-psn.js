const fs = require("fs");
const {
  exchangeNpssoForCode,
  exchangeAccessCodeForAuthTokens,
  getUserPlayedGames,
  getUserTitles,
} = require("psn-api");

function isoDurationToHours(duration = "") {
  const h = Number((duration.match(/(\d+)H/) || [0, 0])[1]);
  const m = Number((duration.match(/(\d+)M/) || [0, 0])[1]);
  const s = Number((duration.match(/(\d+)S/) || [0, 0])[1]);
  return h + m / 60 + s / 3600;
}

function matchesGta6(name = "") {
  const n = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    n.includes("grandtheftautovi") ||
    n.includes("grandtheftauto6") ||
    n.includes("gtavi") ||
    n.includes("gta6")
  );
}

(async () => {
  const npsso = process.env.PSN_NPSSO;
  if (!npsso) throw new Error("PSN_NPSSO Secret missing!");

  const accessCode = await exchangeNpssoForCode(npsso);
  const tokens = await exchangeAccessCodeForAuthTokens(accessCode);
  const authorization = { accessToken: tokens.accessToken };

  let totalHours = null;

  try {
    const played = await getUserPlayedGames(authorization, "me", { limit: 200 });
    const match = (played?.titles || []).find((t) => matchesGta6(t.name));
    if (match?.playDuration) {
      totalHours = Number(isoDurationToHours(match.playDuration).toFixed(0));
    }
  } catch {}

  if (totalHours === null) {
    const { trophyTitles = [] } = await getUserTitles(authorization, "me");
    const match = trophyTitles.find((t) => matchesGta6(t.trophyTitleName));
    if (match?.playDuration) {
      totalHours = Number(isoDurationToHours(match.playDuration).toFixed(0));
    }
  }

  if (totalHours === null) {
    throw new Error("GTA 6 nicht gefunden.");
  }

  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });

  let data = [];
  if (fs.existsSync("data.json")) {
    const parsed = JSON.parse(fs.readFileSync("data.json", "utf8"));
    if (Array.isArray(parsed)) data = parsed;
  }

  data.sort((a, b) => a.date.localeCompare(b.date));

  const previousEntries = data.filter((d) => d.date < today && typeof d.totalHours === "number");
  const previousTotal =
    previousEntries.length > 0
      ? previousEntries[previousEntries.length - 1].totalHours
      : totalHours;

  const hours = Math.max(0, Number((totalHours - previousTotal).toFixed(2)));
  const entry = { date: today, hours, totalHours, source: "API" };

  const idx = data.findIndex((d) => d.date === today);
  if (idx >= 0) data[idx] = entry;
  else data.push(entry);

  data.sort((a, b) => a.date.localeCompare(b.date));
  fs.writeFileSync("data.json", JSON.stringify(data, null, 2));
})();
