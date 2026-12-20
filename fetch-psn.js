const fs = require("fs");
const {
  exchangeNpssoForCode,
  exchangeCodeForAccessToken,
  getUserTitles,
  makeUniversalSearch,
} = require("psn-api");

const PSN_USERNAME = "wellwellwell_guy";
const GAME_KEYWORD = "Grand Theft Auto VI"; // bzw. GTA VI

function isoDurationToHours(duration = "") {
  const h = (duration.match(/(\d+)H/) || [0, 0])[1];
  const m = (duration.match(/(\d+)M/) || [0, 0])[1];
  const s = (duration.match(/(\d+)S/) || [0, 0])[1];
  return Number(h) + Number(m) / 60 + Number(s) / 3600;
}

(async () => {
  const npsso = process.env.PSN_NPSSO;
  if (!npsso) throw new Error("PSN_NPSSO Secret fehlt!");

  // 1. Authentifizieren
  const accessCode = await exchangeNpssoForCode(npsso);
  const authorization = await exchangeCodeForAccessToken(accessCode);

  // 2. Account-ID von wellwellwell_guy suchen
  const search = await makeUniversalSearch(authorization, PSN_USERNAME, "SocialAllAccounts");
  const accountId =
    search?.domainResponses?.[0]?.results?.[0]?.socialMetadata?.accountId;
  if (!accountId) throw new Error(`PSN Account ${PSN_USERNAME} nicht gefunden.`);

  // 3. Spiele & Spielzeit abrufen
  const { trophyTitles } = await getUserTitles(authorization, accountId);
  const gta6 = trophyTitles.find(
    (t) =>
      t.trophyTitleName?.toLowerCase().includes(GAME_KEYWORD.toLowerCase()) ||
      t.trophyTitleName?.toLowerCase().includes("gta vi")
  );

  const totalHours = gta6 ? Number(isoDurationToHours(gta6.playDuration || "").toFixed(2)) : 0;

  // 4. Heutiges Datum (MET/CET)
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });

  // 5. Bestehende data.json laden & aktualisieren
  let data = [];
  if (fs.existsSync("data.json")) {
    data = JSON.parse(fs.readFileSync("data.json", "utf8"));
  }

  const lastTotal = data.length > 0 ? data[data.length - 1].totalHours || 0 : 0;
  const dailyHours = Math.max(0, Number((totalHours - lastTotal).toFixed(2)));

  const idx = data.findIndex((d) => d.date === today);
  const entry = { date: today, hours: dailyHours, totalHours, source: "API" };

  if (idx >= 0) data[idx] = entry;
  else data.push(entry);

  fs.writeFileSync("data.json", JSON.stringify(data, null, 2));
  console.log("Gespeichert:", entry);
})();