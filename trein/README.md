<div align="center">

# 🚆 Trein live

**Live ritinformatie voor de machinist op de Merwedelingelijn (Dordrecht – Geldermalsen)**

![versie](https://img.shields.io/badge/versie-3.15.0-d9001b) ![platform](https://img.shields.io/badge/iPhone%20%C2%B7%20Android-PWA-2b3036) ![data](https://img.shields.io/badge/data-NS%20API%20%C2%B7%20ProRail-2f6fd6)

**[▶ Open de app](https://preshantram-collab.github.io/test/trein/)**

<img src="docs/splash.jpg" width="200"> <img src="docs/live.jpg" width="200"> <img src="docs/meldingen.jpg" width="200"> <img src="docs/route.jpg" width="200">

</div>

---

## In 1 minuut op je telefoon

1. Open **[de app](https://preshantram-collab.github.io/test/trein/)** in Safari (iPhone) of Chrome (Android).
2. Tik op **Deel → Zet op beginscherm**. Vanaf nu opent hij als een gewone app, ook offline.
3. Ga naar **⚙ Instellingen** en plak je **NS API-sleutel** (Primary key van [apiportal.ns.nl](https://apiportal.ns.nl)).
4. Vul je treinnummer in, of tik op **GPS**: de app herkent dan zelf welke rit je rijdt.

> Zonder sleutel draait de app op voorbeelddata, handig om rond te kijken.

## Wat zit erin

| | |
|---|---|
| 🚦 **Rijmodus** | Groot, rustig cabinescherm: afwijking, volgend station, aftelklok, wissels/overwegen; scherm blijft aan |
| ⏱ **Rit tot op de seconde** | Afwijking en vertrek-aftelklok per seconde, GPS-tijden, snelheid, voorspelling met geleerd snelheidsprofiel |
| ⇄ **Kruising** | Waar en wanneer je de tegentrein kruist, wie er wacht en hoe lang |
| 🔁 **Keren** | Ziet de keertrein in Geldermalsen / Gorinchem / Dordrecht en schakelt automatisch door |
| 🗺 **Lijnoverzicht** | Schematische lijn met echte passeersporen en alle treinen op de lijn, ook de korte ritten Dordrecht – Gorinchem |
| 🛤 **Vooruit op het spoor** | Overwegen, wissels en kilometrering uit ProRail-data; km te ijken op een hectometerbord |
| 🔔 **Meldingen** | Banners bovenin, meldingencentrum (van boven naar beneden vegen), op tijd gesorteerd |
| ⚠ **Storingen** | NS-storingen blijven vast staan tot ze zijn opgelost; collega die ongewoon lang stilstaat |
| 🔀 **Spoorwijziging** | Melding als je op een ander spoor binnenkomt dan gepland |
| 🚉 **Overstappers Geldermalsen** | Waarschuwing als een vertraagde NS-trein je terugvertrek raakt |
| 📋 **Dienst** | Dienstkaartje fotograferen (OCR), live meelopen met pauzes, herkenning van gereden ritten, archief en uren |
| 🌦 **Weer** | Per station: neerslag, gladheid, mist, wind |
| 📞 **OCC** | Bellen of WhatsApp in één tik (nummers vul je zelf in) |
| 🌙 **Weergave** | Auto / Dag / Donker / Nacht, rood nachtzicht optioneel |
| 🧭 **Rijweergave** *(experimenteel)* | 2D/3D zoals Waze, met kaart of luchtfoto |
| 📒 **Ritlogboek** | Gereden ritten met kaart, afstand, topsnelheid en statistiek |

## Webversie of eigen server

De versie hierboven is de **webversie**: alleen bestanden, geen server.

| | Webversie | Eigen server (`api.php`) |
|---|:---:|:---:|
| Alles wat in de app zelf draait | ✅ | ✅ |
| Meldingen terwijl de app open staat | ✅ | ✅ |
| **Pushmeldingen met scherm op slot** | ❌ | ✅ |
| Verstoringsdetectie en dienstherinneringen op de achtergrond | ❌ | ✅ |
| NS-sleutel blijft van je telefoon af | ❌ (staat op je telefoon) | ✅ |

De serverversie (met `api.php` en installatie-uitleg in `LEESMIJ.md`) is een aparte download.

## Privacy

- Je NS-sleutel, OCC-nummers, diensten en ritlogboek blijven **alleen op je eigen telefoon** (lokale opslag). Niets daarvan staat in deze repository.
- De app praat rechtstreeks met NS, ProRail (PDOK), Open-Meteo en OpenFreeMap.

## Kilometrering ijken

Wijkt de km af van de hectometerborden? Tik in **Live** op het vakje **Positie km** en vul het getal van het bord in. Doe dit op een paar plekken verspreid over de lijn; de app rekent ertussen. Vul `0` in om alle correcties te wissen.

## Versies

### v3.15.0 — 19 december 2026
- **Dienstkaartje gecontroleerd met NS**: na het importeren en bij het openen op je dienstdag worden tijden, van/naar en sporen van elke rit vergeleken met NS en verbeterd (fotofouten zoals 14:58 i.p.v. 14:56, Ddr5 i.p.v. Ddr15, Gdm i.p.v. Gr, rare codes als 72). Melding met wat er is aangepast; per rit te zien onder *Verbeterd met NS*

### v3.14.11 — 17 december 2026
- Te laat weer vanaf 3 minuten

### v3.14.10 — 17 december 2026
- Dagboek telt alleen ritten die echt vertrokken zijn (eerst ook ritten die nog moesten komen)
- Te laat = 2 minuten of meer (op tijd, kleuren, lijst en de status op het overzicht)

### v3.14.9 — 17 december 2026
- Meer overwegen: aangevuld uit OpenStreetMap (spoorlijn Merwedelingelijn), vooral Dordrecht–Sliedrecht waar ProRail geen data heeft; ook overwegen vlak bij een station worden nu getekend

### v3.14.8 — 17 december 2026
- Materieel: zoals de NS-app, GTW 2 delen = enkel stel, 4 delen = dubbel stel

### v3.14.7 — 17 december 2026
- Oude opstartscherm terug (rijdende trein van opzij), met de oude opstartbeelden

### v3.14.6 — 17 december 2026
- Materieel: elk treindeel telt als stel, ook als NS geen stelnummer meegeeft (stelnummer 0 werd samengevoegd, waardoor dubbel als enkel verscheen)

### v3.14.5 — 17 december 2026
- Opstart: grijze zijvlakken die schuin over de onderhoeken van de kop lopen, met de koplampen erin (zoals het echte materieel)

### v3.14.4 — 17 december 2026
- Opstart: treinkop platter en hoger, rechtere zijkanten

### v3.14.3 — 17 december 2026
- Opstart: treinkop met diepte (glanzend rood, afgeronde flanken, lamp in de kap, spiegelende voorruit, groene lichtkrant, ventilatieroosters en koppeling)

### v3.14.2 — 17 december 2026
- Opstart: realistischere treinkop (hoekiger, grote voorruit, lichtkrant, koplampen in donkere behuizing, buffers en koppeling)

### v3.14.1 — 17 december 2026
- Opstart: trein komt recht op je af onder de bovenleiding, met koplampen aan en lichtbundel op het spoor

### v3.14.0 — 17 december 2026
- **Nieuwe opstart**: de lijn tekent zich op en de stations lichten één voor één op terwijl een rood treinlicht van Dordrecht naar Geldermalsen raast; logo komt binnen; laadstappen als checklist met vinkjes; daarna zoomt het laadscherm weg en schuift de app in beeld (balk, kaarten en tabbalk na elkaar)
- Nieuwe iPhone-opstartbeelden die naadloos overgaan in het laadscherm

### v3.13.0 — 17 december 2026
- **Perrons aan de echte kant** in het sporenplan en de rijmodus: berekend uit de perrons in OpenStreetMap tegenover de ProRail-spoorligging (eilandperron tussen de sporen waar dat zo is). In de rijmodus *perron links/rechts* bij het volgende station als er maar aan één kant een perron ligt
- **Overwegen in het sporenplan**: weg dwars over het spoor met soort (AHOB, AKI, …) en naam

### v3.12.1 — 17 december 2026
- Nieuw brugicoon: ophaalbrug-pictogram (klep omhoog boven het water als hij open is, plat met trein erop als hij dicht is)

### v3.12.0 — 17 december 2026
- **Brugmeldingen mooi**: eigen icoon van een hefbrug (dek omhoog als hij open is, golvend water), blauwe kaart *Brug open* met hoe lang al, welk traject en welke treinen naderen; groene kaart *Brug weer dicht* (10 min zichtbaar). Ook in je rit als de brug vóór je ligt
- Pushmelding met eigen brug-icoon en 🌉 / ✅

### v3.11.2 — 17 december 2026
- **GPS gaat voor NS**: loopt NS voor op waar je echt bent (bv. s nachts), dan blijft het volgende station het station dat nog moet komen
- **Eindpunt via GPS**: sta je stil op Gorinchem, Dordrecht of Geldermalsen, dan telt dat meteen als aangekomen: finish-scherm en automatisch keren naar je volgende rit, ook als NS nog rijdt zegt

### v3.11.1 — 16 december 2026
- Rand om ritnummers subtieler (dun, half doorzichtig)

### v3.11.0 — 16 december 2026
- **Ritnummers met witte rand**, overal in de app, zodat je ze direct ziet
- Lijn: tik op een trein in het overzicht of in de tabel opent meteen de rit

### v3.10.3 — 16 december 2026
- Statusbalk van de iPhone heeft een eigen achtergrond: geen knoppen meer door klok en bereik heen bij scrollen

### v3.10.2 — 16 december 2026
- Werkzaamheden alleen nog voor de Merwedelingelijn en station Dordrecht zelf (geen Rotterdam–Dordrecht meer), met label
- Tabbalk springt op iPhone niet meer naar het midden van het scherm

### v3.10.1 — 16 december 2026
- Stellen goed geteld: per stelnummer, niet per bak (een GTW telde als dubbel)

### v3.10.0 — 16 december 2026
- **Materieel per rit**: icoontjes voor enkel of dubbel stel op het overzicht en in de rit (type, zitplaatsen, stelnummers, waar gekoppeld of ontkoppeld wordt), als NS dat meegeeft
- **Drukte per station** (rustig / gemiddeld / druk) in de rit
- **Werkzaamheden komende week** op het overzicht, met wanneer en het advies; *raakt jouw dienst* als het op je dienstdag valt
- NS-meldingen ook op het overzicht als je geen trein volgt

### v3.9.2 — 16 december 2026
- **Melding bij brugopening**: op je telefoon (pushmelding via de server, ook als de app dicht is) en in de app, bij openen én weer dicht. Op het overzicht staat bovenaan een blauwe kaart zolang een brug openstaat

### v3.9.1 — 16 december 2026
- Dagboek mooier: ring met % op tijd, kerncijfers, tijdlijn van de dag (staaf per rit naar vertraging, banden voor brug open en NS-meldingen, kruisjes voor uitval)

### v3.9.0 — 16 december 2026
- **Dagboek van de lijn** (tab Log): per dag het aantal ritten, % op tijd, grootste vertraging (welke trein, waar, hoe laat), uitgevallen ritten, NS-meldingen met oorzaak, **brugopeningen** (Wantijbrug, Baanhoekbrug, Merwedekanaal) en alle vertraagde ritten. Terugbladeren per dag, 60 dagen bewaard
- De server houdt dit elke 2 minuten bij via de cron, ook als je geen trein volgt
- Brugopeningen uit de open data van NDW; stond een brug open tijdens extra rijtijd, dan noemt de oorzaak-analyse dat
- `api.php?a=bruggen` laat zien welke brugmeldingen rond de lijn in de NDW-feed staan

### v3.8.1 — 16 december 2026
- **Slimmere oorzaak**: zoekt door naar de echte bron. Wachten op een kruising → waarom de tegentrein te laat was (en waarom díe te laat was, 2 stappen diep). Te laat vertrokken → hoe laat de aankomende trein binnenkwam en of de keertijd te krap is
- **Patronen**: *Komt vaker voor: 5× in de laatste 7 dagen op deze plek* en *Structureel: dit stuk duurt gemiddeld 1:10 langer dan de dienstregeling* (uit de geleerde rijtijden)
- Verloor de trein vóór je op hetzelfde stuk ook tijd, dan wijst dat op een snelheidsbeperking, sein of werk

### v3.8.0 — 16 december 2026
- **Trein aantikken op het overzicht** opent een dialoog: vertraging nu, *Deze trein volgen*, en alle stations met tijden
- **Vertragingsdiagnose**: hoe de vertraging is ontstaan, op volgorde: te laat vertrokken (en of de aankomende trein te laat binnenkwam), langer onderweg tussen twee stations, langer stilgestaan (wachten op kruising met welke trein), NS-meldingen. Op het overzicht staat de grootste oorzaak onder elke vertraagde trein
- Geen haperingen of inspringen meer bij het verversen: alleen wat echt verandert wordt opnieuw getekend

### Server: config.php — 16 december 2026
- Sleutels en codes staan nu in **config.php**; api.php kun je voortaan vervangen zonder iets opnieuw in te vullen
- `api.php?a=testpush&k=CRON_KEY` stuurt een testmelding naar je telefoon

### v3.7.1 — 16 december 2026
- Wachten op een station (kruising) telt nu vanaf de **geplande vertrektijd**: *Wachten na vertrektijd +1:11*, met totale stilstand en op welke trein je wacht als bijzaak. Ook in de klok, de tegel en de rijmodus

### v3.7.0 — 16 december 2026
- **Pauze-assistent**: tijdens je pauze een grote aftelring tot je moet gaan (pauze-einde min je looptijd, in te stellen bij ⚙), daarna je volgende rit met spoor, de binnenkomende trein die je overneemt met vertraging en keertijd, en of je zelf later binnenkwam (pauze korter). Melding met geluid zodra je moet lopen

### v3.6.0 — 16 december 2026
- **Overzicht als startscherm**: standaard geen trein gekozen. Je ziet de klok, de status van de lijn, een lijnstrook met alle rijdende treinen (tik om te volgen), weer, NS-meldingen, je dienststap, *Rijdt nu* en *Vertrekt binnen 30 min*
- Terug naar het overzicht via *Kies trein* → *Overzicht*
- Rijdt je trein via GPS of volgt de app je dienst, dan kiest hij nog steeds zelf de juiste trein

### v3.5.1 — 16 december 2026
- Trein kiezen: *Rijdt nu* (met positie en vertraging) apart van *Vertrekt binnen 15 min*; ritten die pas later vertrekken staan er niet meer tussen

### v3.5.0 — 16 december 2026
- **Cockpit-look**: verlichte meters voor afwijking en snelheid, gloeiende cijfers, voortgang als spoorstaaf met pulserende trein, gloedlijn in de kleur van je afwijking
- Glazen kaarten met diepte, sfeervolle achtergrond, subtiele lichtschittering

### v3.4.1 — 16 december 2026
- Snelknoppen weer weg, Rijmodus-kaart terug (gebaren en status sturen blijven)

### v3.4.0 — 16 december 2026
- **Snelknoppen** op Live: Rijmodus, Mijn rit, Sporenplan, OCC (met live info eronder)
- **Hero:** tikken opent je rit met alle stations, lang vasthouden start de rijmodus
- **OCC:** status sturen via WhatsApp of kopiëren ("Trein 7273 · +2 min · volgend …")
- Sneller opstarten: lettertype laadt niet meer blokkerend

### v3.3.2 — 16 december 2026
- **Dienst-widget voor je vergrendelscherm** via de gratis app Scriptable (`Dienst-widget.js`): huidige stap en wat daarna, leest `api.php?a=widget`

### v3.3.1 — 16 december 2026
- **Achtergrondmeldingen controleren** (⚙): checkt beginscherm, toestemming, pushabonnement, cron op de server, dienst op de server, en stuurt een testmelding

### v3.3.0 — 16 december 2026
- **Dienststap op je vergrendelscherm**: stille melding *Nu: … tot hh:mm* met *Daarna …*, vervangt zichzelf bij elke nieuwe stap (via de server, met de statusmelding aan)

### v3.2.2 — 16 december 2026
- Dienst als **tijdlijn**: duidelijke iconen in vaste kleuren, ritnummer groot met bestemming, sporen als labels (Ddr 15 → Gr 1), duur per regel, opmerkingen als label (🚃 3 stellen), korte handelingen compact
- **Elke regel aantikbaar**: details met tijd en duur, van/naar met sporen, opmerkingen, uitleg van de code; bij een rit *Rit bekijken* en *Deze rit volgen*

### v3.2.0 — 16 december 2026
- **Dienstkaartje lezen veel beter**: 5- en 6-cijferige ritnummers (34275, RS41), rangeerritten (R 904105) met van/naar, opstelplaatsen zoals DdrLU en Ddr32A
- Nieuwe handelingen: Technische controle, Reserve, Ontkoppelen voor/achter, Dagstart+KMstand; eigen code (TC, OV, OA, L, A) blijft zichtbaar
- Opmerkingen zonder tijd (*Rit rijdt met 3 stellen*, *Opbouwen treinstellen sp16*) worden aan de juiste regel gekoppeld
- Eén tijd gelezen bij een handeling: einde wordt het begin van de volgende regel

### v3.1.0 — 16 december 2026
- **Geleerde rijtijden per baanvak, in beide richtingen**: uit je eigen GPS (wegrijden → stilstaan) en uit de gerealiseerde NS-tijden van alle treinen; uitschieters tellen niet mee
- Het verschil tussen NS-‘vertrokken/aangekomen’ en je GPS wordt geleerd en gecorrigeerd
- Treinen zonder GPS bewegen op de geleerde rijtijd met optrekken en afremmen i.p.v. lineair; jouw ETA mengt GPS-snelheid met de geleerde rijtijd vanaf het echte wegrijden
- Rijtijd zichtbaar in de route (⏱), in de rijmodus (*rit ±m:ss*) en als tabel in Log

### v3.0.5 — 16 december 2026
- NS-melding nog vollediger: advies, oorzaak, gevolgen, treinmaatregelen, periodes, trajecten, start en laatst bijgewerkt; alle overige tekst uit de melding onder *Meer informatie*

### v3.0.4 — 16 december 2026
- Fix: geen kruising meer op Baanhoek, Blauwe Zoom (en op de server ook Arkel): daar ligt één spoor
- Fix: eigen trein in het sporenplan op dezelfde GPS-positie als bovenin
- NS-meldingen openklikbaar (banner, meldingencentrum, rijmodus): situatie, oorzaak, gevolgen, extra reistijd, verwachting, advies, alternatief vervoer, stations

### v3.0.3 — 16 december 2026
- Rijkaart uitgezet: de rijmodus toont weer het schematische sporenplan (eigen trein wel op GPS-positie)

### v3.0.2 — 16 december 2026
- Rijkaart strakker: dunne gelijkmatige spoorlijnen zonder omlijning, jouw spoor wit, bruggen als zachte band; spoornummers niet meer over elkaar; treinlabel niet meer over een stationsnaam

### v3.0.1 — 16 december 2026
- Rijkaart schematisch en strak: geen fototegels meer; omgeving als eigen lijnen uit OpenStreetMap (water, rivieren, hoofdwegen) heel ingetogen, perrons als grijze vlakken, spoorbruggen met dek

### v3.0.0 — 16 december 2026
- **Rijkaart opnieuw gebouwd**, zonder kaartbibliotheek of WebGL: eigen tekening op de echte ProRail-spoorligging (PDOK *spooras*: alle sporen, ook emplacementen), spoorbruggen uit OpenStreetMap, omgeving als gedimde kaarttegels
- Fix: de kaart werd direct weer weggeschakeld door de rijmodus (daarom zag je steeds het schema)
- Treinen op ware lengte langs het spoor; spoornummers bij stations; jouw spoor rood; knijpen/slepen/tikken; spoorligging 30 dagen bewaard op de telefoon

### v2.9.2 — 16 december 2026
- Fix: rijkaart viel terug op het schema bij één mislukte kaarttegel; nu alleen als de kaart na 15 s nog niet geladen is, met de reden erbij

### v2.9.1 — 16 december 2026
- Rijkaart laadt robuuster (tweede bron voor de kaartbibliotheek, ook proberen in de Claude-viewer) en toont waarom hij niet laadt; tik op *Kaart* om opnieuw te proberen

### v2.9.0 — 16 december 2026
- **Rijkaart** in de rijmodus: echte kaart (OpenFreeMap / OpenStreetMap) met alle sporen, zijsporen en spoorbruggen op de voorgrond en de omgeving gedimd; licht/donker; schakelen tussen *Kaart* en *Schema*
- Volgt je trein op **GPS**, rijrichting naar boven; je trein wordt op het juiste spoor gezet (GPS weegt het zwaarst, bij twijfel rechts rijden en vasthouden aan het vorige spoor)
- Andere treinen op hun spoor, met *wacht* bij kruisen; tik op trein of station
- Schema: eigen trein staat nu op de GPS-positie als die er is

### v2.8.4 — 11 december 2026
- Ritdetails van een vervallen rit: *rijdt niet*, alleen geplande tijden (doorgestreept), geen ‘vertrokken ✓’ meer

### v2.8.3 — 11 december 2026
- Fix: kruising met een rit die niet rijdt; vervallen ritten tellen nergens meer mee (kruising, keren, sporenplan, gebeurtenissen; app én server)

### v2.8.2 — 11 december 2026
- Vervallen ritten verdwijnen uit het sporenplan, het overzicht en de gebeurtenissen; ingekorte ritten rijden alleen nog het stuk dat echt rijdt
- Kies je een rit die niet rijdt, dan zegt de app dat (*rijdt niet (vervallen)*)

### v2.8.1 — 11 december 2026
- **Melding bij uitval**: een rit op de lijn die niet rijdt (ook door dienstregelingswijziging) of korter rijdt, met reden van NS; eigen klank; ook als pushmelding via de server

### v2.8.0 — 11 december 2026
- **Scherm blijft aan** in de hele app (uit te zetten in ⚙)
- Bovenbalk kleurt mee met je afwijking: groen op tijd, rood te laat, oranje te vroeg
- Voortgangsbalk met lichtgevende kop; waarden die veranderen schuiven kort in beeld
- Kaarten komen gestaffeld binnen bij wisselen van tabblad
- Emoji vervangen door strakke lijn-iconen (welkom, toestemmingen, dienstrapport)

### v2.7.4 — 11 december 2026
- Fix: kruisingen met korte ritten (71xx Dordrecht–Gorinchem) werden niet getoond; tegenrichting wordt nu bepaald op ligging, niet op eindstation (app én server)

### v2.7.3 — 11 december 2026
- Rijmodus weer als gewone kaart, met rood icoonvakje

### v2.7.2 — 11 december 2026
- *Mogelijke verstoring* niet meer bij wachten op een kruising: komt er binnen 15 min een tegenligger aan op dat station, dan is het stilstaan verklaard (app én server)

### v2.7.1 — 11 december 2026
- Geen *mogelijke verstoring* meer als een trein wacht op een tegenligger die zelf te laat was (app én server)

### v2.7.0 — 11 december 2026
- **Nieuw uiterlijk**: zwevende glazen tabbalk, bovenbalk met afgeronde onderkant en rode gloed, zachtere knoppen
- Kaarten met fijne rand en diepte, kopjes in kleine hoofdletters, grotere paginatitels
- Donkere achtergrond met subtiel verloop

### v2.6.0 — 11 december 2026
- **Welkom bij eerste start**: 4 schermen om doorheen te vegen — wat de app doet, op je beginscherm zetten (stappen voor iPhone, installatieknop op Android), toestemmingen (meldingen, locatie, geluid) en starten
- Installatiebalk in de browser zolang de app niet op je beginscherm staat (hooguit eens per 3 dagen)
- Vensters (sheets) met greepje, **omlaag vegen om te sluiten**
- Live: **omlaag trekken om te verversen**
- Tabbalk met oplichtend actief icoon; kaarten veren in bij tikken

### v2.5.0 — 11 december 2026
- **App-beleving**: vloeiende overgang tussen tabbladen, vegen tussen tabbladen, trilling bij tikken en meldingen (iPhone iOS 18+ en Android)
- Treinen **glijden** over het sporenplan (bewegende laag 4× per seconde, sporen blijven staan)
- Opstartscherm voor iPhone, geen stuiteren meer bij scrollen, laad-placeholders i.p.v. “Laden…”
- **Meldingsgeluid per soort**: storing, route gewijzigd, spoorwijziging, mogelijke verstoring, overstappers (aan/uit in ⚙)
- **Dienstrapport**: ritten, km, stiptheid, gemiddelde afwijking, stiptste rit en meeste vertraging; via Dienst of automatisch na je laatste rit

### v2.4.2 — 11 december 2026
- *Vertraging loopt op* toont nu hoeveel: “nu +4 min vertraging (was +1) tussen …”

### v2.4.1 — 11 december 2026
- Gebeurtenissen: geen vertrek meer van een trein die nog op een kruising wacht (zelfde logica als het sporenplan)
- Sporenplan: tik op een station voor vertrek- en aankomsttijden

### v2.4.0 — 11 december 2026
- Sporenplan: twee tegenliggers kunnen niet meer tegelijk op enkelspoor staan; wie later vertrok staat op het station met *wacht*
- Stadspolders: dubbelspoor naar Dordrecht netjes getekend (geen zigzag meer)

### v2.3.9 — 11 december 2026
- Neerslag nu van de **Buienradar-radar** (gratis, elke 5 minuten, 2 uur vooruit) i.p.v. alleen het weermodel; via `api.php?a=rain` met 4 min cache
- Gebeurtenissen: vertrek staat nooit meer vóór aankomst van dezelfde trein

### v2.3.8 — 11 december 2026
- Live-pagina opgeruimd: rijweergave (2D/3D) eruit, rijmodus blijft
- Kaart *Volgende kruising* alleen als er echt een kruising is
- Keren alleen nog als melding, geen kaart meer

### v2.3.7 — 11 december 2026
- Vertrekkende ritten in Dordrecht/Geldermalsen pas zichtbaar 3 minuten voor vertrek, en alleen als de binnenkomende trein er al staat; geen ↻-koppellabels meer
- Voorbeelddata: MLL in Dordrecht op spoor 15

### v2.3.5 — 11 december 2026
- Fix: keertreinen koppelen op dienstregeling, één-op-één en zelfde serie eerst (7238 ↻ 7247, niet 7147)

### v2.3.4 — 11 december 2026
- Fix: kruisingen in Sliedrecht, Baanhoek en Stadspolders werden overgeslagen (daar heeft ProRail geen spoorasdata)

### v2.3.3 — 11 december 2026
- Sporenplan **schematisch en simpel**: bij Dordrecht en Geldermalsen alleen de sporen die de MLL gebruikt
- Keertrein: de vervolgrit verschijnt pas als de aankomende trein er staat; het label van de aankomende trein toont ↻ en het vervolgnummer

### v2.3.2 — 11 december 2026
- Treinen staan in het sporenplan op hun **echte perronspoor** (NS-spoor, ook bij spoorwijziging), met spoornummers bij elk station
- Geldermalsen met 7 sporen en Dordrecht met al zijn perronsporen, met aansluiting van de MLL via wissels; sporenlijst vult zich aan uit NS-vertrektijden

### v2.3.1 — 11 december 2026
- Sporenplan **verticaal**: Dordrecht boven, Geldermalsen onder; stationsnaam en km links, treinlabels rechts; meelopen door te scrollen

### v2.3.0 — 11 december 2026
- **Sporenplan op schaal**, in de stijl van sporenplan.nl: horizontaal (Dordrecht links, Geldermalsen rechts), rechte sporen, wissels als schuine lijnen, perrons als omtrek, stationsnaam en km-stippellijn eronder. Sporen en passeersporen op hun echte kilometer uit de ProRail-spoorassen
- Treinen op schaal op het juiste spoor (rechts rijden: richting Geldermalsen onderste spoor), met nummer en vertraging erboven; tik een trein voor zijn rit
- In de rijmodus loopt het sporenplan met je mee (ruimte vooruit in je rijrichting), zelf vegen kan, − / + om in of uit te zoomen
- In Lijn staat het sporenplan bovenaan (licht als papier bij dagweergave, donker 's nachts); het overzicht met alle stations staat eronder

### v2.2.1 — 11 december 2026
- Rijmodus-sporenplan realistischer: ballastbed, dwarsliggers en twee rails, bredere passeersporen met vloeiende wissels, echte perrons
- Treinen als treinstel met ramen en neus in de rijrichting, je eigen trein rood met gloed
- Treinen staan nu altijd precies op het spoor (ook in de wissel), niet meer zwevend naast de lijn

### v2.2.0 — 11 december 2026
- **Rijmodus met meelopend sporenplan:** groot en ingezoomd, jij in het midden, alle andere treinen erop met vertraging en richting, echte dubbel- en passeersporen. Zelf omhoog/omlaag scrollen om vooruit of achteruit te kijken; na 8 s (of met "Volg mij") loopt hij weer met je mee
- **Alles tikbaar:** trein in het sporenplan → zijn rit; station → vertrek/aankomst; kruising, stilstaande collega of overstappers → die trein; volgend station → stationsbord
- Wissels, overwegen en kilometers uit de rijmodus gehaald; compacter bovenin zodat het sporenplan de ruimte krijgt

### v2.1.0 — 11 december 2026
- **Rijmodus vernieuwd, alles op één scherm zonder scrollen:**
  - groot cijfer: afwijking, of aftellen / "na vertrektijd" op het station; eronder de prognose voor je eindpunt
  - ritbalk met alle stations, waar je bent en waar je kruist (⇄) of stations vervallen (×)
  - volgend station met tijd, spoor (spoorwijziging paars), afstand en aftelklok
  - slimme regels, alleen wat nu telt en het belangrijkste eerst: route gewijzigd, kruising (wie wacht hoe lang), NS-storing, spoorwijziging, stilstaande collega, overstappers, gladheid/mist
  - wissels en overwegen vooruit naast elkaar; onderaan snelheid, wat er na deze rit komt en km
  - op kleinere schermen toont hij automatisch minder regels

### v2.0.0 — 11 december 2026 · assistent
- **Eindpunt met finishvlag:** aangekomen op je eindpunt → scherm met wapperende finishvlag, je aankomst (+/− min) en je volgende rit (uit je dienst, anders de keertrein) met aftelling. Na 5 s schakelt de app vanzelf door naar het nieuwe treinnummer (of "Blijf op deze rit")
- **Automatisch keren** staat standaard aan; met een dienst bepaalt de dienst de volgende rit
- Niet meer te vroeg doorschakelen: zolang je nog rijdt (ook met vertraging) blijft de app op je huidige rit; GPS-herkenning gaat tijdens pauze/keren niet tegen je dienst in
- **Route gewijzigd:** laat de verkeersleiding je ergens anders keren, eerder beginnen of stations overslaan (NS meldt die stations als vervallen), dan direct trillen + melding + vaste banner, oranje kaart in de rijmodus, en de app rekent met het nieuwe eindpunt (keren, finish, volgende rit). Ook als pushmelding via je server
- **Gesproken assistent** (🔈 in de rijmodus, standaard uit): aankomst + volgende rit, "nog één minuut tot vertrek", "vertrektijd", kruising, route gewijzigd
- Nachtsimulatie uitgebreid met een omgeleide rit (`SIM_CUT=19:55`: 7273 keert in Gorinchem, 7272 begint daar)

### v1.9.1 — 11 december 2026
- Rijmodus: **kruising** op het station waar je naartoe rijdt (welke trein, wie wacht en hoe lang, wie eerst binnen is)
- Rijmodus: knop **Lijn** om even het sporenplan te bekijken; met "Terug naar rijmodus" weer terug (scherm blijft aan)

### v1.9.0 — 11 december 2026
- **Rijmodus:** knop in Live. Rustig donker scherm met in grote cijfers je afwijking (groen/oranje/rood), het volgende station met aankomst/vertrek, spoor en aftelklok, de eerstvolgende twee wissels/overwegen met afstand, snelheid en km. Op het station: tijd tot vertrek of rood "+1:26 na vertrektijd". Het scherm blijft aan (Screen Wake Lock). Sluiten met ✕ of naar beneden vegen

### v1.8.7 — 11 december 2026
- Gebeurtenissen: voorbeelddata kan nooit meer in de echte lijst terechtkomen; de oude bewaarde lijst wordt één keer gewist

### v1.8.6 — 11 december 2026
- Gebeurtenissen volgen live (nieuwste bovenaan schuift erin), **pauzeren** zodra je erin veegt, knop "↑ N nieuw · hervatten" of terug naar boven om te hervatten; oudere regels laden vanzelf bij doorscrollen

### v1.8.5 — 11 december 2026
- Gebeurtenissen alleen nog van de lijn: elke aankomst en elk vertrek van alle treinen (uit de NS-ritdata, ook van vóór het openen van de app, 6 uur bewaard) plus verstoringen en spoorwijzigingen; geen app-meldingen meer

### v1.8.4 — 11 december 2026
- Gebeurtenissen staan nu als gewone kaart onderaan **Live** (laatste 6, 'Meer tonen' voor alles) in plaats van een zwevend balkje in Lijn

### v1.8.3 — 11 december 2026
- Lijnoverzicht weer ruimer en scrollbaar (niet meer alles op één scherm geperst)

### v1.8.2 — 11 december 2026
- Legenda uit het lijnoverzicht gehaald: meer ruimte voor het sporenplan

### v1.8.1 — 11 december 2026
- **Beesd** toegevoegd (ontbrak in de stationslijst) en alle stations op hun officiële ProRail-positie en -kilometer
- Sporenplan: spoorassen worden per kilometerlint Geldermalsen–Dordrecht opgehaald (één kleine aanvraag); passeersporen Beesd, Leerdam, Gorinchem, Boven-Hardinxveld en Hardinxveld-Giessendam; Sliedrecht–Dordrecht aangevuld (daar staat bij ProRail nu alleen het nieuwe ontwerp)
- Lijnoverzicht past op één scherm, compacte stationsregels, treinlabels rechts
- **Gebeurtenissen**: aankomst en vertrek per station en meldingen, nieuwste bovenaan

### v1.8.0 — 11 december 2026
- **Sporenplan uit ProRail-data:** het lijnoverzicht tekent nu het echte spoor uit de ProRail-spoorassen (`spooras`): enkelspoor, dubbelspoor en passeersporen precies waar ze liggen, en stations met 3 sporen
- Per station: aantal sporen en de spoornummers die de treinen gebruiken (NS-data)
- **Kruisingen alleen nog waar het kan:** in het lijnoverzicht en bij "Volgende kruising" alleen op stations met een passeerspoor, niet meer op enkelspoor of het eindstation
- Legenda met enkelspoor / dubbelspoor / perron

### v1.7.2 — 11 december 2026
- Meldingencentrum openen: **naar beneden trekken op de bovenbalk** (treinnummer en knoppen), dus onder de camera. Tikken op de knoppen werkt gewoon
- Wegvegen voelt als iOS: melding volgt je vinger, een snelle veeg is genoeg, daarna schuift de lijst netjes dicht. De lijst wordt niet meer opnieuw opgebouwd terwijl je veegt

### v1.7.1 — 11 december 2026
- Meldingencentrum opent alleen nog door **vanaf de bovenrand** flink naar beneden te vegen (niet meer per ongeluk bij scrollen)
- Meldingen in het centrum **opzij vegen** om ze weg te halen; NS-storingen blijven staan tot ze zijn opgelost

### v1.7.0 — 11 december 2026
- **Dienstkaartje lezen veel beter:** de foto wordt eerst schoongemaakt (grijze banden, kreukels en schaduw weggerekend, daarna zwart-wit) en op volle resolutie gelezen
- Slimme herkenning: OCR-fouten in tijden (`17:AT`, `4:04`, `90:41`) en stations (`Dadr15`) worden hersteld met de volgorde van de dienst; ritnummers worden gecontroleerd bij NS (`7205` → `7265`)
- Onzekere regels krijgen een oranje rand in de editor
- Foto kiezen uit je fotorol kan nu ook (niet alleen camera)

### v1.6.1 — 11 december 2026
- **Vertrek met vertraging:** de klok telt af naar de *geplande* vertrektijd, niet naar de NS-prognose. Ben je te laat, dan zie je rood "+1:27 na vertrektijd": vertrekken zodra je klaar bent
- **GPS bij wegrijden:** zodra je > 60 m van het perron rijdt (> 7 km/u) springt de app direct naar het volgende station, ook als NS nog "vertrekt over 1 min" zegt

### v1.6.0 — 11 december 2026
- **GPS-controle:** rijd je (GPS) terwijl de gevolgde rit stilstaat, pas over uren vertrekt of al klaar is, dan zoekt de app zelf de rit die nu rijdt
- Stationsnaam *Dordrecht Stadspolders* gelijk aan NS (die halte werd niet herkend)
- Minder NS-aanroepen: dezelfde rit wordt 40 s onthouden
- **Nachtsimulatie** (`test/sim_night.py`): een hele avonddienst 17:25 – 02:05 met nep-NS en GPS, zie hieronder

### v1.5.3 — 11 december 2026
- Rit na middernacht: NS-datum in hun eigen formaat opvragen; lukt dat niet, dan de dienstregeling van de juiste nacht gebruiken

### v1.5.2 — 11 december 2026
- Updates komen direct binnen: de app vraagt de pagina altijd vers op
- Melding "Nieuwe versie" als er een update online staat; tik erop om meteen bij te werken

### v1.5.1 — 11 december 2026
- Na middernacht haalde de app soms de rit van de volgende nacht op (vertrek "over 23:20:39"). Nu kiest hij de rit die echt rijdt, ook in het lijnoverzicht, kruisingen en op de server

### v1.5.0 — 11 december 2026
- Versienummer in het opstartscherm en in ⚙ Instellingen; melding na een update
- Kilometrering ijken op hectometerborden
- Diensten na middernacht horen bij de juiste dienstdag (tot 03:00)
- Lijnoverzicht toont ook de korte ritten Dordrecht – Gorinchem
- Geen valse "kruising" meer met je eigen keertrein op het eindstation
- Spoorwijzigingen als melding, met doorgestreept oud spoor in de route
- Meldingencentrum: van boven naar beneden vegen, op tijd gesorteerd, 48 uur bewaard
- NS-storingen staan vast tot ze zijn opgelost
- Grotere meldingen bovenin
- Eerste openbare webversie

### Eerder (zonder versienummer)
Live rit en GPS, kruisingen, keren, pushmeldingen, ritlogboek, spoorligging en kilometrering, lijnoverzicht, weer, dienstmodus met OCR, verstoringsdetectie, offline, OCC-knoppen, nachtmodus, rijweergave, overstappers in Geldermalsen.

## Nachtsimulatie (test)

`test/sim_night.py` speelt een complete avonddienst af (opstap 17:31, laatste rit 7290 tot 01:53) in een echte browser met een versnelde klok:

- een **nep-NS** die zich gedraagt als de echte: na middernacht geeft `/v2/journey` de rit van de *volgende* nacht
- twee varianten: NS begrijpt de datum (`respect`) of negeert hem (`ignore`)
- **GPS** die met de dienst meerijdt, elke 10 seconden een positie
- elke 2 minuten controle: juiste treinnummer, geen absurde aftelklok, geen JS-fouten

```
python3 -m http.server 8767        # in de map met index.html
python3 test/sim_night.py ignore   # of: respect
```

Uitslag v1.6.0: 0 problemen in beide varianten, ook na middernacht. Dezelfde test op v1.5.2 laat precies de fout zien die op de lijn optrad ("23:54:49 tot vertrek").

## Voor ontwikkelaars

- Alles zit in één bestand: `index.html` (vanilla JS, geen build-stap). `sw.js` regelt offline gebruik.
- Versie ophogen: `APP_VER` en `APP_DATE` in `index.html`, `CACHE` in `sw.js`, en dit bestand.
- Data: [NS Reisinformatie API](https://apiportal.ns.nl), [ProRail spoorwegen via PDOK](https://api.pdok.nl/prorail/spoorwegen/ogc/v1), [Open-Meteo](https://open-meteo.com), [OpenFreeMap](https://openfreemap.org).

---

<div align="center"><sub>Niet officieel: geen product van Qbuzz, NS of ProRail. Volg altijd de seinen, de regels en de aanwijzingen van de verkeersleiding.</sub></div>
