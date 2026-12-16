// Trein live · dienst-widget voor Scriptable (vergrendelscherm en beginscherm)
// Vul hieronder je eigen server en servercode in (dezelfde als in ⚙ van Trein live).
const SERVER = "https://jouwdomein.nl/pad/api.php";
const CODE = "jouw-servercode";

const fm = FileManager.local();
const CACHE = fm.joinPath(fm.documentsDirectory(), "trein-dienst.json");

async function haal() {
  try {
    const r = new Request(SERVER + "?a=widget");
    r.headers = { "X-Token": CODE };
    r.timeoutInterval = 10;
    const j = await r.loadJSON();
    if (j.error) throw new Error(j.error);
    fm.writeString(CACHE, JSON.stringify(j));
    return j;
  } catch (e) {
    if (fm.fileExists(CACHE)) { const j = JSON.parse(fm.readString(CACHE)); j.oud = true; return j; }
    return { fout: String(e.message || e) };
  }
}

const ICOON = { rit: "tram.fill", rangeren: "arrow.triangle.swap", pauze: "cup.and.saucer.fill", reserve: "clock.fill",
  opstap: "figure.walk", afstap: "figure.walk", controle: "wrench.and.screwdriver.fill", combineren: "link", splitsen: "scissors" };
const ic = t => ICOON[t] || "list.bullet";

function regel(w, txt, font, opac = 1) {
  const t = w.addText(txt); t.font = font; t.textOpacity = opac; t.lineLimit = 1; t.minimumScaleFactor = 0.7; return t;
}
function regelMetIcoon(w, sym, txt, font, opac = 1) {
  const s = w.addStack(); s.centerAlignContent(); s.spacing = 4;
  const im = s.addImage(SFSymbol.named(sym).image); im.imageSize = new Size(12, 12); im.imageOpacity = opac;
  const t = s.addText(txt); t.font = font; t.textOpacity = opac; t.lineLimit = 1; t.minimumScaleFactor = 0.7;
}

const d = await haal();
const st = d.stap;
const fam = config.widgetFamily || "accessoryRectangular";
const w = new ListWidget();
w.url = SERVER.replace(/api\.php.*$/, "");

// volgende verversing: bij het begin van de volgende stap (iOS kiest het precieze moment zelf)
if (st && st.next) {
  const [h, m] = st.next.van.split(":").map(Number); const t = new Date(); t.setHours(h, m, 5, 0);
  if (t < new Date()) t.setDate(t.getDate() + 1);
  w.refreshAfterDate = new Date(Math.min(t.getTime(), Date.now() + 15 * 60000));
} else w.refreshAfterDate = new Date(Date.now() + 15 * 60000);

if (fam === "accessoryInline") {
  w.addText(d.fout ? "Dienst: geen verbinding" : !st ? "Geen dienst" : st.cur ? `${st.cur.naam} tot ${st.cur.tot}` : `${st.next.van} ${st.next.naam}`);
} else if (fam === "accessoryRectangular" || fam === "accessoryCircular") {
  if (d.fout) { regel(w, "Dienst", Font.boldSystemFont(14)); regel(w, "Geen verbinding met server", Font.systemFont(12), 0.7); }
  else if (!st) { regel(w, "Dienst", Font.boldSystemFont(14)); regel(w, "Geen dienst in zicht", Font.systemFont(12), 0.7); }
  else {
    if (st.cur) {
      regelMetIcoon(w, ic(st.cur.type), st.cur.naam, Font.boldSystemFont(14));
      regel(w, `nu · tot ${st.cur.tot}`, Font.systemFont(12), 0.8);
    } else regel(w, "Dienst begint straks", Font.boldSystemFont(14));
    if (st.next) regelMetIcoon(w, ic(st.next.type), `${st.next.van} ${st.next.naam}`, Font.systemFont(12), 0.8);
    else regel(w, `dienst tot ${st.einde}`, Font.systemFont(12), 0.8);
  }
} else {
  // beginscherm (klein/middel)
  w.backgroundColor = new Color("#14181f"); w.setPadding(14, 14, 14, 14);
  const wit = Color.white(), grijs = new Color("#9aa4b2");
  const kop = w.addText("DIENST" + (d.dienst ? " " + d.dienst : "")); kop.font = Font.semiboldSystemFont(11); kop.textColor = grijs;
  w.addSpacer(6);
  if (d.fout || !st) { const t = w.addText(d.fout ? "Geen verbinding" : "Geen dienst in zicht"); t.font = Font.semiboldSystemFont(15); t.textColor = wit; }
  else {
    const a = st.cur || st.next;
    const t1 = w.addText(st.cur ? "Nu" : "Straks om " + a.van); t1.font = Font.systemFont(12); t1.textColor = grijs;
    const t2 = w.addText(a.naam); t2.font = Font.boldSystemFont(16); t2.textColor = wit; t2.lineLimit = 2; t2.minimumScaleFactor = 0.7;
    if (st.cur) { const t3 = w.addText("tot " + st.cur.tot); t3.font = Font.systemFont(13); t3.textColor = wit; }
    if (a.note) { const tn = w.addText(a.note); tn.font = Font.systemFont(11); tn.textColor = new Color("#f5c518"); tn.lineLimit = 1; }
    w.addSpacer();
    if (st.cur && st.next) { const t4 = w.addText(`Daarna ${st.next.van} · ${st.next.naam}`); t4.font = Font.systemFont(12); t4.textColor = grijs; t4.lineLimit = 2; t4.minimumScaleFactor = 0.7; }
    const t5 = w.addText("dienst tot " + st.einde); t5.font = Font.systemFont(11); t5.textColor = grijs;
  }
  if (d.oud) { const o = w.addText("offline · laatst bekend"); o.font = Font.systemFont(10); o.textColor = grijs; }
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentSmall();
Script.complete();
