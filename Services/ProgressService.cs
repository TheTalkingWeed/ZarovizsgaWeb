using System.Text.Json;
using Microsoft.JSInterop;
using ZarovizsgaWeb.Models;

namespace ZarovizsgaWeb.Services;

/// <summary>Eredmények és haladás tárolása a böngésző localStorage-ában.</summary>
public class ProgressService(IJSRuntime js)
{
    private const string Key = "zarovizsga.progress.v1";
    private ProgressData? _data;

    public event Action? Changed;

    public async Task<ProgressData> GetAsync()
    {
        if (_data is not null) return _data;
        try
        {
            var json = await js.InvokeAsync<string?>("localStorage.getItem", Key);
            _data = string.IsNullOrWhiteSpace(json)
                ? new ProgressData()
                : JsonSerializer.Deserialize(json, AppJsonContext.Default.ProgressData) ?? new ProgressData();
        }
        catch (JsonException)
        {
            _data = new ProgressData();
        }
        return _data;
    }

    private async Task SaveAsync()
    {
        if (_data is null) return;
        var json = JsonSerializer.Serialize(_data, AppJsonContext.Default.ProgressData);
        await js.InvokeVoidAsync("localStorage.setItem", Key, json);
        Changed?.Invoke();
    }

    public async Task<bool> IsReadAsync(int tetel, string part) =>
        (await GetAsync()).Read.Contains($"{tetel:00}{part}");

    public async Task ToggleReadAsync(int tetel, string part)
    {
        var d = await GetAsync();
        var k = $"{tetel:00}{part}";
        if (!d.Read.Remove(k)) d.Read.Add(k);
        await SaveAsync();
    }

    public async Task RecordQuizAsync(int tetel, string part, List<QuizItem> items, int seconds)
    {
        var d = await GetAsync();
        foreach (var it in items)
        {
            if (!d.Questions.TryGetValue(it.Question.Id, out var s))
                d.Questions[it.Question.Id] = s = new QuestionStat();
            s.Seen++;
            if (it.IsCorrect) s.Correct++;
            s.LastCorrect = it.IsCorrect;
        }
        d.Results.Add(new QuizResult
        {
            Date = DateTime.Now,
            Tetel = tetel,
            Part = part,
            Score = items.Count(i => i.IsCorrect),
            Total = items.Count,
            Seconds = seconds,
            WrongIds = items.Where(i => !i.IsCorrect).Select(i => i.Question.Id).ToList()
        });
        await SaveAsync();
    }

    public async Task ResetAsync()
    {
        _data = new ProgressData();
        await SaveAsync();
    }

    /// <summary>Elsajátítás: a tétel kérdéseinek hány százalékára válaszoltál legutóbb helyesen.</summary>
    public static double Mastery(ProgressData d, int tetel, int questionCount)
    {
        if (questionCount == 0) return 0;
        var prefix = $"{tetel:00}-";
        var ok = d.Questions.Count(kv => kv.Key.StartsWith(prefix) && kv.Value.LastCorrect);
        return 100.0 * ok / questionCount;
    }

    public static int SeenCount(ProgressData d, int tetel)
    {
        var prefix = $"{tetel:00}-";
        return d.Questions.Count(kv => kv.Key.StartsWith(prefix));
    }
}
