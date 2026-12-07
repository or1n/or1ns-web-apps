using System.Runtime.InteropServices;

namespace BWatcher.Services;

/// <summary>
/// BWatcher's own see-through, click-through window laid over the game's client area, on its own thread. It only draws the alert text
/// (outlined, in the design from the hub's Overlay designer). It never takes focus, never receives clicks and does not touch the game.
/// </summary>
public sealed class AlertOverlay : IDisposable
{
    private const uint KEY = 0x00FF00FF;                        // magenta: drawn pixels of this colour are see-through
    private const uint WM_SHOW = Win32.WM_APP + 1, WM_STOP = Win32.WM_APP + 2;
    private const int TIMER_FRAME = 1, TIMER_FOLLOW = 2;

    private readonly Thread _thread;
    private readonly Win32.WndProc _proc;
    private IntPtr _hwnd, _game;
    private volatile string _text = "";
    private volatile OverlayDesign _design = new();
    private long _shownAt;
    private bool _visible;

    public string GameTitle { get; set; } = "MapleStory";
    public bool Enabled { get; set; } = true;
    public bool GameFound { get; private set; }

    public AlertOverlay()
    {
        _proc = WndProc;
        _thread = new Thread(Run) { IsBackground = true, Name = "BWatcher overlay" };
        _thread.SetApartmentState(ApartmentState.STA);
        _thread.Start();
    }

    public void SetDesign(OverlayDesign? d) { if (d is not null) _design = d; }

    /// <summary>Shows an alert, e.g. "Recast Haste"; the design's text pattern ("Recast {buff}") is applied.</summary>
    public void Show(string text)
    {
        _text = text;
        if (_hwnd != IntPtr.Zero) Win32.PostMessageW(_hwnd, WM_SHOW, 0, 0);
    }

    private void Run()
    {
        var inst = Win32.GetModuleHandle(null);
        var wc = new Win32.WNDCLASSEX
        {
            Size = (uint)Marshal.SizeOf<Win32.WNDCLASSEX>(),
            WndProc = Marshal.GetFunctionPointerForDelegate(_proc),
            Instance = inst,
            ClassName = "BWatcherOverlay",
        };
        Win32.RegisterClassExW(ref wc);
        _hwnd = Win32.CreateWindowExW(
            Win32.WS_EX_LAYERED | Win32.WS_EX_TRANSPARENT | Win32.WS_EX_TOOLWINDOW | Win32.WS_EX_NOACTIVATE | Win32.WS_EX_TOPMOST,
            wc.ClassName, "BWatcher overlay", Win32.WS_POPUP, 0, 0, 1, 1, IntPtr.Zero, IntPtr.Zero, inst, IntPtr.Zero);
        Win32.SetLayeredWindowAttributes(_hwnd, KEY, 255, Win32.LWA_COLORKEY | Win32.LWA_ALPHA);
        Win32.SetTimer(_hwnd, TIMER_FOLLOW, 500, IntPtr.Zero);
        while (Win32.GetMessageW(out var msg, IntPtr.Zero, 0, 0) > 0)
        {
            Win32.TranslateMessage(ref msg);
            Win32.DispatchMessageW(ref msg);
        }
    }

    private IntPtr WndProc(IntPtr h, uint msg, IntPtr w, IntPtr l)
    {
        switch (msg)
        {
            case WM_SHOW:
                _shownAt = Environment.TickCount64;
                Follow();
                Win32.SetTimer(h, TIMER_FRAME, 33, IntPtr.Zero);
                return 0;
            case Win32.WM_TIMER when w == TIMER_FOLLOW:
                Follow();
                return 0;
            case Win32.WM_TIMER when w == TIMER_FRAME:
                if (Elapsed() > Math.Max(1, _design.Show)) { Win32.KillTimer(h, TIMER_FRAME); _shownAt = 0; }
                Win32.InvalidateRect(h, IntPtr.Zero, false);
                return 0;
            case Win32.WM_ERASEBKGND:
                return 1;
            case Win32.WM_PAINT:
                Paint(h);
                return 0;
            case WM_STOP:
                Win32.DestroyWindow(h);
                return 0;
            case Win32.WM_DESTROY:
                Win32.PostQuitMessage(0);
                return 0;
        }
        return Win32.DefWindowProcW(h, msg, w, l);
    }

    private double Elapsed() => _shownAt == 0 ? double.MaxValue : (Environment.TickCount64 - _shownAt) / 1000.0;

    /// <summary>Sits exactly on the game's client area, or hides when the game is closed, minimised or the overlay is off.</summary>
    private void Follow()
    {
        if (_game == IntPtr.Zero || !Win32.IsWindow(_game) || Win32.IsIconic(_game)) _game = Win32.FindWindowByTitle(GameTitle);
        GameFound = _game != IntPtr.Zero;
        if (!GameFound || !Enabled || !Win32.GetClientRect(_game, out var rc) || rc.Right <= 0 || rc.Bottom <= 0)
        {
            if (_visible) { Win32.ShowWindow(_hwnd, Win32.SW_HIDE); _visible = false; }
            return;
        }
        var p = new Win32.POINT();
        Win32.ClientToScreen(_game, ref p);
        Win32.SetWindowPos(_hwnd, Win32.HWND_TOPMOST, p.X, p.Y, rc.Right, rc.Bottom, Win32.SWP_NOACTIVATE | Win32.SWP_SHOWWINDOW);
        _visible = true;
    }

    /// <summary>Forget the window found so far (after the title changed).</summary>
    public void ResetGame() => _game = IntPtr.Zero;

    private void Paint(IntPtr h)
    {
        var dc = Win32.BeginPaint(h, out var ps);
        try
        {
            Win32.GetClientRect(h, out var rc);
            int w = Math.Max(1, rc.Right), ht = Math.Max(1, rc.Bottom);
            var mem = Win32.CreateCompatibleDC(dc);
            var bmp = Win32.CreateCompatibleBitmap(dc, w, ht);
            var oldBmp = Win32.SelectObject(mem, bmp);
            var key = Win32.CreateSolidBrush(KEY);
            Win32.FillRect(mem, ref rc, key);
            Win32.DeleteObject(key);

            double t = Elapsed();
            var d = _design;
            if (t <= Math.Max(1, d.Show) && _text.Length > 0)
            {
                var (scale, alpha) = Animate(d.Anim, t, Math.Max(0.2f, d.Speed));
                byte a = (byte)Math.Clamp(Math.Round(Math.Clamp(d.Opacity, 0, 100) / 100f * alpha * 255f), 0, 255);
                Win32.SetLayeredWindowAttributes(h, KEY, a, Win32.LWA_COLORKEY | Win32.LWA_ALPHA);
                string text = d.Text.Replace("{buff}", _text.Replace("Recast ", "", StringComparison.Ordinal), StringComparison.Ordinal);
                int px = (int)Math.Max(8, w * d.Size / 100f * scale);
                var font = Win32.CreateFontW(-px, 0, 0, 0, d.Weight, 0, 0, 0, 1, 0, 0, 4 /* antialiased */, 0, d.Font);
                var oldFont = Win32.SelectObject(mem, font);
                Win32.SetBkMode(mem, 1);
                Win32.GetTextExtentPoint32W(mem, text, text.Length, out var size);
                int x = (int)(w * d.X / 100f - size.Cx / 2f), y = (int)(ht * d.Y / 100f - size.Cy / 2f);
                float strokeW = Math.Max(0, d.StrokeW * ht / 1080f);
                var pen = Win32.CreatePen(0, (int)Math.Max(1, Math.Round(strokeW * 2)), Win32.ParseColor(d.Stroke, 0));
                var fill = Win32.CreateSolidBrush(Win32.ParseColor(d.Color, Win32.Rgb(255, 210, 63)));
                var oldPen = Win32.SelectObject(mem, pen); var oldBrush = Win32.SelectObject(mem, fill);
                Win32.SetPolyFillMode(mem, 2);
                Win32.BeginPath(mem); Win32.TextOutW(mem, x, y, text, text.Length); Win32.EndPath(mem);
                if (strokeW > 0) Win32.StrokeAndFillPath(mem); else Win32.FillPath(mem);
                Win32.SelectObject(mem, oldPen); Win32.SelectObject(mem, oldBrush); Win32.SelectObject(mem, oldFont);
                Win32.DeleteObject(pen); Win32.DeleteObject(fill); Win32.DeleteObject(font);
            }
            Win32.BitBlt(dc, 0, 0, w, ht, mem, 0, 0, 0x00CC0020 /* SRCCOPY */);
            Win32.SelectObject(mem, oldBmp); Win32.DeleteObject(bmp); Win32.DeleteDC(mem);
        }
        finally { Win32.EndPaint(h, ref ps); }
    }

    /// <summary>Scale and opacity of the chosen animation at this moment.</summary>
    private static (float scale, float alpha) Animate(string anim, double t, float speed)
    {
        double phase = t % speed / speed, wave = Math.Sin(phase * Math.PI * 2);
        return anim switch
        {
            "pulse" => ((float)(1 + 0.12 * wave), 1f),
            "blink" => (1f, phase < 0.5 ? 1f : 0.15f),
            "slide" => (1f, (float)Math.Min(1, t / speed)),
            _ => (1f, 1f),
        };
    }

    public void Dispose()
    {
        if (_hwnd != IntPtr.Zero) Win32.PostMessageW(_hwnd, WM_STOP, 0, 0);
        _thread.Join(1000);
    }
}
