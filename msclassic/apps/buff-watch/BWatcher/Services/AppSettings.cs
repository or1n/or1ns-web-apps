using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Win32;

namespace BWatcher.Services;

/// <summary>BWatcher's own settings, in %APPDATA%\BWatcher\settings.json. Everything about buffs and recordings lives in the web app.</summary>
public sealed class AppSettings
{
    public string WindowTitle { get; set; } = "MapleStory";
    public bool OverlayOn { get; set; } = true;
    public bool CloseToTray { get; set; } = true;
    /// <summary>HP, MP and EXP drawn over the game (from the Vitals web page).</summary>
    public bool VitalsOn { get; set; } = true;
    public bool StartMinimized { get; set; }
    /// <summary>0 = follow Windows, 1 = light, 2 = dark.</summary>
    public int Theme { get; set; }
    /// <summary>Extra zoom on top of the Windows display scale: 90, 100, 115 or 130 (%).</summary>
    public int Zoom { get; set; } = 100;
    /// <summary>The MapleStory cursor inside BWatcher, like in the web apps.</summary>
    public bool MapleCursor { get; set; } = true;

    private static string Dir => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "BWatcher");
    private static string File_ => Path.Combine(Dir, "settings.json");

    public static AppSettings Load()
    {
        try { return JsonSerializer.Deserialize(File.ReadAllText(File_), SettingsJson.Default.AppSettings) ?? new(); }
        catch (Exception ex) when (ex is IOException or JsonException or UnauthorizedAccessException) { return new(); }
    }

    public void Save()
    {
        try { Directory.CreateDirectory(Dir); File.WriteAllText(File_, JsonSerializer.Serialize(this, SettingsJson.Default.AppSettings)); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
    }

    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";

    /// <summary>Start with Windows, for this user only (HKCU Run), minimised to the tray.</summary>
    public static bool StartWithWindows
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(RunKey); return k?.GetValue("BWatcher") is string; }
        set
        {
            using var k = Registry.CurrentUser.OpenSubKey(RunKey, writable: true);
            if (k is null) return;
            if (value) k.SetValue("BWatcher", $"\"{Environment.ProcessPath}\" --tray");
            else k.DeleteValue("BWatcher", throwOnMissingValue: false);
        }
    }
}

[JsonSourceGenerationOptions(WriteIndented = true, PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(AppSettings))]
internal sealed partial class SettingsJson : JsonSerializerContext;
