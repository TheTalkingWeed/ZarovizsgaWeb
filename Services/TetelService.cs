using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Components.WebAssembly.Http;
using ZarovizsgaWeb.Models;

namespace ZarovizsgaWeb.Services;

/// <summary>A 15 tétel címei és a kidolgozások (wwwroot/tetelek/tNN.html) betöltése.</summary>
public class TetelService(HttpClient http)
{
    private readonly Dictionary<int, (string A, string B)> _cache = new();

    public static readonly IReadOnlyList<TetelInfo> All = new List<TetelInfo>
    {
        new(1, "Beágyazott rendszerek feldolgozó egységei: processzor-technológiák, implementációs és tervezési technológiák. Tipikus perifériák. Kommunikációs protokollok.",
               "Programegységek, alprogramok. Paraméterkiértékelés és -átadás. Blokk, hatáskör, láthatóság. Absztrakt adattípus, generikus programozás. I/O, állománykezelés. Kivételkezelés. Párhuzamos programozás.",
               "Beágyazott feldolgozó egységek, processzor-technológiák, perifériák, kommunikációs protokollok",
               "Programegységek, alprogramok, paraméterátadás, hatáskör, ADT, generikus prog., I/O, kivételek, párhuzamosság"),
        new(2, "Folytonos idejű és mintavételes szabályozási rendszerek alapjai. Erősítés és fázistartalék. Lineáris rendszerek fogalma és leírásuk idő- és frekvenciatartományban. Jelátvitel az irányítási rendszerben.",
               "A TCP és az UDP szállítási rétegprotokollok adatelemei és mechanizmusaik különbségei.",
               "Folytonos és mintavételes szabályozás, erősítés- és fázistartalék, lineáris rendszerek leírása",
               "A TCP és az UDP összehasonlítása"),
        new(3, "Kombinációs logikai hálózatok. Multiplexerek/demultiplexerek. Kódolók/dekódolók. Komparátorok. Paritásvizsgáló áramkörök. Aritmetikai-logikai egységek.",
               "Az általános problémamegoldó keresési módszerek és összehasonlításuk a kényszerkielégítési problémák megoldó módszereivel.",
               "Kombinációs hálózatok: MUX/DEMUX, kódoló/dekódoló, komparátor, paritás, ALU",
               "Keresési módszerek és kényszerkielégítési problémák (CSP)"),
        new(4, "Az SSH protokoll, kulcsgenerálás, felhasználói beállítások konfigurálása.",
               "Az irányítás fogalma, irányítási struktúrák, nyílt és zárt szabályozási körök. Értéktartó és követő szabályozás. A negatív visszacsatolás szerepe. Követelmények a szabályozásokkal szemben.",
               "Az SSH protokoll, kulcsgenerálás, konfigurálás",
               "Irányítás, szabályozási struktúrák, negatív visszacsatolás, követelmények"),
        new(5, "Ellenséges környezetben zajló keresések és a nyerő stratégia létezésének feltételei.",
               "MOS tranzisztor felépítése és működése. Kapcsoló üzemmód. CMOS inverter, alapkapuk. Az erősítés fogalma. A műveleti erősítő. Negatív visszacsatolás. Alapkapcsolások.",
               "Ellenséges környezetben zajló keresések, nyerő stratégia",
               "MOS tranzisztor, CMOS kapuk, erősítés, műveleti erősítő"),
        new(6, "Szekvenciális logikai hálózatok: tárolók, számlálók, léptető regiszterek, memóriák.",
               "A HTML5 új elemei. A CSS3 új lehetőségei. Vezérlési szerkezetek web scriptben. Szenzorleolvasás webfelületen. Távoli felügyeleti rendszerek webfelületen.",
               "Szekvenciális hálózatok: tárolók, számlálók, regiszterek, memóriák",
               "HTML5, CSS3, web script, szenzorleolvasás és távfelügyelet weben"),
        new(7, "Egy példa szoftvertermék elkészítésének lépései és technológiái egy választott platformon; a platform előnyei, nehézségei, aktuális technológiák.",
               "Vezérlési szerkezetek implementálása assembly nyelven (feltételes és feltétel nélküli vezérlésátadás, elágaztatás, ciklusszervezés, alprogramhívás).",
               "Szoftvertermék elkészítésének lépései egy választott platformon",
               "Vezérlési szerkezetek assembly nyelven"),
        new(8, "Beágyazott rendszerek fogalma, alkalmazások, követelmények. Valós idejű és reaktív rendszerek. Felépítés, hardver- és szoftverrétegek, alkalmazói réteg.",
               "Az MRTG és a Nagios hálózatfelügyeleti rendszerek funkciói és szolgáltatásai.",
               "Beágyazott rendszerek: fogalom, valós idejű rendszerek, rétegek",
               "Az MRTG és a Nagios hálózatfelügyeleti rendszerek"),
        new(9, "Programozható logikai eszközök. Digitális rendszer tervezése hardverleíró nyelven és megvalósítása FPGA-ban.",
               "Rendszerszervezési alapfogalmak, paradigmák. Klasszikus (vízesés), iteratív és agilis módszertanok. OO tervezési alapelvek, tervezési minták, MVC.",
               "Programozható logikai eszközök, HDL-tervezés, FPGA",
               "Rendszerszervezés, módszertanok (vízesés, agilis), OO elvek, minták, MVC"),
        new(10, "Webkiszolgáló konfiguráció SSL használatával. Az OpenSSL alapfunkciói: hitelesítés, titkosítás.",
                "Az Intel x86 utasításkészlet-architektúrája (regiszterek, címzési módok, utasítások, memória-architektúra, megszakítási rendszer).",
                "Webkiszolgáló SSL-lel, OpenSSL: hitelesítés, titkosítás",
                "Az Intel x86 utasításkészlet-architektúra"),
        new(11, "A folyamatok közti kommunikáció eszközei (fájl, szignál, socket, csővezeték).",
                "Algoritmusok lépésszáma: beszúrásos és összefésüléses rendezés, lineáris és logaritmikus keresés, gyorsrendezés, az összehasonlítások minimális száma, radix és vödör rendezés.",
                "Folyamatok közti kommunikáció: fájl, szignál, socket, pipe",
                "Rendező és kereső algoritmusok lépésszáma"),
        new(12, "Az egyed-kapcsolat (ER) modell, tervezés ER-diagrammal. Relációs adatmodell, reláció, séma, attribútum. Relációs séma előállítása ER-diagramból.",
                "Diódák. Egyenirányítás. Egyenáramú (DC-DC) átalakítók. Feszültségstabilizálás. Áramstabilizálás.",
                "ER-modell, relációs adatmodell, ER → relációs séma",
                "Diódák, egyenirányítás, DC-DC átalakítók, stabilizálás"),
        new(13, "Modern processzor-megoldások (futószalag, hazard, sorrenden kívüli és spekulatív végrehajtás, szuperskalár, VLIW és vektorprocesszorok).",
                "Relációs lekérdezések optimalizálása és kiértékelése. Relációalgebrai fa alapú és költségalapú optimalizálás.",
                "Modern processzorok: pipeline, hazard, OoOE, szuperskalár, VLIW, vektor",
                "Relációs lekérdezések optimalizálása"),
        new(14, "A NAT/PAT címfordítási mechanizmusok.",
                "Adatszerkezetek: modellezés, absztrakció, absztrakt adatszerkezetek. Lista, verem, sor, halmaz, multihalmaz, mátrix. Fák ábrázolása, keresés, bejárás, beszúrás, törlés.",
                "NAT és PAT címfordítás",
                "Adatszerkezetek: lista, verem, sor, halmaz, fák"),
        new(15, "Az objektumorientált paradigma alapfogalmai: osztály, objektum, példányosítás, öröklődés, polimorfizmus, túlterhelés, bezárás, absztrakt osztály, interfész, UML osztálydiagram.",
                "Az SNMP és az RMON hálózatfelügyeleti rendszerek összehasonlítása.",
                "Objektumorientált programozás, UML osztálydiagram",
                "Az SNMP és az RMON összehasonlítása"),
    };

    public static TetelInfo? Get(int num) => All.FirstOrDefault(t => t.Num == num);

    /// <summary>A tétel kidolgozása HTML-ként, A és B részre bontva.</summary>
    public async Task<(string A, string B)> GetContentAsync(int num)
    {
        if (_cache.TryGetValue(num, out var c)) return c;
        using var req = new HttpRequestMessage(HttpMethod.Get, $"tetelek/t{num:00}.html");
        req.SetBrowserRequestCache(BrowserRequestCache.NoCache);
        using var resp = await http.SendAsync(req);
        resp.EnsureSuccessStatusCode();
        var html = await resp.Content.ReadAsStringAsync();
        var parts = html.Split("<!--B-->", 2);
        var res = (parts[0], parts.Length > 1 ? parts[1] : "");
        _cache[num] = res;
        return res;
    }

    private readonly Dictionary<string, Transcript?> _transcripts = new();

    /// <summary>
    /// A hanganyag átirata a wwwroot/transcript/{num}{part}.html fájlból (pl. 10B.html):
    /// a cím és az &lt;article&gt; bekezdései (a fejléc nélkül). Ha nincs ilyen fájl: null.
    /// </summary>
    public async Task<Transcript?> GetTranscriptAsync(int num, string part)
    {
        var key = $"{num}{part}";
        if (_transcripts.TryGetValue(key, out var t)) return t;
        using var req = new HttpRequestMessage(HttpMethod.Get, $"transcript/{key}.html");
        req.SetBrowserRequestCache(BrowserRequestCache.NoCache);
        using var resp = await http.SendAsync(req);
        if (!resp.IsSuccessStatusCode) return _transcripts[key] = null;
        var html = await resp.Content.ReadAsStringAsync();

        const RegexOptions o = RegexOptions.Singleline | RegexOptions.IgnoreCase;
        var title = Regex.Match(html, @"<h1[^>]*>(.*?)</h1>", o).Groups[1].Value.Trim();
        var article = Regex.Match(html, @"<article[^>]*>(.*?)</article>", o);
        var body = article.Success ? article.Groups[1].Value : Regex.Match(html, @"<body[^>]*>(.*?)</body>", o).Groups[1].Value;
        body = Regex.Replace(body, @"<header[^>]*>.*?</header>", "", o).Trim();
        body = Paragraphs.Replace(body, m =>
        {
            var expert = ExpertName.IsMatch(m.Groups["who"].Value);
            return m.Groups["head"].Value + (expert ? StarButton + LoopButton + ExpertButton : "") +
                   $" <span class=\"tr-txt{(expert ? " x-ans" : "")}\">{m.Groups["txt"].Value}</span></p>";
        });
        return _transcripts[key] = new Transcript(title, body);
    }

    // Minden bekezdés kimondott szövege (a beszélő neve utáni rész) egy .tr-txt-be kerül:
    // ezt lehet duplakattintással szerkeszteni (wwwroot/js/audio.js).
    // A Szakértő bekezdéseiben ez egyben .x-ans, és a név mellé kerül egy csillag (.x-star: a válasz
    // fontosnak jelölése, csukott válasznál is látszik), egy ismétlés gomb (.x-loop:
    // a válasz folyamatos ismétlése, egyszerre csak egyé), valamint egy nyíl (.x-tog), amivel a válasz
    // fel-/lecsukható. A kattintásokat a wwwroot/js/audio.js kezeli.
    private static readonly Regex Paragraphs = new(
        @"(?<head><p\b[^>]*>(?:(?!</p>).)*?<strong>(?<who>(?:(?!</strong>).)*)</strong>)\s*(?<txt>(?:(?!</p>).)*?)\s*</p>",
        RegexOptions.Singleline | RegexOptions.IgnoreCase);
    private static readonly Regex ExpertName = new(@"^\s*Szakértő:?\s*$", RegexOptions.IgnoreCase);
    private const string StarButton =
        "<button type=\"button\" class=\"x-star\" aria-pressed=\"false\" aria-label=\"Megjelölés fontosként\" title=\"Megjelölés fontosként\">" +
        "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3.2l2.7 5.5 6 .9-4.35 4.25 1.03 6L12 17l-5.38 2.85 1.03-6L3.3 9.6l6-.9z\" /></svg></button>";
    private const string LoopButton =
        "<button type=\"button\" class=\"x-loop\" aria-pressed=\"false\" aria-label=\"Válasz folyamatos ismétlése\" title=\"Válasz folyamatos ismétlése\">" +
        "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M17 2.5l3.5 3.5-3.5 3.5\" /><path d=\"M3.5 11.5V10a4 4 0 0 1 4-4h13\" />" +
        "<path d=\"M7 21.5L3.5 18 7 14.5\" /><path d=\"M20.5 12.5V14a4 4 0 0 1-4 4h-13\" /></svg></button>";
    private const string ExpertButton =
        "<button type=\"button\" class=\"x-tog\" aria-expanded=\"true\" aria-label=\"Válasz elrejtése\" title=\"Válasz elrejtése\">" +
        "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M6 9.5l6 6 6-6\" /></svg></button>";
}

public record Transcript(string Title, string Html);
