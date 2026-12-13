# Resor i VR

En webbsida där man kan besöka platser i världen med 360-bilder och "gå" längs gatan.
Den är gjord för Quest-webbläsaren, men fungerar också på en vanlig dator (dra med musen för att titta runt).

Digidelcenter, Nyköpings stadsbibliotek.

## Så används den

1. Öppna sidan i webbläsaren i Quest-headsetet.
2. Välj en plats, eller skriv en ort i sökrutan.
3. Tryck på **Gå in i VR-läge**.
4. Inne i VR finns knappar nedanför blicken: **Framåt**, **Bakåt**, **Nästa plats** och **Avsluta VR**.
   - Peka med handkontrollen och tryck på avtryckaren, **eller**
   - titta på en knapp i knappt två sekunder, så trycks den in av sig själv. Då behövs inga kontroller.
5. Knapparna följer med om man vrider sig runt.

## Var kommer bilderna ifrån?

- **Panoramax**: öppna gatubilder, mest från Frankrike. Behöver ingen nyckel.
- **Mapillary**: öppna gatubilder från hela världen. Behöver en gratis nyckel (se nedan).
- **Platssök**: OpenStreetMap (Nominatim).

Fotografens namn och licensen visas under bilden och inne i VR, så som licenserna kräver.
Det finns inte bilder överallt. Om en plats saknar 360-bilder säger sidan det.

## Skaffa Mapillary-nyckel (gratis, cirka 5 minuter)

Utan nyckel fungerar bara platser i Frankrike.

1. Gå till <https://www.mapillary.com> och skapa ett konto med bibliotekets eller jobbets e-post.
2. Gå till <https://www.mapillary.com/dashboard/developers> och tryck **Register application**.
3. Fyll i ett namn (till exempel "Resor i VR Digidelcenter"), en kort beskrivning och en webbadress (sidans adress).
   Kryssa bara i **READ** under behörigheter.
4. När appen är skapad visas en **Client Token** som börjar med `MLY|`. Kopiera den.
5. Öppna filen `platser.js` på GitHub, tryck på pennan (**Edit**), klistra in nyckeln mellan citattecknen
   på raden `window.MAPILLARY_NYCKEL = '';` och tryck **Commit changes**.

Nyckeln syns för den som läser sidans kod. Det är så Mapillary är tänkt att användas, och nyckeln kan bara läsa öppna bilder.
Om den skulle missbrukas kan du ta bort den och skapa en ny på samma sida.

## Lägga upp sidan på nätet med GitHub Pages (inga kommandon behövs)

WebXR (VR-läget) kräver en adress som börjar med `https://`. GitHub Pages ger det gratis.

1. Repot måste vara **publikt** för att GitHub Pages ska vara gratis: **Settings → General → Danger Zone → Change visibility**.
   Det finns inga hemligheter eller personuppgifter i koden.
2. Gå till **Settings → Pages**. Under **Build and deployment** väljer du **Deploy from a branch**, grenen **main** och mappen **/ (root)**. Tryck **Save**.
3. Efter en minut eller två visas adressen överst på samma sida, ungefär `https://digidelcenternykoping-afk.github.io/vr-resor/`.
4. Öppna adressen i Quest-webbläsaren och lägg till den som bokmärke.

## Ändra platserna

Öppna `platser.js` på GitHub och redigera listan. Varje plats har ett namn och koordinater (lat, lon).
Koordinater får du genom att högerklicka på en plats på <https://www.openstreetmap.org> och välja **Visa adress** eller **Centrera kartan här**: siffrorna står i adressfältet.

## Säkerhet och integritet

- Sidan sätter **inga kakor** och sparar **ingenting** i webbläsaren.
- Ingen inloggning och ingen statistik.
- Sidan hämtar bara från: `api.panoramax.xyz`, `graph.mapillary.com`, `nominatim.openstreetmap.org` och deras bildservrar.
  De tjänsterna ser besökarens IP-adress, som vid alla besök på nätet.
- Det man skriver i sökrutan skickas till OpenStreetMap. Skriv orter och sevärdheter, inte hemadresser.
- Panoramax och Mapillary suddar automatiskt ut ansikten och registreringsskyltar i bilderna.
- Sidan har en innehållspolicy (CSP) som bara tillåter sidans egna skript.
- A-Frame 1.8.0 ligger som kopia i `lib/` så att inga skript hämtas från andra webbplatser.
  Titta en gång i månaden på <https://github.com/aframevr/aframe/releases> om det finns en säkerhetsuppdatering.

## Filer

| Fil | Vad den gör |
|---|---|
| `index.html` | Själva sidan |
| `platser.js` | Platserna och Mapillary-nyckeln. Den här filen ändrar du. |
| `app.js` | Hämtar bilder och sköter knapparna |
| `komponenter.js` | Gör att knapparna i VR följer med blicken |
| `style.css` | Utseende |
| `lib/` | A-Frame (MIT-licens) |
