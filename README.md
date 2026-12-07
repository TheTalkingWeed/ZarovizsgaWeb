# Záróvizsga-tételek

Blazor WebAssembly alkalmazás a mérnökinformatikus BSc záróvizsga 15 tételének átnézéséhez és gyakorlásához. Minden tétel A és B részből áll. Az oldalon elolvashatod a tételek tömör kidolgozását, kvízekkel gyakorolhatsz, és követheted a haladásodat.

**Élő oldal:** <https://thetalkingweed.github.io/ZarovizsgaWeb/>, telepítés nélkül, böngészőből.

## Funkciók

- **Tételek:** a 15 tétel listája kereséssel és szűréssel. Minden tételnek külön oldala van, ahol váltani lehet az A rész, a B rész és a kettő együtt között. Egy részt „átnézettnek” is jelölhetsz.
- **Hanganyag:** minden tételrész fejlécében van egy **Meghallgatás** gomb. Ez egy lejátszó ablakot nyit, amely a következőket tudja:
  - lejátszás és szünet;
  - 10 vagy 30 másodperces tekerés előre és hátra;
  - idősáv, amellyel bárhová ugorhatsz;
  - lejátszási sebesség 0,75× és 2× között;
  - folytatás onnan, ahol legutóbb abbahagytad.

  Billentyűk a lejátszóban: `Szóköz` lejátszás/szünet, `←` / `→` 10 mp, `Shift` + `←` / `→` 30 mp, `Esc` bezárás.
- **Kvíz:**
  - Tételenkénti vagy vegyes kvíz (mind a 15 tételből).
  - Kérheted csak az A vagy csak a B részt.
  - Minden kvízben 15 véletlenszerű kérdés van, egyenként négy válaszlehetőséggel (a–d), keverve.
  - Minden válasz után azonnal megjelenik a magyarázat, a végén pedig az összesített eredmény és az összes kérdés áttekintése.
- **Okos kérdésválasztás:** bekapcsolható, hogy a még nem látott és az elrontott kérdések gyakrabban kerüljenek elő.
- **Haladás:**
  - Elsajátított kérdések: egy kérdés akkor számít elsajátítottnak, ha legutóbb helyesen válaszoltál rá.
  - Eredménygrafikon.
  - Tételenkénti statisztika: legjobb és utolsó eredmény, látott kérdések.
  - A kitöltések teljes előzménye.
- **Billentyűzet a kvízben:** az `a`–`d` billentyű választ, az `Enter` / `→` / `Szóköz` a következő kérdésre lép.
- **Reszponzív felület:** mobilon is használható.
- **Sötét mód:** az oldalsávból kapcsolható; alapból a rendszer beállítását követi.
- **Bezárható oldalsáv:** asztali nézetben az oldalsáv tetején lévő `«` gomb elrejti, a felső sáv `☰` gombja újra megnyitja; az oldal megjegyzi, nyitva vagy zárva hagytad. Mobilon az oldalsáv a `☰` gombbal nyíló menü.

Jelenleg **700 kvízkérdés** van, tételenként 46–48 (részenként kb. 23). Minden kvíz ebből a kérdésbankból választ 15-öt véletlenszerűen, így két kitöltés ritkán egyezik.

## Követelmények

- [.NET 10 SDK](https://dotnet.microsoft.com/download)

## Futtatás

```bash
cd ZarovizsgaWeb
dotnet run
```

Ezután nyisd meg a böngészőben: <http://localhost:5240>

## Közzététel

### GitHub Pages (automatikus)

A `main` ágra érkező minden push után a [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) workflow lefordítja és kiteszi az oldalt GitHub Pages-re. A workflow:

- a `<base href>` értékét a repó nevére állítja (`/ZarovizsgaWeb/`);
- létrehoz egy `404.html`-t, hogy az aloldalak (például `/kviz/5`) közvetlenül is megnyithatók legyenek;
- elhelyez egy `.nojekyll` fájlt, hogy a `_framework` mappa is kiszolgálásra kerüljön.

Egyszeri beállítás a repóban: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### Más statikus tárhely

```bash
dotnet publish -c Release
```

A kész oldal a `bin/Release/net10.0/publish/wwwroot` mappába kerül. Bármilyen statikus tárhelyre feltölthető, szerveroldali kód nem kell hozzá. Ha az oldal nem a domain gyökerében fut, az `index.html`-ben a `<base href="/" />` értékét az alkönyvtárra kell írni.

## Adattárolás

Az eredmények és a haladás **a böngésző localStorage-ában** tárolódnak (`zarovizsga.progress.v1` kulcs alatt). Ebből következik:

- nem kell hozzá szerver vagy bejelentkezés;
- az adatok csak abban a böngészőben látszanak, amelyikben a kvízeket kitöltötted;
- a böngészési adatok törlése a haladást is törli;
- a **Haladás** oldalon minden nullázható.

## Projektszerkezet

```
ZarovizsgaWeb/
├── Program.cs              # szolgáltatások regisztrálása
├── App.razor               # router
├── Layout/MainLayout.razor # oldalsáv, mobil menü
├── Pages/
│   ├── Home.razor          # kezdőlap (/)
│   ├── Tetelek.razor       # tétellista (/tetelek)
│   ├── Tetel.razor         # egy tétel (/tetel/{n}?resz=A|B)
│   ├── Kviz.razor          # kvízválasztó (/kviz)
│   ├── KvizFuttatas.razor  # kvíz kitöltése (/kviz/{n})
│   └── Haladas.razor       # statisztikák (/haladas)
├── Components/             # ProgressBar, ScoreRing, ReadToggle, AudioPlayer
├── Models/Models.cs        # adatmodellek + JSON source generator
├── Services/
│   ├── TetelService.cs     # tételcímek, tételtartalom betöltése
│   ├── QuizService.cs      # kérdések betöltése, kvíz összeállítása
│   └── ProgressService.cs  # haladás mentése (localStorage)
└── wwwroot/
    ├── index.html
    ├── css/app.css         # az alkalmazás stílusa
    ├── css/doc.css         # a tételtartalom stílusa
    ├── js/app.js           # billentyűkezelés a kvízhez
    ├── js/audio.js         # a hanglejátszó vezérlése
    ├── audio/1A–15B.mp3    # hanganyag tételrészenként
    ├── visual/brainrot.part*.bin  # a BrainRot mód videója 100 MB alatti részekben
    ├── tetelek/t01–t15.html  # a tételek tartalma
    └── data/quiz/t01–t15.json # kvízkérdések
```

## Kvízkérdések szerkesztése

A kérdések a `wwwroot/data/quiz/tNN.json` fájlokban vannak, minden tételhez egy fájl. Egy kérdés formátuma:

```json
{
  "p": "A",
  "q": "Mi a verem működési elve?",
  "c": "LIFO",
  "w": ["FIFO", "Prioritásos", "Véletlenszerű"],
  "e": "Az utoljára betett elem kerül ki először."
}
```

| Mező | Jelentés |
|------|----------|
| `p`  | A tétel része: `"A"` vagy `"B"` |
| `q`  | A kérdés szövege |
| `c`  | A helyes válasz |
| `w`  | Pontosan 3 rossz válasz |
| `e`  | Magyarázat, amely válaszadás után jelenik meg |

A válaszok sorrendjét az alkalmazás keveri, ezért a helyes válasz mindig a `c` mezőbe kerül.

Új kérdést a fájl végére érdemes tenni. A kérdések azonosítója (például `07-B-12`) a fájlbeli sorrendből jön, így a meglévő kérdések átrendezésekor vagy törlésekor a mentett statisztika rossz kérdésekhez kerülhet.

Tipp: a helyes válasz ne legyen feltűnően hosszabb vagy részletesebb a rossz válaszoknál, különben a hossza alapján kitalálható.

## Hanganyag

A `wwwroot/audio` mappában minden tételrészhez van egy hangfájl. A fájl neve a tétel számából és a rész betűjéből áll, például `1B.mp3` az 1. tétel B része. A lejátszó ezt a nevet keresi, ezért új vagy cserélt hangfájlnak is ilyen nevet kell adni.

A lejátszó megjegyzi, hol tartottál, és legközelebb onnan folytatja. A választott lejátszási sebességet is megjegyzi. A hanganyag végén automatikusan elölről indul.

A lejátszó **BrainRot Mód** kapcsolója bekapcsolva egy némított, végtelenítve ismétlődő videót mutat 9:16-os arányban, közvetlenül a lejátszósáv fölött. A videó egérrel vagy ujjal elhúzható, telefonon és tableten két ujjal nagyítható és kicsinyíthető; dupla kattintásra vagy koppintásra visszaáll az eredeti helyére és méretére. A helyet és a méretet a lejátszó megjegyzi. Fekvő videónál a kép középső sávja látszik.

A videó a `wwwroot/visual` mappában 100 MB alatti részekre vágva van (`brainrot.part1.bin`, `part2`, …), hogy a fájlok beférjenek például a GitHub 100 MB-os fájlméret-korlátjába. A részek az eredeti MP4 bájtra pontos darabjai; a böngésző sorban letölti és összefűzi őket, és csak a teljes letöltés után indul a videó (a betöltés százaléka közben látszik). Új videónál a fájlt ugyanígy kell darabolni, és a részek listáját a `Components/AudioPlayer.razor` `VideoParts` tömbjébe kell írni.

## A tételek tartalma

A `wwwroot/tetelek/tNN.html` fájlok HTML-részletek. Az A és a B részt egy `<!--B-->` megjegyzés választja el. A formázásuk a `css/doc.css`-ből jön.

## Színek

Az oldal a nyomtatott PDF-összefoglaló színeit használja:

| Szín | Kód | Használat |
|------|-----|-----------|
| Sötétkék | `#16324f` | fejlécek, oldalsáv |
| Türkiz | `#0f766e` | A rész, kiemelések |
| Borostyán | `#b45309` | B rész, gombok |

### Sötét mód

Az oldalsáv alján lévő **Sötét mód / Világos mód** gombbal lehet váltani. Amíg nem választasz, az oldal a rendszer (operációs rendszer, böngésző) beállítását követi; a választást a böngésző megjegyzi (`zv.theme` kulcs).

A színek CSS-változókban vannak (`wwwroot/css/app.css` eleje); a sötét téma a `html[data-theme="dark"]` szabályban írja felül őket. Új stílusnál ezért `#fff` helyett `var(--surface)`, címszínként `var(--navy)` helyett `var(--heading)` kell, különben sötét módban világos folt vagy olvashatatlan szöveg marad. A tételek SVG-ábrái fix világos színekkel készültek, ezért sötét módban fehér kártyán jelennek meg.
