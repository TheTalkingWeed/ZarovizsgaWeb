using System.Net.Http.Json;
using Microsoft.AspNetCore.Components.WebAssembly.Http;
using ZarovizsgaWeb.Models;

namespace ZarovizsgaWeb.Services;

/// <summary>Kérdésbankok betöltése (wwwroot/data/quiz/tNN.json) és kvízek összeállítása.</summary>
public class QuizService(HttpClient http)
{
    public const int QuizLength = 15;
    private readonly Dictionary<int, List<Question>> _cache = new();

    public async Task<List<Question>> GetQuestionsAsync(int tetel)
    {
        if (_cache.TryGetValue(tetel, out var cached)) return cached;
        // no-cache: a böngésző mindig ellenőrzi a szervernél (ETag → 304), így frissítés után azonnal az új kérdések jönnek
        using var req = new HttpRequestMessage(HttpMethod.Get, $"data/quiz/t{tetel:00}.json");
        req.SetBrowserRequestCache(BrowserRequestCache.NoCache);
        using var resp = await http.SendAsync(req);
        resp.EnsureSuccessStatusCode();
        var list = await resp.Content.ReadFromJsonAsync(AppJsonContext.Default.ListQuestion) ?? new();
        var counters = new Dictionary<string, int>();
        foreach (var q in list)
        {
            q.Tetel = tetel;
            counters[q.Part] = counters.GetValueOrDefault(q.Part) + 1;
            q.Id = $"{tetel:00}-{q.Part}-{counters[q.Part]:00}";
        }
        _cache[tetel] = list;
        return list;
    }

    public async Task<Dictionary<int, int>> GetCountsAsync()
    {
        var all = await Task.WhenAll(TetelService.All.Select(t => GetQuestionsAsync(t.Num)));
        return TetelService.All.Zip(all).ToDictionary(x => x.First.Num, x => x.Second.Count);
    }

    /// <summary>
    /// Kvíz összeállítása. tetel = 0: vegyes (az összes tételből). part: "A", "B" vagy "AB".
    /// preferWeak: a még nem látott / elrontott kérdések nagyobb eséllyel kerülnek be.
    /// </summary>
    public async Task<List<QuizItem>> BuildQuizAsync(int tetel, string part, ProgressData? progress, bool preferWeak)
    {
        IEnumerable<Question> pool;
        if (tetel == 0)
            pool = (await Task.WhenAll(TetelService.All.Select(t => GetQuestionsAsync(t.Num)))).SelectMany(x => x);
        else
            pool = await GetQuestionsAsync(tetel);

        if (part is "A" or "B") pool = pool.Where(q => q.Part == part);

        var rnd = Random.Shared;
        double Weight(Question q)
        {
            if (!preferWeak || progress is null || !progress.Questions.TryGetValue(q.Id, out var s)) return preferWeak ? 3 : 1;
            return s.LastCorrect ? 1 : 4;
        }

        // Súlyozott véletlen sorrend (Efraimidis–Spirakis): kulcs = u^(1/w)
        var chosen = pool
            .Select(q => (q, key: Math.Pow(rnd.NextDouble(), 1.0 / Weight(q))))
            .OrderByDescending(x => x.key)
            .Take(QuizLength)
            .Select(x => x.q)
            .ToList();

        return chosen.Select(q =>
        {
            var opts = new List<string>(q.Wrong.Take(3)) { q.Correct };
            rnd.Shuffle(System.Runtime.InteropServices.CollectionsMarshal.AsSpan(opts));
            return new QuizItem { Question = q, Options = opts, CorrectIndex = opts.IndexOf(q.Correct) };
        }).ToList();
    }
}
