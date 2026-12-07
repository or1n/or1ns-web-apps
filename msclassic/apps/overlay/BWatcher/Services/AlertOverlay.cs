using System.Runtime.InteropServices;

namespace BWatcher.Services;

/// <summary>
/// BWatcher's own see-through, click-through window laid over the game's client area, on its own thread. It draws the alert with
/// per-pixel transparency (smooth outlines and glows), using AlertRender, the same steps as the Alert design tab's preview.
/// It never takes focus, never receives clicks and does not touch the game.
/// </summary>
public sealed class AlertOverlay : IDisposable
{
    private const uint WM_SHOW = Win32.WM_APP + 1, WM_STOP = Win32.WM_APP + 2, WM_LIVE = Win32.WM_APP + 3;
    private const int TIMER_FRAME = 1, TIMER_FOLLOW = 2;

    private readonly Thread _thread;
    private readonly Win32.WndProc _proc;
    private IntPtr _hwnd, _game;
    private volatile string _buff = "";
    private volatile OverlayDesign _design = new();
    private volatile OverlayDesign? _liveDesign;
    private volatile string _liveBuff = "Haste", _liveKey = "Alt";
    private long _shownAt, _liveSince;
    private bool _visible, _cleared = true;
    private int _w, _h;

    public string GameTitle { get; set; } = "MapleStory";
    public bool Enabled { get; set; } = true;
    public bool GameFound { get; private set; }
    /// <summary>The start key shown for {key}.</summary>
    public string Key { get; set; } = "Alt";

    public AlertOverlay()
    {
        _proc = WndProc;
        _thread = new Thread(Run) { IsBackground = true, Name = "BWatcher overlay" };
        _thread.SetApartmentState(ApartmentState.STA);
        _thread.Start();
    }

    public void SetDesign(OverlayDesign? d) { if (d is not null) _design = d.Upgraded(); }

    /// <summary>Shows an alert. The page sends "Recast Haste"; the buff name goes into {buff}.</summary>
    public void Show(string text)
    {
        _buff = text.StartsWith("Recast ", StringComparison.Ordinal) ? text[7..] : text;
        if (_hwnd != IntPtr.Zero) Win32.PostMessageW(_hwnd, WM_SHOW, 0, 0);
    }

    /// <summary>Live preview from the Alert design tab: drawn until it is turned off.</summary>
    public void Live(LivePreview p)
    {
        _liveDesign = p.On && p.Design is not null ? p.Design.Upgraded() : null;
        if (!string.IsNullOrEmpty(p.Buff)) _liveBuff = p.Buff;
        if (!string.IsNullOrEmpty(p.Key)) _liveKey = p.Key;
        if (_hwnd != IntPtr.Zero) Win32.PostMessageW(_hwnd, WM_LIVE, 0, 0);
    }

    private void Run()
    {
        var inst = Win32.GetModuleHandle(null);
        var wc = new Win32.WNDCLASSEX { Size = (uint)Marshal.SizeOf<Win32.WNDCLASSEX>(), WndProc = Marshal.GetFunctionPointerForDelegate(_proc), Instance = inst, ClassName = "BWatcherOverlay2" };
        Win32.RegisterClassExW(ref wc);
        _hwnd = Win32.CreateWindowExW(
            Win32.WS_EX_LAYERED | Win32.WS_EX_TRANSPARENT | Win32.WS_EX_TOOLWINDOW | Win32.WS_EX_NOACTIVATE | Win32.WS_EX_TOPMOST,
            wc.ClassName, "BWatcher overlay", Win32.WS_POPUP, 0, 0, 1, 1, IntPtr.Zero, IntPtr.Zero, inst, IntPtr.Zero);
        Win32.SetTimer(_hwnd, TIMER_FOLLOW, 500, IntPtr.Zero);
        while (Win32.GetMessageW(out var msg, IntPtr.Zero, 0, 0) > 0) { Win32.TranslateMessage(ref msg); Win32.DispatchMessageW(ref msg); }
    }

    private IntPtr WndProc(IntPtr h, uint msg, IntPtr w, IntPtr l)
    {
        switch (msg)
        {
            case WM_SHOW:
                _shownAt = Environment.TickCount64; Follow(); Win32.SetTimer(h, TIMER_FRAME, 33, IntPtr.Zero); return 0;
            case WM_LIVE:
                if (_liveDesign is not null && _liveSince == 0) _liveSince = Environment.TickCount64;
                if (_liveDesign is null) _liveSince = 0;
                Follow(); Win32.SetTimer(h, TIMER_FRAME, 33, IntPtr.Zero); return 0;
            case Win32.WM_TIMER when w == TIMER_FOLLOW:
                Follow(); return 0;
            case Win32.WM_TIMER when w == TIMER_FRAME:
                if (!Frame()) Win32.KillTimer(h, TIMER_FRAME);
                return 0;
            case WM_STOP: Win32.DestroyWindow(h); return 0;
            case Win32.WM_DESTROY: Win32.PostQuitMessage(0); return 0;
        }
        return Win32.DefWindowProcW(h, msg, w, l);
    }

    /// <summary>Draws one frame; false when there is nothing more to show.</summary>
    private bool Frame()
    {
        var live = _liveDesign;
        double t; OverlayDesign d; string buff, key;
        if (live is not null) { d = live; t = (Environment.TickCount64 - _liveSince) / 1000.0; buff = _liveBuff; key = _liveKey; }
        else if (_shownAt != 0 && (t = (Environment.TickCount64 - _shownAt) / 1000.0) <= Math.Max(1, _design.Show)) { d = _design; buff = _buff; key = Key; }
        else { _shownAt = 0; Clear(); return false; }
        if (!_visible || _w <= 0 || _h <= 0) return true;
        using var bmp = new System.Drawing.Bitmap(_w, _h, System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
        float alpha;
        using (var g = System.Drawing.Graphics.FromImage(bmp)) { g.Clear(System.Drawing.Color.Transparent); alpha = AlertRender.Draw(g, _w, _h, d, buff, key, t); }
        Push(bmp, (byte)Math.Round(alpha * 255));
        _cleared = false;
        return true;
    }

    private void Clear()
    {
        if (_cleared || _w <= 0 || _h <= 0) return;
        using var bmp = new System.Drawing.Bitmap(_w, _h, System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
        Push(bmp, 0); _cleared = true;
    }

    // per-pixel alpha: the bitmap's own transparency, times one opacity for the whole alert
    private void Push(System.Drawing.Bitmap bmp, byte opacity)
    {
        var screen = GetDC(IntPtr.Zero); var mem = Win32.CreateCompatibleDC(screen);
        var hb = bmp.GetHbitmap(System.Drawing.Color.FromArgb(0)); var old = Win32.SelectObject(mem, hb);
        try
        {
            var size = new SIZE { cx = _w, cy = _h }; var src = new Win32.POINT(); var blend = new BLENDFUNCTION { BlendOp = 0, SourceConstantAlpha = opacity, AlphaFormat = 1 };
            UpdateLayeredWindow(_hwnd, screen, IntPtr.Zero, ref size, mem, ref src, 0, ref blend, 2 /* ULW_ALPHA */);
        }
        finally { Win32.SelectObject(mem, old); Win32.DeleteObject(hb); Win32.DeleteDC(mem); ReleaseDC(IntPtr.Zero, screen); }
    }

    /// <summary>Sits exactly on the game's client area, or hides when the game is closed, minimised or the overlay is off.</summary>
    private void Follow()
    {
        if (_game == IntPtr.Zero || !Win32.IsWindow(_game) || Win32.IsIconic(_game)) _game = Win32.FindWindowByTitle(GameTitle);
        GameFound = _game != IntPtr.Zero;
        bool on = Enabled || _liveDesign is not null;
        if (!GameFound || !on || !Win32.GetClientRect(_game, out var rc) || rc.Right <= 0 || rc.Bottom <= 0)
        {
            if (_visible) { Win32.ShowWindow(_hwnd, Win32.SW_HIDE); _visible = false; }
            return;
        }
        var p = new Win32.POINT();
        Win32.ClientToScreen(_game, ref p);
        _w = rc.Right; _h = rc.Bottom;
        Win32.SetWindowPos(_hwnd, Win32.HWND_TOPMOST, p.X, p.Y, _w, _h, Win32.SWP_NOACTIVATE | Win32.SWP_SHOWWINDOW);
        _visible = true;
    }

    /// <summary>Forget the window found so far (after the title changed).</summary>
    public void ResetGame() => _game = IntPtr.Zero;

    public void Dispose()
    {
        if (_hwnd != IntPtr.Zero) Win32.PostMessageW(_hwnd, WM_STOP, 0, 0);
        _thread.Join(1000);
    }

    [StructLayout(LayoutKind.Sequential)] private struct SIZE { public int cx, cy; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)] private struct BLENDFUNCTION { public byte BlendOp, BlendFlags, SourceConstantAlpha, AlphaFormat; }
    [DllImport("user32.dll")] private static extern bool UpdateLayeredWindow(IntPtr hwnd, IntPtr hdcDst, IntPtr pptDst, ref SIZE psize, IntPtr hdcSrc, ref Win32.POINT pptSrc, uint crKey, ref BLENDFUNCTION pblend, uint dwFlags);
    [DllImport("user32.dll")] private static extern IntPtr GetDC(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern int ReleaseDC(IntPtr hwnd, IntPtr dc);
}
