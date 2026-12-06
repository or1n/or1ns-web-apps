using System.Text.Json;

namespace MscTray;

public sealed record ServerDef(string Id, string Name, string Folder, string Script, int Port, string? Open, string[] Watch);
public sealed record PageDef(string Name, string Url);

/// <summary>The same config files the PowerShell tray reads (apps\tray\config.json, config.personal.json), so both trays stay in step.</summary>
public sealed class TrayConfig
{
    public required string Suite { get; init; }
    public required string Label { get; init; }
    public required string Root { get; init; }
    public required List<ServerDef> Servers { get; init; }
    public required List<PageDef> Pages { get; init; }

    public static TrayConfig Load(string suite)
    {
        var root = FindRoot();
        var file = Path.Combine(root, suite == "msclassic" ? "config.json" : $"config.{suite}.json");
        using var doc = JsonDocument.Parse(File.ReadAllText(file), new JsonDocumentOptions { CommentHandling = JsonCommentHandling.Skip });
        var servers = new List<ServerDef>();
        var pages = new List<PageDef>();
        foreach (var s in doc.RootElement.GetProperty("servers").EnumerateArray())
        {
            string Str(string k) => s.TryGetProperty(k, out var v) ? v.GetString() ?? "" : "";
            var watch = s.TryGetProperty("watch", out var w) ? w.EnumerateArray().Select(x => x.GetString() ?? "").ToArray() : Array.Empty<string>();
            servers.Add(new ServerDef(Str("id"), Str("name"), Str("folder"), string.IsNullOrEmpty(Str("script")) ? "server.mjs" : Str("script"), s.TryGetProperty("port", out var p) ? p.GetInt32() : 0, Str("open") is { Length: > 0 } o ? o : null, watch));
            if (s.TryGetProperty("pages", out var pg)) foreach (var x in pg.EnumerateArray()) pages.Add(new PageDef(x.GetProperty("name").GetString() ?? "", x.GetProperty("url").GetString() ?? ""));
        }
        return new TrayConfig { Suite = suite, Label = suite == "personal" ? "Personal" : "MSClassic", Root = root, Servers = servers, Pages = pages };
    }

    /// <summary>Env MSC_TRAY_CONFIG_DIR, else walk up from the exe until a folder holds msclassic\apps\tray\config.json (or is that folder).</summary>
    static string FindRoot()
    {
        var env = Environment.GetEnvironmentVariable("MSC_TRAY_CONFIG_DIR");
        if (!string.IsNullOrEmpty(env) && File.Exists(Path.Combine(env, "config.json"))) return env;
        var note = Path.Combine(AppContext.BaseDirectory, "config-dir.txt");   // written by publish.ps1
        if (File.Exists(note)) { var p = File.ReadAllText(note).Trim(); if (File.Exists(Path.Combine(p, "config.json"))) return p; }
        for (var d = new DirectoryInfo(AppContext.BaseDirectory); d != null; d = d.Parent)
        {
            var a = Path.Combine(d.FullName, "tray", "config.json"); if (File.Exists(a)) return Path.GetDirectoryName(a)!;
            var b = Path.Combine(d.FullName, "msclassic", "apps", "tray", "config.json"); if (File.Exists(b)) return Path.GetDirectoryName(b)!;
        }
        throw new FileNotFoundException("config.json of the tray was not found. Set MSC_TRAY_CONFIG_DIR to the folder that holds it.");
    }
}
