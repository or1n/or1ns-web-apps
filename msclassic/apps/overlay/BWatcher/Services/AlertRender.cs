using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Text.RegularExpressions;

namespace BWatcher.Services;

/// <summary>
/// Draws the alert exactly as the Alert design tab previews it (hub/web/overlay-render.mjs follows the same steps):
/// the same parts ({buff}, {key}), layout, effects and animation maths, all sized from the game window (W x H).
/// </summary>
public static partial class AlertRender
{
    public readonly record struct Anim(float Scale, float Alpha, float Dx, float Dy);

    public static Anim Animate(string anim, double t, float speed)
    {
        speed = Math.Max(0.2f, speed);
        double phase = t % speed / speed, wave = Math.Sin(phase * Math.PI * 2);
        return anim switch
        {
            "pulse" => new((float)(1 + 0.12 * wave), 1, 0, 0),
            "blink" => new(1, phase < 0.5 ? 1 : 0.15f, 0, 0),
            "bob" => new(1, 1, 0, (float)(-0.3 * (wave + 1) / 2)),
            "shake" => new(1, 1, (float)(0.12 * Math.Sin(phase * Math.PI * 4)), 0),
            "slide" => new(1, (float)Math.Min(1, t / speed), 0, (float)(0.4 * (1 - Math.Min(1, t / speed)))),
            _ => new(1, 1, 0, 0),
        };
    }

    private sealed record Run(string Part, string Text, Color Color, bool Bold, bool Italic, float Px);

    [GeneratedRegex(@"\{(buff|key|icon)\}")] private static partial Regex Token();

    /// <summary>Draws onto g (a W x H transparent bitmap). Returns the window opacity 0..1 (design opacity times the animation).</summary>
    public static float Draw(Graphics g, int W, int H, OverlayDesign d, string buff, string key, double t, System.Drawing.Image? icon = null) => Draw(g, W, H, d, buff, key, t, icon, out _);

    /// <summary>As Draw, and gives the area the text covers (without animation) in game-window pixels.</summary>
    public static float Draw(Graphics g, int W, int H, OverlayDesign d, string buff, string key, double t, System.Drawing.Image? icon, out RectangleF area)
    {
        var a = Animate(d.Anim, t, d.Speed);
        float unit = H / 1080f, baseFont = W * d.Size / 100f * a.Scale;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
        g.CompositingQuality = CompositingQuality.HighQuality;

        // the parts
        var runs = new List<Run>(); int i = 0;
        foreach (Match m in Token().Matches(d.Text))
        {
            if (m.Index > i) runs.Add(Base(d, d.Text[i..m.Index], baseFont));
            var part = m.Groups[1].Value; var ts = d.Token(part);
            // icon mode: {buff} shows the buff's picture, {key} a keyboard key with the letter on it
            if (ts.Mode == "icon" && part == "buff") part = "icon";
            else if (ts.Mode == "icon" && part == "key") part = "keycap";
            runs.Add(new Run(part, part == "buff" || part == "icon" && m.Groups[1].Value == "buff" ? buff : part == "icon" ? "■" : key, Parse(ts.Color, Color.White), ts.Weight >= 600, ts.Italic, Math.Max(6, baseFont * (ts.Scale <= 0 ? 1 : ts.Scale))));
            i = m.Index + m.Length;
        }
        if (i < d.Text.Length) runs.Add(Base(d, d.Text[i..], baseFont));
        runs.RemoveAll(r => r.Text.Length == 0);

        FontFamily family;
        try { family = new FontFamily(d.Font); } catch (ArgumentException) { family = new FontFamily("Segoe UI"); }
        using var _ = family;
        var fmt = StringFormat.GenericTypographic;
        fmt.FormatFlags |= StringFormatFlags.MeasureTrailingSpaces;

        // widths (advance), centred like the canvas
        var widths = runs.Select(r => { if (r.Part == "icon") return r.Px * 1.15f; if (r.Part == "keycap") { using var kf = new Font(family, r.Px * 0.42f, FontStyle.Bold, GraphicsUnit.Pixel); return Math.Max(r.Px, g.MeasureString(r.Text, kf, PointF.Empty, fmt).Width + r.Px * 0.5f) + r.Px * 0.15f; } using var f = new Font(family, r.Px, Style(r), GraphicsUnit.Pixel); return g.MeasureString(r.Text, f, PointF.Empty, fmt).Width; }).ToList();
        float em = baseFont;
        // layout "stack": the buff's picture on its own row, centred, with the rest centred under it
        var idx = Enumerable.Range(0, runs.Count).ToList();
        var top = idx.Where(k => runs[k].Part == "icon").ToList(); var rest = idx.Where(k => runs[k].Part != "icon").ToList();
        var lines = d.Layout == "stack" && top.Count > 0 && rest.Count > 0 ? new List<List<int>> { top, rest } : new List<List<int>> { idx };
        var lh = lines.Select(l => l.Count == 0 ? 0 : l.Max(k => runs[k].Px) * 1.15f).ToList();
        float ly = H * d.Y / 100f + a.Dy * em - lh.Sum() / 2, minX = float.MaxValue, maxX = float.MinValue;
        for (int n = 0; n < lines.Count; n++)
        {
            float cy = ly + lh[n] / 2; ly += lh[n];
            float x = W * d.X / 100f - lines[n].Sum(k => widths[k]) / 2 + a.Dx * em;
            minX = Math.Min(minX, x); maxX = Math.Max(maxX, x + lines[n].Sum(k => widths[k]));
            foreach (int k in lines[n])
            {
                var r = runs[k]; var st = Style(r);
                if (r.Part == "icon")
                {
                    var box = new RectangleF(x, cy - r.Px / 2, r.Px, r.Px);
                    if (icon is not null) { var im = g.InterpolationMode; var po = g.PixelOffsetMode; g.InterpolationMode = InterpolationMode.NearestNeighbor; g.PixelOffsetMode = PixelOffsetMode.Half; g.DrawImage(icon, box); g.InterpolationMode = im; g.PixelOffsetMode = po; }
                    else { using var ph = new SolidBrush(Color.FromArgb(51, 255, 255, 255)); g.FillRectangle(ph, box); }
                    x += widths[k]; continue;
                }
                if (r.Part == "keycap") { DrawKeycap(g, family, fmt, r, new RectangleF(x, cy - r.Px / 2, widths[k] - r.Px * 0.15f, r.Px)); x += widths[k]; continue; }
                if (!family.IsStyleAvailable(st)) st = FontStyle.Regular;
                float emH = family.GetEmHeight(st), asc = family.GetCellAscent(st);
                float tp = cy - r.Px / 2 - (asc - emH) / emH * r.Px;
                using var path = new GraphicsPath();
                path.AddString(r.Text, family, (int)st, r.Px, new PointF(x, tp), fmt);
                DrawEffect(g, path, d, r, unit);
                using (var fill = new SolidBrush(r.Color)) g.FillPath(fill, path);
                x += widths[k];
            }
        }
        float totalH = lh.Sum();
        area = new RectangleF(minX, H * d.Y / 100f - totalH / 2, Math.Max(1, maxX - minX), totalH);
        return Math.Clamp(d.Opacity / 100f * a.Alpha, 0, 1);
    }

    /// <summary>A keyboard key in the game's key-config look: light key face, darker rim, dark letter.</summary>
    private static void DrawKeycap(Graphics g, FontFamily family, StringFormat fmt, Run r, RectangleF box)
    {
        float h = box.Height, rad = h * 0.14f;
        using (var path = Rounded(box, rad)) using (var rim = new SolidBrush(Color.FromArgb(255, 89, 96, 110))) g.FillPath(rim, path);
        var face = new RectangleF(box.X + h * 0.08f, box.Y + h * 0.08f, box.Width - h * 0.16f, h * 0.78f);
        using (var fp = Rounded(face, rad * 0.7f)) using (var fill = new SolidBrush(Color.FromArgb(255, 243, 245, 248))) g.FillPath(fill, fp);
        using (var sh = new SolidBrush(Color.FromArgb(255, 207, 212, 220))) g.FillRectangle(sh, face.X + rad * 0.5f, face.Bottom - h * 0.06f, face.Width - rad, h * 0.06f);
        float fs = r.Px * 0.42f;
        using var tp = new GraphicsPath();
        tp.AddString(r.Text, family, (int)FontStyle.Bold, fs, new PointF(face.X + h * 0.1f, face.Y + h * 0.04f), fmt);
        using (var pen = new Pen(Color.FromArgb(255, 122, 13, 20), Math.Max(1, fs * 0.12f)) { LineJoin = LineJoin.Round }) g.DrawPath(pen, tp);
        using (var ink = new SolidBrush(Color.FromArgb(255, 238, 43, 54))) g.FillPath(ink, tp);
    }
    private static GraphicsPath Rounded(RectangleF b, float rad)
    {
        var p = new GraphicsPath(); float d = rad * 2;
        p.AddArc(b.X, b.Y, d, d, 180, 90); p.AddArc(b.Right - d, b.Y, d, d, 270, 90);
        p.AddArc(b.Right - d, b.Bottom - d, d, d, 0, 90); p.AddArc(b.X, b.Bottom - d, d, d, 90, 90); p.CloseFigure(); return p;
    }

    private static Run Base(OverlayDesign d, string text, float px) => new("text", text, Parse(d.Color, Color.Gold), d.Weight >= 600, d.Italic, Math.Max(6, px));
    private static FontStyle Style(Run r) => (r.Bold ? FontStyle.Bold : FontStyle.Regular) | (r.Italic ? FontStyle.Italic : FontStyle.Regular);

    private static void DrawEffect(Graphics g, GraphicsPath path, OverlayDesign d, Run r, float unit)
    {
        float w = Math.Max(0, d.EffectW) * unit; var ec = Parse(d.EffectColor, Color.Black);
        void Stroke(float width, Color c) { if (width <= 0) return; using var p = new Pen(c, width) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round }; g.DrawPath(p, path); }
        void Offset(int n, Color c) { using var b = new SolidBrush(c); for (int s = n; s >= 1; s--) { using var m = new Matrix(); m.Translate(s * unit, s * unit); using var p2 = (GraphicsPath)path.Clone(); p2.Transform(m); g.FillPath(b, p2); } }
        switch (d.Effect)
        {
            case "outline": Stroke(2 * w, ec); break;
            case "double": Stroke(4 * w, ec); Stroke(2 * w, Color.White); break;
            case "glow":
            case "neon":
                var c = d.Effect == "neon" ? r.Color : ec;
                for (int s = 6; s >= 1; s--) Stroke(2 * w * s, Color.FromArgb(26, c));
                if (d.Effect == "neon") Stroke(Math.Max(1, unit), Color.FromArgb(230, 255, 255, 255));
                break;
            case "shadow": Offset(Math.Max(1, (int)Math.Round(d.EffectW)), Color.FromArgb(204, ec)); Stroke(Math.Max(1, unit), ec); break;
            case "3d": Offset(Math.Max(1, (int)Math.Round(d.EffectW * 1.5)), ec); break;
        }
    }

    public static Color Parse(string? hex, Color fallback)
    {
        if (string.IsNullOrEmpty(hex) || hex[0] != '#' || hex.Length < 7) return fallback;
        try { return Color.FromArgb(Convert.ToInt32(hex[1..3], 16), Convert.ToInt32(hex[3..5], 16), Convert.ToInt32(hex[5..7], 16)); }
        catch (FormatException) { return fallback; }
    }
}
