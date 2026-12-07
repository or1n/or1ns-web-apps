using System.Text.Json;
using System.Text.Json.Serialization;

namespace BWatcher.Services;

// What the Buff Watch page reports (POST /api/buffwatch/state), as the hub relays it.
public sealed record BuffInfo(int I, string Name, bool Learned, int Duration, string? Cls, string? Status);
public sealed record RecInfo(int I, string? Name, bool Armed, int Secs, int Frames, string? Session);
public sealed record ReviewInfo(string? Name, int Frames, int Kept, string? Session);
public sealed record RecConfig(string? Key, int Secs, int Every, bool AutoStop);
public sealed record ArmInfo(string? Key, bool Armed);
public sealed record PageState(string? Preset, bool Sharing, string? Count, List<BuffInfo>? Buffs, RecInfo? Rec, ReviewInfo? Review, RecConfig? Cfg, long At, long Seq, ArmInfo? Arm);
public sealed record OverlayAlert(long Id, string? Text, long At);

/// <summary>The overlay design the hub's Overlay designer page saves (data/overlay.json).</summary>
public sealed record OverlayDesign
{
    public string Text { get; init; } = "Recast {buff}";
    public string Font { get; init; } = "Segoe UI";
    public int Weight { get; init; } = 700;
    public float Size { get; init; } = 3f;          // % of the game window's width
    public string Color { get; init; } = "#ffd23f";
    public string Stroke { get; init; } = "#000000";
    public float StrokeW { get; init; } = 3f;        // px at 1080 p
    public float Opacity { get; init; } = 100f;      // %
    public float X { get; init; } = 50f;             // % across
    public float Y { get; init; } = 22f;             // % down
    public string Anim { get; init; } = "pulse";
    public float Speed { get; init; } = 0.8f;        // seconds per cycle
    public float Show { get; init; } = 6f;           // seconds on screen
}
public sealed record OverlayDoc(OverlayDesign? Design);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase, PropertyNameCaseInsensitive = true, NumberHandling = JsonNumberHandling.AllowReadingFromString)]
[JsonSerializable(typeof(PageState))]
[JsonSerializable(typeof(ArmInfo))]
[JsonSerializable(typeof(OverlayAlert))]
[JsonSerializable(typeof(OverlayDoc))]
[JsonSerializable(typeof(Dictionary<string, JsonElement>))]
internal sealed partial class Json : JsonSerializerContext;
