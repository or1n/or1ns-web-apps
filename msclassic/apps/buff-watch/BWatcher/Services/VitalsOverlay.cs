using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text.Json;

namespace BWatcher.Services;

/// <summary>One gauge: current, maximum and percent.</summary>
public sealed record VitalsBar(double Cur, double Max, double Pct);

/// <summary>What the Vitals web page reads from the game's status bar (the hub keeps the newest reading at /api/vitals/state).</summary>
public sealed record VitalsReading(bool Sharing, long AgeMs, VitalsBar? Hp, VitalsBar? Mp, double? ExpCur, double? ExpPct, double? PerHour, double? EtaMs, double? Gained, double? Remaining, double? LevelUps, double? ElapsedMs)
{
    /// <summary>Fresh enough to draw: the page is sharing and sent something in the last 5 seconds.</summary>
    public bool Live => Sharing && AgeMs is >= 0 and < 5000 && (Hp is not null || Mp is not null || ExpCur is not null);

    public static VitalsReading? Parse(string json)
    {
        try
        {
            using var d = JsonDocument.Parse(json); var r = d.RootElement;
            static double? N(JsonElement e, string k) => e.ValueKind == JsonValueKind.Object && e.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;
            VitalsBar? B(string k) => r.TryGetProperty(k, out var b) && N(b, "cur") is { } c && N(b, "max") is { } m && N(b, "pct") is { } p ? new VitalsBar(c, m, p) : null;
            var exp = r.TryGetProperty("exp", out var e) ? e : default; var st = r.TryGetProperty("stats", out var s) ? s : default;
            return new VitalsReading(r.TryGetProperty("sharing", out var sh) && sh.ValueKind == JsonValueKind.True, (long)(N(r, "age") ?? -1), B("hp"), B("mp"), N(exp, "cur"), N(exp, "pct"),
                N(st, "perHour") ?? N(st, "perHourSession"), N(st, "etaMs"), N(st, "gained"), N(st, "remaining"), N(st, "levelUps"), N(st, "elapsedMs"));
        }
        catch (JsonException) { return null; }
    }
}

/// <summary>One part of the overlay in real pixels of the game window (the hub does the layout maths: /api/vitals/layout).</summary>
internal sealed record HudCell(string Id, string Label, Rectangle R);
internal sealed record HudPart(string Id, Rectangle R, List<HudCell> Cells);
internal sealed record HudDesign(int Rev, string Style, int Opacity, double K, Rectangle? Panel, List<HudPart> Parts, Dictionary<string, string> BarText, int W, int H)
{
    public static HudDesign? Parse(string json)
    {
        try
        {
            using var d = JsonDocument.Parse(json); var root = d.RootElement;
            if (!root.TryGetProperty("layout", out var l) || !root.TryGetProperty("arranged", out var a) || a.ValueKind != JsonValueKind.Object) return null;
            static Rectangle Rect(JsonElement e) => new(e.GetProperty("x").GetInt32(), e.GetProperty("y").GetInt32(), e.GetProperty("w").GetInt32(), e.GetProperty("h").GetInt32());
            var parts = new List<HudPart>();
            foreach (var p in a.GetProperty("parts").EnumerateArray())
            {
                var cells = new List<HudCell>();
                if (p.TryGetProperty("cells", out var cs)) foreach (var c in cs.EnumerateArray()) cells.Add(new HudCell(c.GetProperty("id").GetString() ?? "", c.GetProperty("label").GetString() ?? "", Rect(c)));
                parts.Add(new HudPart(p.GetProperty("id").GetString() ?? "", Rect(p), cells));
            }
            var text = new Dictionary<string, string>();
            foreach (var id in new[] { "hp", "mp", "exp" }) text[id] = l.GetProperty("bars").GetProperty(id).GetProperty("text").GetString() ?? "both";
            var win = a.GetProperty("win");
            return new HudDesign(l.GetProperty("rev").GetInt32(), l.GetProperty("style").GetString() ?? "maple", (int)Math.Round(l.GetProperty("opacity").GetDouble()), a.GetProperty("scale").GetDouble(),
                a.TryGetProperty("panel", out var pn) && pn.ValueKind == JsonValueKind.Object ? Rect(pn) : null, parts, text, win.GetProperty("w").GetInt32(), win.GetProperty("h").GetInt32());
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException or FormatException) { return null; }
    }
}

/// <summary>The game's own HP, MP and EXP gauge pictures (the hub cuts them from the status bar: tools/hud/make-gauge-sprites.mjs): a 16 px frame that stretches in three slices over a 14 px fill cut at the percentage, any scale, sharp (SharpScale).</summary>
internal static class GaugeSprites
{
    private sealed record Pair(Bitmap Frame, Bitmap Fill);
    private static Dictionary<string, Pair>? _all; private static bool _loading;
    public static bool Ready => _all is not null;
    public static void Load()
    {
        if (_all is not null || _loading) return; _loading = true;
        _ = Task.Run(async () =>
        {
            try
            {
                using var http = new HttpClient { BaseAddress = HubClient.Base, Timeout = TimeSpan.FromSeconds(5) }; var all = new Dictionary<string, Pair>();
                foreach (var kind in new[] { "hp", "mp", "exp" })
                {
                    async Task<Bitmap> Get(string name) { var bytes = await http.GetByteArrayAsync($"data/sprites/hud/gauge/{name}-{kind}.png").ConfigureAwait(false); using var ms = new MemoryStream(bytes); using var tmp = System.Drawing.Image.FromStream(ms); return new Bitmap(tmp); }
                    all[kind] = new Pair(await Get("frame").ConfigureAwait(false), await Get("fill").ConfigureAwait(false));
                }
                _all = all;
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or ArgumentException) { }
            finally { _loading = false; }
        });
    }

    /// <summary>Draws the gauge in rc (the box the layout gave it) at the scale that fits its height (any factor, sharp); false when the pictures are not loaded yet.</summary>
    public static bool Draw(Graphics g, string kind, Rectangle rc, double pct)
    {
        if (_all is null || !_all.TryGetValue(kind, out var p)) return false;
        // any scale, sharp: the frame is 16 px tall, the box decides the factor (SharpScale keeps every source pixel a clean block)
        double sf = Math.Max(0.5, rc.Height / 16.0); int fh = (int)Math.Round(16 * sf), y = rc.Y + (rc.Height - fh) / 2, w = rc.Width, fw = p.Frame.Width, edge = Math.Max(1, (int)Math.Round(4 * sf)), one = Math.Max(1, (int)Math.Round(sf)), inner = (int)Math.Round(14 * sf);
        using (var back = new SolidBrush(Color.FromArgb(150, 14, 16, 26))) g.FillRectangle(back, rc.X + one, y + one, Math.Max(0, w - 2 * one), inner);
        double c = Math.Clamp(pct, 0, 100) / 100; int srcW = (int)Math.Round(p.Fill.Width * c), dstW = (int)Math.Round((w - 2 * one) * c);
        if (srcW > 0 && dstW > 0) SharpScale.Draw(g, p.Fill, new RectangleF(rc.X + one, y + one, dstW, inner), new Rectangle(0, 0, srcW, p.Fill.Height));
        SharpScale.Draw(g, p.Frame, new RectangleF(rc.X, y, edge, fh), new Rectangle(0, 0, 4, 16));
        SharpScale.Draw(g, p.Frame, new RectangleF(rc.X + edge, y, Math.Max(0, w - 2 * edge), fh), new Rectangle(4, 0, fw - 8, 16));
        SharpScale.Draw(g, p.Frame, new RectangleF(rc.Right - edge, y, edge, fh), new Rectangle(fw - 4, 0, 4, 16));
        return true;
    }
}

/// <summary>The game's own number fonts (the hub keeps the glyph pictures it extracted): digits drawn pixel for pixel, whole-number scale, no smoothing.</summary>
internal static class GameFonts
{
    private sealed record Glyph(string Ch, int W, int H, int Oy, int AtlasX);
    private sealed record Font(int Height, Bitmap Atlas, Dictionary<string, Glyph> Glyphs);
    private static Dictionary<string, Font>? _fonts; private static bool _loading;

    public static bool Ready => _fonts is not null;
    public static void Load()
    {
        if (_fonts is not null || _loading) return; _loading = true;
        _ = Task.Run(async () =>
        {
            try
            {
                using var http = new HttpClient { BaseAddress = HubClient.Base, Timeout = TimeSpan.FromSeconds(5) };
                using var doc = JsonDocument.Parse(await http.GetStringAsync("data/game/vitals-fonts.json").ConfigureAwait(false)); var fonts = new Dictionary<string, Font>();
                foreach (var f in doc.RootElement.GetProperty("fonts").EnumerateObject())
                {
                    var bytes = await http.GetByteArrayAsync(f.Value.GetProperty("atlas").GetString()!.TrimStart('/')).ConfigureAwait(false);
                    using var ms = new MemoryStream(bytes); using var tmp = System.Drawing.Image.FromStream(ms); var atlas = new Bitmap(tmp); var gl = new Dictionary<string, Glyph>();
                    foreach (var g in f.Value.GetProperty("glyphs").EnumerateArray())
                        gl[g.GetProperty("ch").GetString()!] = new Glyph(g.GetProperty("ch").GetString()!, g.GetProperty("w").GetInt32(), g.GetProperty("h").GetInt32(), g.TryGetProperty("oy", out var oy) ? oy.GetInt32() : 0, g.GetProperty("atlasX").GetInt32());
                    fonts[f.Name] = new Font(f.Value.GetProperty("height").GetInt32(), atlas, gl);
                }
                _fonts = fonts;
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException or KeyNotFoundException or ArgumentException) { }
            finally { _loading = false; }
        });
    }

    /// <summary>Width and height of the text in pixels at the scale.</summary>
    public static Size Measure(string text, string font, double scale)
    {
        if (_fonts is null || !_fonts.TryGetValue(font, out var f)) return Size.Empty; int w = 0; foreach (var c in text) if (f.Glyphs.TryGetValue(c.ToString(), out var g)) w += g.W;
        return new Size((int)Math.Round(w * scale), (int)Math.Round(f.Height * scale));
    }
    public static void Draw(Graphics g, string text, string font, int x, int y, double scale)
    {
        if (_fonts is null || !_fonts.TryGetValue(font, out var f)) return;
        double pen = x;
        foreach (var c in text)
        {
            if (!f.Glyphs.TryGetValue(c.ToString(), out var gl)) continue;
            // each glyph lands on a whole device pixel (rounded from the running position), so digits never blur into each other
            SharpScale.Draw(g, f.Atlas, new RectangleF((float)Math.Round(pen), y + (float)Math.Round(gl.Oy * scale), (float)Math.Round(gl.W * scale), (float)Math.Round(gl.H * scale)), new Rectangle(gl.AtlasX, 0, gl.W, gl.H));
            pen += gl.W * scale;
        }
    }
}

/// <summary>
/// HP, MP and EXP drawn over the game: BWatcher's own see-through, click-through window on its own thread, the same kind as the alert.
/// The numbers come from the Vitals web page through the local hub (BWatcher reads nothing from the game); where each part goes, what shows and the look
/// come from the overlay design saved on the Vitals page (the hub lays it out for this window's size). It shows only while the page is sharing the game window.
/// </summary>
public sealed class VitalsOverlay : IDisposable
{
    private const int TIMER_POLL = 1, TIMER_FOLLOW = 2;
    private static readonly HttpClient Http = new() { BaseAddress = HubClient.Base, Timeout = TimeSpan.FromSeconds(2) };

    private readonly Thread _thread;
    private readonly Win32.WndProc _proc;
    private IntPtr _hwnd, _game;
    private volatile VitalsReading? _reading;
    private volatile HudDesign? _design;
    private string _drawn = "";
    private bool _visible, _cleared = true, _polling, _fetchingDesign;
    private int _w, _h, _gx, _gy, _tick;
    private long _designAt;

    public string GameTitle { get; set; } = "MapleStory";
    public bool Enabled { get; set; } = true;
    public bool Showing { get; private set; }

    public VitalsOverlay()
    {
        _proc = WndProc;
        _thread = new Thread(Run) { IsBackground = true, Name = "BWatcher vitals overlay" };
        _thread.SetApartmentState(ApartmentState.STA);
        _thread.Start();
        GameFonts.Load(); GaugeSprites.Load();
    }

    private void Run()
    {
        var inst = Win32.GetModuleHandle(null);
        var wc = new Win32.WNDCLASSEX { Size = (uint)Marshal.SizeOf<Win32.WNDCLASSEX>(), WndProc = Marshal.GetFunctionPointerForDelegate(_proc), Instance = inst, ClassName = "BWatcherVitalsOverlay" };
        Win32.RegisterClassExW(ref wc);
        _hwnd = Win32.CreateWindowExW(Win32.WS_EX_LAYERED | Win32.WS_EX_TRANSPARENT | Win32.WS_EX_TOOLWINDOW | Win32.WS_EX_NOACTIVATE | Win32.WS_EX_TOPMOST,
            wc.ClassName, "BWatcher vitals", Win32.WS_POPUP, 0, 0, 1, 1, IntPtr.Zero, IntPtr.Zero, inst, IntPtr.Zero);
        Win32.SetTimer(_hwnd, TIMER_POLL, 500, IntPtr.Zero);
        Win32.SetTimer(_hwnd, TIMER_FOLLOW, 500, IntPtr.Zero);
        while (Win32.GetMessageW(out var msg, IntPtr.Zero, 0, 0) > 0) { Win32.TranslateMessage(ref msg); Win32.DispatchMessageW(ref msg); }
    }

    private IntPtr WndProc(IntPtr h, uint msg, IntPtr w, IntPtr l)
    {
        switch (msg)
        {
            case Win32.WM_TIMER when w == TIMER_POLL: Poll(); Frame(); return 0;
            case Win32.WM_TIMER when w == TIMER_FOLLOW: Follow(); Frame(); return 0;
            case Win32.WM_APP + 2: Win32.DestroyWindow(h); return 0;
            case Win32.WM_DESTROY: Win32.PostQuitMessage(0); return 0;
        }
        return Win32.DefWindowProcW(h, msg, w, l);
    }

    // the requests run on the thread pool; the window thread is never blocked by the network
    private void Poll()
    {
        if (!Enabled) return;
        if (!_polling)
        {
            _polling = true;
            _ = Task.Run(async () =>
            {
                try { _reading = VitalsReading.Parse(await Http.GetStringAsync("api/vitals/state").ConfigureAwait(false)); }
                catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException) { _reading = null; }
                finally { _polling = false; }
            });
        }
        // the design: at once when the window's size is not what it was laid out for, else every 2 seconds (a change on the Vitals page shows up by itself)
        var d = _design; bool stale = d is null || d.W != _w || d.H != _h || Environment.TickCount64 - _designAt > 2000;
        if (_w > 0 && stale && !_fetchingDesign)
        {
            _fetchingDesign = true; int w = _w, h = _h;
            _ = Task.Run(async () =>
            {
                try { var got = HudDesign.Parse(await Http.GetStringAsync($"api/vitals/layout?w={w}&h={h}").ConfigureAwait(false)); if (got is not null) _design = got; _designAt = Environment.TickCount64; }
                catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException) { }
                finally { _fetchingDesign = false; }
            });
        }
        _tick++;
    }

    private void Frame()
    {
        var r = _reading; var d = _design;
        if (!_visible || !Enabled || r is null || !r.Live || d is null || _w <= 0 || d.W != _w || d.H != _h) { Clear(); return; }
        var key = $"{d.Rev}|{r.Hp}|{r.Mp}|{r.ExpCur}|{r.ExpPct}|{(long?)r.PerHour}|{(long?)(r.EtaMs / 1000)}|{r.Gained}|{r.Remaining}|{r.LevelUps}|{(long?)(r.ElapsedMs / 1000)}|{_w}x{_h}|{GameFonts.Ready}|{GaugeSprites.Ready}";
        if (key == _drawn && !_cleared) return; _drawn = key;
        var union = d.Panel ?? Rectangle.Empty; foreach (var p in d.Parts) union = union.IsEmpty ? p.R : Rectangle.Union(union, p.R);
        union.Inflate(3, 3); union.Intersect(new Rectangle(0, 0, _w, _h)); if (union.Width < 1 || union.Height < 1) { Clear(); return; }
        using var bmp = new Bitmap(union.Width, union.Height, System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
        using (var g = Graphics.FromImage(bmp)) { g.Clear(Color.Transparent); g.TranslateTransform(-union.X, -union.Y); Draw(g, d, r); }
        Push(bmp, union.Location, (byte)Math.Round(d.Opacity * 2.55)); _cleared = false; Showing = true;
    }

    // ---- the Maple look: cream frame, navy body, grooved gauges with banded fills, Tahoma labels, the game's own number font
    private static readonly Color Cream = Color.FromArgb(216, 200, 143), Gold = Color.FromArgb(255, 216, 74), Ink = Color.FromArgb(10, 13, 23);
    private static readonly Color[] HpBands = [Color.FromArgb(255, 176, 160), Color.FromArgb(240, 72, 60), Color.FromArgb(194, 36, 32), Color.FromArgb(126, 18, 18)];
    private static readonly Color[] MpBands = [Color.FromArgb(196, 236, 255), Color.FromArgb(74, 166, 240), Color.FromArgb(42, 108, 204), Color.FromArgb(21, 61, 138)];
    private static readonly Color[] XpBands = [Color.FromArgb(255, 248, 184), Color.FromArgb(246, 207, 48), Color.FromArgb(209, 154, 18), Color.FromArgb(140, 96, 10)];
    private static readonly double[] BandAt = [0, 0.22, 0.55, 0.82, 1];

    private static void Draw(Graphics g, HudDesign d, VitalsReading r)
    {
        g.SmoothingMode = SmoothingMode.None; g.PixelOffsetMode = PixelOffsetMode.Half; g.TextRenderingHint = TextRenderingHint.SingleBitPerPixelGridFit;
        bool game = d.Style == "game" && GaugeSprites.Ready, maple = d.Style == "maple" || (d.Style == "game" && !game); float k = (float)d.K; int px(double v) => Math.Max(1, (int)Math.Round(v * k));
        if (d.Panel is { } pn)
        {
            if (game) { using var gb = new SolidBrush(Color.FromArgb(140, 8, 10, 18)); g.FillRectangle(gb, pn); using var gp = new Pen(Color.Black, Math.Max(1, (int)Math.Round(k))); g.DrawRectangle(gp, pn.X, pn.Y, pn.Width - 1, pn.Height - 1); }
            else if (maple)
            {
                using (var br = new LinearGradientBrush(pn, Color.FromArgb(58, 74, 107), Color.FromArgb(24, 32, 58), 90f)) g.FillRectangle(br, pn);
                int t = px(1); using var o = new Pen(Color.FromArgb(13, 18, 32), px(2)); g.DrawRectangle(o, pn.X + px(1), pn.Y + px(1), pn.Width - px(2) - 1, pn.Height - px(2) - 1);
                using var c1 = new Pen(Cream, t); g.DrawRectangle(c1, pn.X + px(2), pn.Y + px(2), pn.Width - px(4) - 1, pn.Height - px(4) - 1);
                using var c2 = new Pen(Color.FromArgb(106, 90, 52), t); g.DrawRectangle(c2, pn.X + px(3), pn.Y + px(3), pn.Width - px(6) - 1, pn.Height - px(6) - 1);
            }
            else { using var br = new SolidBrush(Color.FromArgb(200, 12, 14, 16)); g.FillRectangle(br, pn); using var pen = new Pen(Color.FromArgb(60, 255, 255, 255)); g.DrawRectangle(pen, pn.X, pn.Y, pn.Width - 1, pn.Height - 1); }
        }
        foreach (var p in d.Parts)
        {
            if (p.Id == "stats") { DrawStats(g, p, r, maple, k); continue; }
            var bar = p.Id switch { "hp" => r.Hp, "mp" => r.Mp, _ => r.ExpCur is { } ec ? new VitalsBar(ec, 0, r.ExpPct ?? 0) : null }; if (bar is null) continue;
            DrawBar(g, p, bar, p.Id, d.BarText.GetValueOrDefault(p.Id, "both"), maple, game, k);
        }
    }

    private static void DrawBar(Graphics g, HudPart p, VitalsBar b, string kind, string textMode, bool maple, bool game, float k)
    {
        var rc = p.R; int one = Math.Max(1, (int)Math.Round(k));
        double pct = Math.Clamp(b.Pct, 0, 100); var bands = kind == "hp" ? HpBands : kind == "mp" ? MpBands : XpBands;
        bool sprite = game && GaugeSprites.Draw(g, kind, rc, pct);
        if (!sprite) {
        if (maple) { using var rim = new Pen(Color.FromArgb(143, 126, 82), one); g.DrawRectangle(rim, rc.X - one, rc.Y - one, rc.Width + one * 2 - 1, rc.Height + one * 2 - 1); }
        using (var br = new SolidBrush(Ink)) g.FillRectangle(br, rc);
        int fw = (int)Math.Round((rc.Width - one * 2) * pct / 100), fh = rc.Height - one * 2, fx = rc.X + one, fy = rc.Y + one;
        if (fw > 0)
        {
            if (maple) for (int i = 0; i < 4; i++) { int y0 = fy + (int)Math.Round(fh * BandAt[i]), y1 = fy + (int)Math.Round(fh * BandAt[i + 1]); using var br = new SolidBrush(bands[i]); g.FillRectangle(br, fx, y0, fw, Math.Max(1, y1 - y0)); }
            else { using var br = new SolidBrush(bands[1]); g.FillRectangle(br, fx, fy, fw, fh); }
        }
        if (maple) { using var tick = new Pen(Color.FromArgb(70, 0, 0, 0), 1); for (int i = 1; i < 10; i++) { int x = fx + (rc.Width - one * 2) * i / 10; g.DrawLine(tick, x, fy, x, fy + fh); } }
        using (var line = new Pen(Color.Black, one)) g.DrawRectangle(line, rc.X, rc.Y, rc.Width - 1, rc.Height - 1);
        }
        // labels: Tahoma bold, white with a dark outline; the value in the game's own font
        float fs = Math.Max(8f, rc.Height * 0.5f); using var tag = new Font("Tahoma", fs, FontStyle.Bold, GraphicsUnit.Pixel);
        string label = kind.ToUpperInvariant(); Shadow(g, label, tag, Color.FromArgb(255, 246, 214), rc.X + (int)(5 * k), rc.Y + (rc.Height - (int)fs) / 2 - 1, one);
        bool showVal = textMode is "both" or "value", showPct = textMode is "both" or "percent";
        int tx = rc.X + (int)(40 * k);
        if (showVal)
        {
            string raw = kind == "exp" ? $"{b.Cur:0}" : $"{b.Cur:0}/{b.Max:0}", font = kind == "exp" ? "mainbar-exp" : "mainbar-gauge"; double sc = Math.Max(0.5, rc.Height / 12.0);
            var m = GameFonts.Measure(raw, font, sc);
            if (!m.IsEmpty) GameFonts.Draw(g, raw, font, tx, rc.Y + (rc.Height - m.Height) / 2, sc);
            else Shadow(g, kind == "exp" ? $"{b.Cur:N0}" : $"{b.Cur:N0} / {b.Max:N0}", tag, Color.White, tx, rc.Y + (rc.Height - (int)fs) / 2 - 1, one);
        }
        if (showPct)
        {
            string t = $"{pct.ToString(kind == "exp" ? "0.00" : "0", CultureInfo.InvariantCulture)}%"; var sz = g.MeasureString(t, tag);
            Shadow(g, t, tag, Color.White, rc.Right - (int)sz.Width - (int)(4 * k), rc.Y + (rc.Height - (int)fs) / 2 - 1, one);
        }
    }

    private static void DrawStats(Graphics g, HudPart p, VitalsReading r, bool maple, float k)
    {
        int one = Math.Max(1, (int)Math.Round(k));
        foreach (var c in p.Cells)
        {
            string v = c.Id switch { "perHour" => Short(r.PerHour), "toLevel" => Duration(r.EtaMs), "gained" => Short(r.Gained), "left" => Short(r.Remaining), "levelUps" => $"{r.LevelUps ?? 0:0}", "session" => Duration(r.ElapsedMs), _ => "—" };
            float fs = Math.Max(8f, c.R.Height * 0.62f); using var f = new Font("Tahoma", fs, FontStyle.Regular, GraphicsUnit.Pixel); using var fb = new Font("Tahoma", fs, FontStyle.Bold, GraphicsUnit.Pixel);
            int y = c.R.Y + (c.R.Height - (int)fs) / 2 - 1;
            Shadow(g, c.Label, f, maple ? Cream : Color.FromArgb(180, 186, 196), c.R.X + (int)(5 * k), y, one);
            var sz = g.MeasureString(v, fb); Shadow(g, v, fb, maple ? Gold : Color.FromArgb(232, 185, 48), c.R.Right - (int)sz.Width - (int)(4 * k), y, one);
            using var dot = new Pen(Color.FromArgb(90, Cream), 1) { DashStyle = DashStyle.Dot }; g.DrawLine(dot, c.R.X + one * 3, c.R.Bottom - 1, c.R.Right - one * 3, c.R.Bottom - 1);
        }
    }

    private static void Shadow(Graphics g, string text, Font f, Color c, int x, int y, int o)
    {
        using var s = new SolidBrush(Color.Black); foreach (var (dx, dy) in new[] { (o, o), (-o, 0), (0, -o), (o, 0), (0, o) }) g.DrawString(text, f, s, x + dx, y + dy);
        using var b = new SolidBrush(c); g.DrawString(text, f, b, x, y);
    }

    /// <summary>4,300,000 -> "4.30 M", 12,345 -> "12.3 k" (as the web page shows them).</summary>
    internal static string Short(double? n)
    {
        if (n is not { } v || double.IsNaN(v)) return "—"; var a = Math.Abs(v); var c = CultureInfo.InvariantCulture;
        return a >= 1e9 ? (v / 1e9).ToString("0.00", c) + " B" : a >= 1e6 ? (v / 1e6).ToString(a >= 1e7 ? "0.0" : "0.00", c) + " M" : a >= 1e4 ? (v / 1e3).ToString("0.0", c) + " k" : Math.Round(v).ToString("N0", c);
    }
    internal static string Duration(double? ms)
    {
        if (ms is not { } v || double.IsNaN(v)) return "—"; int s = (int)Math.Round(v / 1000), d = s / 86400, h = s % 86400 / 3600, m = s % 3600 / 60;
        return d > 0 ? $"{d} d {h} h" : h > 0 ? $"{h} h {m} min" : m > 0 ? $"{m} min {s % 60} s" : $"{s} s";
    }

    private void Clear()
    {
        if (_cleared || _hwnd == IntPtr.Zero) { Showing = false; return; }
        using var bmp = new Bitmap(1, 1, System.Drawing.Imaging.PixelFormat.Format32bppPArgb); Push(bmp, new Point(0, 0), 0); _cleared = true; Showing = false; _drawn = "";
    }

    private void Push(Bitmap bmp, Point at, byte opacity)
    {
        var screen = GetDC(IntPtr.Zero); var mem = Win32.CreateCompatibleDC(screen);
        var hb = bmp.GetHbitmap(Color.FromArgb(0)); var old = Win32.SelectObject(mem, hb);
        try
        {
            var size = new SIZE { cx = bmp.Width, cy = bmp.Height }; var src = new Win32.POINT(); var blend = new BLENDFUNCTION { BlendOp = 0, SourceConstantAlpha = opacity, AlphaFormat = 1 };
            var dst = new Win32.POINT { X = _gx + at.X, Y = _gy + at.Y };
            UpdateLayeredWindow(_hwnd, screen, ref dst, ref size, mem, ref src, 0, ref blend, 2);
        }
        finally { Win32.SelectObject(mem, old); Win32.DeleteObject(hb); Win32.DeleteDC(mem); ReleaseDC(IntPtr.Zero, screen); }
    }

    /// <summary>Sits on the game's client area, or hides when the game is closed or minimised.</summary>
    private void Follow()
    {
        if (_game == IntPtr.Zero || !Win32.IsWindow(_game) || Win32.IsIconic(_game)) _game = Win32.FindWindowByTitle(GameTitle);
        if (_game == IntPtr.Zero || !Enabled || !Win32.GetClientRect(_game, out var rc) || rc.Right <= 0 || rc.Bottom <= 0)
        {
            if (_visible) { Clear(); Win32.ShowWindow(_hwnd, Win32.SW_HIDE); _visible = false; }
            return;
        }
        var p = new Win32.POINT(); Win32.ClientToScreen(_game, ref p);
        if (_w != rc.Right || _h != rc.Bottom || _gx != p.X || _gy != p.Y) _drawn = "";
        _w = rc.Right; _h = rc.Bottom; _gx = p.X; _gy = p.Y;
        Win32.SetWindowPos(_hwnd, Win32.HWND_TOPMOST, 0, 0, 0, 0, Win32.SWP_NOACTIVATE | Win32.SWP_SHOWWINDOW | 0x0001 | 0x0002);
        _visible = true;
    }

    public void ResetGame() => _game = IntPtr.Zero;
    public void Dispose() { if (_hwnd != IntPtr.Zero) Win32.PostMessageW(_hwnd, Win32.WM_APP + 2, 0, 0); _thread.Join(1000); }

    [StructLayout(LayoutKind.Sequential)] private struct SIZE { public int cx, cy; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)] private struct BLENDFUNCTION { public byte BlendOp, BlendFlags, SourceConstantAlpha, AlphaFormat; }
    [DllImport("user32.dll")] private static extern bool UpdateLayeredWindow(IntPtr hwnd, IntPtr hdcDst, ref Win32.POINT pptDst, ref SIZE psize, IntPtr hdcSrc, ref Win32.POINT pptSrc, uint crKey, ref BLENDFUNCTION pblend, uint dwFlags);
    [DllImport("user32.dll")] private static extern IntPtr GetDC(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern int ReleaseDC(IntPtr hwnd, IntPtr dc);
}
