const fs = require("fs");
const {
  exchangeNpssoForCode,
  exchangeCodeForAccessToken,
  getUserPlayedGames,
  getUserTitles,
  makeUniversalSearch,
} = require("psn-api");

const PSN_USERNAME = "wellwellwell_guy";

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
  if (!npsso) throw new Error("PSN_NPSSO Secret fehlt!");

  const accessCode = await exchangeNpssoForCode(npsso);
  const authorization = await exchangeCodeForAccessToken(accessCode);

  const search = await makeUniversalSearch(authorization, PSN_USERNAME, "SocialAllAccounts");
const results = search?.domainResponses?.[0]?.results || [];

console.log(
  "Suchtreffer:",
  results.map((r) => ({
    onlineId: r?.socialMetadata?.onlineId,
    accountId: r?.socialMetadata?.accountId,
  }))
);

const exactMatch = results.find(
  (r) => r?.socialMetadata?.onlineId?.toLowerCase() === PSN_USERNAME.toLowerCase()
);

const accountId = exactMatch?.socialMetadata?.accountId;
if (!accountId) throw new Error(`Exakter Account ${PSN_USERNAME} nicht gefunden.`);

  let matchedGame = null;
  let totalHours = null;

  try {
    const played = await getUserPlayedGames(authorization, accountId, { limit: 200 });
    const titles = played?.titles || [];
    console.log(
      "Played games sample:",
      titles.slice(0, 15).map((t) => ({ name: t.name, playDuration: t.playDuration }))
    );

    matchedGame = titles.find((t) => matchesGta6(t.name));
    if (matchedGame?.playDuration) {
      totalHours = Number(isoDurationToHours(matchedGame.playDuration).toFixed(2));
    }
  } catch (err) {
    console.warn("getUserPlayedGames fehlgeschlagen, Fallback auf getUserTitles:", err.message);
  }

  if (totalHours === null) {
    const { trophyTitles = [] } = await getUserTitles(authorization, accountId);
    console.log(
      "Trophy titles sample:",
      trophyTitles.slice(0, 15).map((t) => ({
        name: t.trophyTitleName,
        playDuration: t.playDuration,
      }))
    );

    const trophyMatch = trophyTitles.find((t) => matchesGta6(t.trophyTitleName));
    if (trophyMatch?.playDuration) {
      matchedGame = trophyMatch;
      totalHours = Number(isoDurationToHours(trophyMatch.playDuration).toFixed(2));
    }
  }

  if (totalHours === null) {
    console.error("Kein GTA-6-Match mit playDuration gefunden. data.json wird NICHT mit 0 überschrieben.");
    process.exit(1);
  }

  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });

  let data = [];
  if (fs.existsSync("data.json")) {
    const parsed = JSON.parse(fs.readFileSync("data.json", "utf8"));
    if (Array.isArray(parsed)) data = parsed;
  }

  const prevEntries = data.filter((d) => d.date !== today && typeof d.totalHours === "number" && d.totalHours > 0);
  const lastTotal = prevEntries.length > 0 ? prevEntries[prevEntries.length - 1].totalHours : totalHours;
  const dailyHours = prevEntries.length > 0 ? Math.max(0, Number((totalHours - lastTotal).toFixed(2))) : 0;

  const entry = {
    date: today,
    hours: dailyHours,
    totalHours,
    source: "API",
  };

  const idx = data.findIndex((d) => d.date === today);
  if (idx >= 0) data[idx] = entry;
  else data.push(entry);

  data.sort((a, b) => a.date.localeCompare(b.date));
  fs.writeFileSync("data.json", JSON.stringify(data, null, 2));
  console.log("Gespeichert:", entry, "Matched:", matchedGame?.name || matchedGame?.trophyTitleName);
})();
