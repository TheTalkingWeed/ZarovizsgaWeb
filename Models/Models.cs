using System.Text.Json.Serialization;

namespace ZarovizsgaWeb.Models;

/// <summary>Egy záróvizsga-tétel A és B részének címei.</summary>
public record TetelInfo(int Num, string TitleA, string TitleB, string ShortA, string ShortB)
{
    public string Code => Num.ToString("00");
}

/// <summary>Kvízkérdés a JSON-ból. C = helyes válasz, W = 3 rossz válasz, E = magyarázat.</summary>
public class Question
{
    [JsonPropertyName("p")] public string Part { get; set; } = "A";
    [JsonPropertyName("q")] public string Text { get; set; } = "";
    [JsonPropertyName("c")] public string Correct { get; set; } = "";
    [JsonPropertyName("w")] public List<string> Wrong { get; set; } = new();
    [JsonPropertyName("e")] public string? Explanation { get; set; }

    /// <summary>Stabil azonosító, pl. "07-B-12" (a fájlbeli sorszám alapján).</summary>
    [JsonIgnore] public string Id { get; set; } = "";
    [JsonIgnore] public int Tetel { get; set; }
}

/// <summary>Kitöltés közbeni kérdés megkevert válaszokkal.</summary>
public class QuizItem
{
    public required Question Question { get; init; }
    public required List<string> Options { get; init; }
    public required int CorrectIndex { get; init; }
    public int? Chosen { get; set; }
    public bool IsCorrect => Chosen == CorrectIndex;
}

public class QuizResult
{
    public DateTime Date { get; set; }
    /// <summary>0 = vegyes (több tétel).</summary>
    public int Tetel { get; set; }
    public string Part { get; set; } = "AB";
    public int Score { get; set; }
    public int Total { get; set; }
    public int Seconds { get; set; }
    public List<string> WrongIds { get; set; } = new();
    [JsonIgnore] public double Percent => Total == 0 ? 0 : 100.0 * Score / Total;
}

public class QuestionStat
{
    public int Seen { get; set; }
    public int Correct { get; set; }
    public bool LastCorrect { get; set; }
}

public class ProgressData
{
    public List<QuizResult> Results { get; set; } = new();
    public Dictionary<string, QuestionStat> Questions { get; set; } = new();
    /// <summary>Átnézettnek jelölt tételrészek, pl. "03A".</summary>
    public HashSet<string> Read { get; set; } = new();
}

[JsonSerializable(typeof(List<Question>))]
[JsonSerializable(typeof(ProgressData))]
public partial class AppJsonContext : JsonSerializerContext { }
