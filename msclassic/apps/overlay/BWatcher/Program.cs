// BWatcher: a transparent, click-through window placed over a chosen window. It only draws text on top of
// that window's area. It does not read or write other programs' memory, does not hook input and does not send keys.
// For the Buff Watch start key it only asks Windows whether one chosen key is down (GetAsyncKeyState) while the page has armed it.
// It follows the chosen window (moves and scales with it) and shows the alerts the local hub relays.
using System.Diagnostics;
using System.Drawing.Drawing2D;
using System.Net.Http.Json;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace BWatcher;

internal static class Program
{
    /// <summary>Part of the window title to sit over (default "MapleStory"). Saved in %APPDATA%\BWatcher\bwatcher.json.</summary>
    internal static string TargetTitle { get; set; } = "MapleStory";
    /// <summary>Whether the alert overlay is drawn over the game.</summary>
    internal static bool OverlayOn { get; set; } = true;
    internal const string HubUrl = "http://127.0.0.1:8770/";

    private static string SettingsFile => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "BWatcher", "bwatcher.json");

    private static void LoadSettings()
    {
        foreach (var file in new[] { SettingsFile, Path.Combine(AppContext.BaseDirectory, "bwatcher.json") })
        {
            try
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(file));
                if (doc.RootElement.TryGetProperty("windowTitle", out var t) && !string.IsNullOrWhiteSpace(t.GetString())) TargetTitle = t.GetString()!;
                if (doc.RootElement.TryGetProperty("overlay", out var o) && o.ValueKind is JsonValueKind.True or JsonValueKind.False) OverlayOn = o.GetBoolean();
                return;
            }
            catch (Exception ex) when (ex is IOException or JsonException or UnauthorizedAccessException) { }
        }
    }

    internal static void SaveSettings()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(SettingsFile)!);
            File.WriteAllText(SettingsFile, JsonSerializer.Serialize(new { windowTitle = TargetTitle, overlay = OverlayOn }, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
    }

    [STAThread]
    private static void Main()
    {
        using var single = new Mutex(true, "BWatcher.single", out bool first);
        if (!first) { NativeMethods.ShowExisting("BWatcher"); return; }
        LoadSettings();
        ApplicationConfiguration.Initialize();
        var hub = new HubClient(new Uri(HubUrl));
        var overlay = new OverlayForm(hub);
        Application.Run(new ControlForm(hub, overlay));
    }
}

/// <summary>Reads the design and the latest alert from the hub. Failures are quiet: the overlay just keeps its last values.</summary>
internal sealed class HubClient
{
    private static readonly JsonSerializerOptions Json = new() { PropertyNameCaseInsensitive = true };
    private readonly HttpClient _http;

    public HubClient(Uri baseUri)
    {
        _http = new HttpClient { BaseAddress = baseUri, Timeout = TimeSpan.FromSeconds(2) };
    }

    public async Task<OverlayDesign?> GetDesignAsync(CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(await _http.GetStringAsync("api/overlay", ct));
            return doc.RootElement.TryGetProperty("design", out var d) && d.ValueKind == JsonValueKind.Object
                ? d.Deserialize<OverlayDesign>(Json)
                : null;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            return null;
        }
    }

    /// <summary>The Buff Watch start key the page armed, or null.</summary>
    public async Task<(string Key, bool Armed)?> GetArmAsync(CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(await _http.GetStringAsync("api/buffwatch/arm", ct));
            var r = doc.RootElement;
            return (r.TryGetProperty("key", out var k) ? k.GetString() ?? "" : "", r.TryGetProperty("armed", out var a) && a.GetBoolean());
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException or InvalidOperationException)
        {
            return null;
        }
    }

    /// <summary>GET a hub path as JSON; null when the hub is not reachable.</summary>
    public async Task<JsonDocument?> GetJsonAsync(string path, CancellationToken ct)
    {
        try { return JsonDocument.Parse(await _http.GetStringAsync(path, ct)); }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException) { return null; }
    }

    /// <summary>POST a JSON body; true when the hub answered OK.</summary>
    public async Task<bool> PostJsonAsync(string path, object body, CancellationToken ct)
    {
        try { using var r = await _http.PostAsJsonAsync(path, body, ct); return r.IsSuccessStatusCode; }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException) { return false; }
    }

    public async Task PressAsync(CancellationToken ct)
    {
        try { using var _ = await _http.PostAsync("api/buffwatch/press", null, ct); }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException) { }
    }

    public async Task<Alert?> GetAlertAsync(CancellationToken ct)
    {
        try
        {
            return await _http.GetFromJsonAsync<Alert>("api/overlay/alert", Json, ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            return null;
        }
    }
}

public sealed record Alert(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("text")] string Text,
    [property: JsonPropertyName("at")] long At);

/// <summary>The design the designer page saves (see hub/web/overlay.html).</summary>
public sealed class OverlayDesign
{
    public string Text { get; set; } = "Recast {buff}";
    public string Font { get; set; } = "Segoe UI";
    public int Weight { get; set; } = 700;
    public float Size { get; set; } = 3f;          // % of the game window's width
    public string Color { get; set; } = "#ffd23f";
    public string Stroke { get; set; } = "#000000";
    public float StrokeW { get; set; } = 3f;        // px at 1080 p game height
    public float Shadow { get; set; } = 6f;
    public float Opacity { get; set; } = 100f;     // %
    public float X { get; set; } = 50f;            // % across the game window
    public float Y { get; set; } = 22f;            // % down the game window
    public string Anim { get; set; } = "pulse";
    public float Speed { get; set; } = 0.8f;       // seconds per cycle
    public float Show { get; set; } = 6f;          // seconds
}

internal sealed class OverlayForm : Form
{
    private const int WS_EX_TRANSPARENT = 0x20, WS_EX_TOOLWINDOW = 0x80, WS_EX_NOACTIVATE = 0x08000000;
    private static readonly Color Key = Color.Magenta;

    private readonly HubClient _hub;
    private readonly System.Windows.Forms.Timer _frame = new() { Interval = 16 };   // ~60 fps while showing
    private readonly System.Windows.Forms.Timer _poll = new() { Interval = 250 };   // alerts and the game window
    private readonly System.Windows.Forms.Timer _design = new() { Interval = 3000 };
    private readonly Stopwatch _clock = new();
    private CancellationTokenSource _cts = new();
    private OverlayDesign _d = new();
    private Alert? _alert;
    private long _lastAlertId;
    private IntPtr _game = IntPtr.Zero;
    private string _shown = "";
    private bool _visible;

    public OverlayForm(HubClient hub)
    {
        _hub = hub;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        BackColor = Key;
        TransparencyKey = Key;
        DoubleBuffered = true;
        Text = "BWatcher";
        Bounds = new Rectangle(0, 0, 1, 1);
        Hide();

        _frame.Tick += (_, _) => Invalidate();
        _poll.Tick += async (_, _) => await PollAsync();
        _design.Tick += async (_, _) => _d = await _hub.GetDesignAsync(_cts.Token) ?? _d;
        Load += async (_, _) => { _d = await _hub.GetDesignAsync(_cts.Token) ?? _d; };
        _poll.Start(); _design.Start();

        // Buff Watch start key: every 40 ms only asks Windows whether the armed key is down (no hook, nothing sent to any program)
        _armPoll.Tick += async (_, _) => { var a = await _hub.GetArmAsync(_cts.Token); _armVk = a is { Armed: true } ? KeyToVk(a.Value.Key) : 0; };
        _keyPoll.Tick += async (_, _) =>
        {
            if (_armVk == 0) { _keyDown = false; return; }
            bool down = (NativeMethods.GetAsyncKeyState(_armVk) & 0x8000) != 0;
            if (down && !_keyDown) await _hub.PressAsync(_cts.Token);
            _keyDown = down;
        };
        _armPoll.Start(); _keyPoll.Start();
    }

    private readonly System.Windows.Forms.Timer _armPoll = new() { Interval = 500 };
    private readonly System.Windows.Forms.Timer _keyPoll = new() { Interval = 40 };
    private int _armVk;
    private bool _keyDown;

    /// <summary>True while the game window is found; read by the control window.</summary>
    public bool GameFound { get; private set; }
    /// <summary>The key BWatcher is watching right now (0 = none); read by the control window.</summary>
    public int WatchedVk => _armVk;
    /// <summary>Forget the window found so far, after the title changed.</summary>
    public void ResetGame() => _game = IntPtr.Zero;

    /// <summary>A key name as the browser gives it (KeyboardEvent.key or .code) to a Windows virtual-key code; 0 when unknown.</summary>
    internal static int KeyToVk(string key)
    {
        if (string.IsNullOrEmpty(key)) return 0;
        var k = key.Trim();
        if (k.StartsWith("Key", StringComparison.Ordinal) && k.Length == 4) k = k[3..];
        if (k.StartsWith("Digit", StringComparison.Ordinal) && k.Length == 6) k = k[5..];
        if (k.Length == 1)
        {
            char c = char.ToUpperInvariant(k[0]);
            if (c is >= 'A' and <= 'Z' or >= '0' and <= '9') return c;
            if (c == ' ') return 0x20;
        }
        if (k.Length >= 2 && k[0] == 'F' && int.TryParse(k[1..], out var f) && f is >= 1 and <= 24) return 0x70 + f - 1;
        return k switch
        {
            "Shift" or "ShiftLeft" or "ShiftRight" => 0x10,
            "Control" or "ControlLeft" or "ControlRight" => 0x11,
            "Alt" or "AltLeft" or "AltRight" => 0x12,
            "Space" or "Spacebar" => 0x20,
            "PageUp" => 0x21, "PageDown" => 0x22, "End" => 0x23, "Home" => 0x24,
            "Insert" => 0x2D, "Delete" => 0x2E,
            "ArrowLeft" => 0x25, "ArrowUp" => 0x26, "ArrowRight" => 0x27, "ArrowDown" => 0x28,
            "Enter" => 0x0D, "Tab" => 0x09,
            _ => 0,
        };
    }

    // Click-through, never takes focus, not in Alt-Tab.
    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            return cp;
        }
    }
    protected override bool ShowWithoutActivation => true;

    private async Task PollAsync()
    {
        FollowGameWindow();
        var a = await _hub.GetAlertAsync(_cts.Token);
        if (a is null || a.Id == _lastAlertId || a.Id == 0) return;
        _lastAlertId = a.Id;
        _alert = a;
        _shown = a.Text;
        _clock.Restart();
        _frame.Start();
    }

    /// <summary>Moves and sizes the overlay to the game's client area, or hides it when the game is not open.</summary>
    private void FollowGameWindow()
    {
        if (_game == IntPtr.Zero || !NativeMethods.IsWindow(_game) || NativeMethods.IsIconic(_game))
            _game = FindGameWindow();
        GameFound = _game != IntPtr.Zero;
        if (_game == IntPtr.Zero || !Program.OverlayOn)
        {
            if (_visible) { Hide(); _visible = false; }
            return;
        }
        if (!NativeMethods.GetClientRect(_game, out var rc)) return;
        var pt = new NativeMethods.POINT { X = 0, Y = 0 };
        NativeMethods.ClientToScreen(_game, ref pt);
        var bounds = new Rectangle(pt.X, pt.Y, rc.Right - rc.Left, rc.Bottom - rc.Top);
        if (bounds.Width <= 0 || bounds.Height <= 0) return;
        if (Bounds != bounds) Bounds = bounds;
        if (!_visible) { Show(); _visible = true; }
    }

    private static IntPtr FindGameWindow()
    {
        IntPtr best = IntPtr.Zero; long bestArea = 0;
        NativeMethods.EnumWindows((h, _) =>
        {
            if (!NativeMethods.IsWindowVisible(h)) return true;
            var sb = new System.Text.StringBuilder(256);
            NativeMethods.GetWindowText(h, sb, sb.Capacity);
            var title = sb.ToString();
            if (string.IsNullOrEmpty(Program.TargetTitle) || !title.Contains(Program.TargetTitle, StringComparison.OrdinalIgnoreCase)) return true;
            if (!NativeMethods.GetClientRect(h, out var rc)) return true;
            long area = (long)(rc.Right - rc.Left) * (rc.Bottom - rc.Top);
            if (area > bestArea) { bestArea = area; best = h; }
            return true;
        }, IntPtr.Zero);
        return best;
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        if (_alert is null) return;
        var elapsed = _clock.Elapsed.TotalSeconds;
        if (elapsed > Math.Max(1, _d.Show)) { _frame.Stop(); _alert = null; return; }

        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;

        var w = ClientSize.Width; var h = ClientSize.Height;
        float px = w * _d.Size / 100f;                       // font size scales with the game window
        float scale = h / 1080f;                              // outline and shadow scale with the game height
        var (dx, dy, sc, alpha) = Animate(_d.Anim, elapsed, Math.Max(0.2f, _d.Speed));
        var text = _d.Text.Replace("{buff}", _shown.Replace("Recast ", "", StringComparison.Ordinal));

        using var family = FontFamilyOr(_d.Font);
        using var font = new Font(family, Math.Max(4f, px * sc), FontStyleFromWeight(_d.Weight), GraphicsUnit.Pixel);
        using var path = new GraphicsPath();
        var size = g.MeasureString(text, font);
        float cx = w * _d.X / 100f + dx, cy = h * _d.Y / 100f + dy;
        var origin = new PointF(cx - size.Width / 2f, cy - size.Height / 2f);
        path.AddString(text, family, (int)FontStyleFromWeight(_d.Weight), font.Size, origin, StringFormat.GenericDefault);

        int a = (int)Math.Round(Math.Clamp(_d.Opacity, 0, 100) / 100f * alpha * 255f);
        if (a <= 0) return;
        var fill = ColorTranslator.FromHtml(_d.Color);
        var edge = ColorTranslator.FromHtml(_d.Stroke);

        if (_d.Shadow > 0)
        {
            using var shadow = new SolidBrush(Color.FromArgb(a / 2, 0, 0, 0));
            using var sp = (GraphicsPath)path.Clone();
            sp.Transform(new Matrix(1, 0, 0, 1, 0, _d.Shadow * scale / 2f));
            g.FillPath(shadow, sp);
        }
        using (var brush = new SolidBrush(Color.FromArgb(a, fill)))
        {
            if (_d.StrokeW > 0)
            {
                using var pen = new Pen(Color.FromArgb(a, edge), Math.Max(1f, _d.StrokeW * scale) * 2f) { LineJoin = LineJoin.Round };
                g.DrawPath(pen, path);
            }
            g.FillPath(brush, path);
        }
    }

    /// <summary>Offsets, scale and alpha for the chosen animation at this moment.</summary>
    private static (float dx, float dy, float scale, float alpha) Animate(string anim, double t, float speed)
    {
        double phase = (t % speed) / speed;                  // 0..1 each cycle
        double wave = Math.Sin(phase * Math.PI * 2);
        return anim switch
        {
            "pulse" => (0, 0, (float)(1 + 0.12 * wave), 1),
            "blink" => (0, 0, 1, phase < 0.5 ? 1 : 0.15f),
            "bob"   => (0, (float)(-0.6 * Math.Abs(wave) * 40), 1, 1),
            "shake" => ((float)(Math.Sin(phase * Math.PI * 8) * 6), 0, 1, 1),
            "slide" => (0, (float)((1 - Math.Min(1, t / speed)) * 40), 1, (float)Math.Min(1, t / speed)),
            _ => (0, 0, 1, 1),
        };
    }

    private static FontStyle FontStyleFromWeight(int weight) => weight >= 700 ? FontStyle.Bold : FontStyle.Regular;

    private static FontFamily FontFamilyOr(string name)
    {
        try { return new FontFamily(name); } catch (ArgumentException) { return FontFamily.GenericSansSerif; }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { _cts.Cancel(); _frame.Dispose(); _poll.Dispose(); _design.Dispose(); _armPoll.Dispose(); _keyPoll.Dispose(); _cts.Dispose(); }
        base.Dispose(disposing);
    }
}

internal static class NativeMethods
{
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, System.Text.StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr hWnd, ref POINT lpPoint);
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string? lpClassName, string lpWindowName);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);

    /// <summary>A second start brings the open control window to the front instead.</summary>
    public static void ShowExisting(string title)
    {
        var h = FindWindow(null, title);
        if (h != IntPtr.Zero) { ShowWindow(h, 9); SetForegroundWindow(h); }
    }

    /// <summary>Titles of the visible top-level windows, for the game window picker.</summary>
    public static List<string> WindowTitles()
    {
        var list = new List<string>();
        EnumWindows((h, _) =>
        {
            if (!IsWindowVisible(h)) return true;
            var sb = new System.Text.StringBuilder(256);
            GetWindowText(h, sb, sb.Capacity);
            var t = sb.ToString().Trim();
            if (t.Length > 0 && !list.Contains(t)) list.Add(t);
            return true;
        }, IntPtr.Zero);
        list.Sort(StringComparer.OrdinalIgnoreCase);
        return list;
    }
}
