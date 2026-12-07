// BWatcher control window: shows what the Buff Watch page sees (live, through the local hub), lets you start and stop a
// recording, pick the game window for the overlay, test the alert, and open the recordings folder. Closing it keeps
// BWatcher in the tray; Exit in the tray menu ends it.
using System.Diagnostics;
using System.Text.Json;

namespace BWatcher;

internal sealed class ControlForm : Form
{
    private static readonly Color Bg = Color.FromArgb(21, 23, 24), Panel = Color.FromArgb(32, 35, 37), Line = Color.FromArgb(58, 64, 72);
    private static readonly Color Fg = Color.FromArgb(230, 227, 222), Muted = Color.FromArgb(154, 162, 174), Accent = Color.FromArgb(240, 149, 46);
    private static readonly Color Good = Color.FromArgb(63, 185, 122), Warn = Color.FromArgb(229, 72, 77);

    private readonly HubClient _hub;
    private readonly OverlayForm _overlay;
    private readonly CancellationTokenSource _cts = new();
    private readonly System.Windows.Forms.Timer _poll = new() { Interval = 250 };
    private readonly NotifyIcon _tray = new();
    private bool _busy, _exiting, _hinted;
    private long _lastSeq = -1;
    private string _session = "";

    private readonly Label _hubDot = Dot(), _pageDot = Dot(), _gameDot = Dot(), _keyDot = Dot();
    private readonly Label _hubText = Txt(), _pageText = Txt(), _gameText = Txt(), _keyText = Txt();
    private readonly ComboBox _title = new() { DropDownStyle = ComboBoxStyle.DropDown, Width = 260 };
    private readonly CheckBox _overlayOn = new() { Text = "Show alerts over the game", AutoSize = true, ForeColor = Fg };
    private readonly ListView _buffs = new() { View = View.Details, FullRowSelect = true, HeaderStyle = ColumnHeaderStyle.Nonclickable, MultiSelect = false, Dock = DockStyle.Fill, BorderStyle = BorderStyle.None };
    private readonly Label _recText = new() { AutoSize = false, Dock = DockStyle.Fill, ForeColor = Fg, Font = new Font("Segoe UI", 10.5f, FontStyle.Bold), TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label _cfgText = new() { AutoSize = true, ForeColor = Muted };
    private readonly Label _count = new() { AutoSize = false, Dock = DockStyle.Fill, ForeColor = Accent, Font = new Font("Segoe UI", 20f, FontStyle.Bold), TextAlign = ContentAlignment.MiddleCenter };
    private readonly Button _record = Btn("Record selected", true), _stop = Btn("Stop"), _test = Btn("Test alert"), _openRec = Btn("Open recordings"), _openPage = Btn("Open Buff Watch page"), _refresh = Btn("↻");

    public ControlForm(HubClient hub, OverlayForm overlay)
    {
        _hub = hub; _overlay = overlay;
        Text = "BWatcher";
        Icon = MakeIcon();
        BackColor = Bg; ForeColor = Fg; Font = new Font("Segoe UI", 9.5f);
        MinimumSize = new Size(560, 520); Size = new Size(620, 640);
        StartPosition = FormStartPosition.CenterScreen;

        var root = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 5, Padding = new Padding(12), BackColor = Bg };
        root.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        root.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        root.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        root.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        root.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        // status lights
        var lights = new TableLayoutPanel { ColumnCount = 4, RowCount = 2, AutoSize = true, Dock = DockStyle.Top, BackColor = Panel, Padding = new Padding(8) };
        for (int i = 0; i < 4; i++) lights.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25));
        void Light(int col, string name, Label dot, Label text)
        {
            var f = new FlowLayoutPanel { AutoSize = true, WrapContents = false, Margin = new Padding(2) };
            f.Controls.Add(dot); f.Controls.Add(new Label { Text = name, AutoSize = true, ForeColor = Fg, Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), Margin = new Padding(0, 3, 0, 0) });
            lights.Controls.Add(f, col, 0); lights.Controls.Add(text, col, 1);
        }
        Light(0, "Hub", _hubDot, _hubText); Light(1, "Buff Watch page", _pageDot, _pageText); Light(2, "Game window", _gameDot, _gameText); Light(3, "Start key", _keyDot, _keyText);
        root.Controls.Add(lights);

        // game window and overlay
        var game = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Top, WrapContents = true, Padding = new Padding(0, 10, 0, 6) };
        game.Controls.Add(new Label { Text = "Game window title contains", AutoSize = true, ForeColor = Muted, Margin = new Padding(0, 7, 6, 0) });
        StyleInput(_title); game.Controls.Add(_title); game.Controls.Add(_refresh);
        _overlayOn.Margin = new Padding(12, 6, 6, 0); game.Controls.Add(_overlayOn); game.Controls.Add(_test);
        root.Controls.Add(game);

        // buffs, live from the page
        var mid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, BackColor = Panel, Padding = new Padding(1) };
        mid.RowStyles.Add(new RowStyle(SizeType.Percent, 100)); mid.RowStyles.Add(new RowStyle(SizeType.Absolute, 52));
        _buffs.BackColor = Panel; _buffs.ForeColor = Fg;
        _buffs.Columns.Add("Buff", 220); _buffs.Columns.Add("Status", 170); _buffs.Columns.Add("Recorded", 90);
        _buffs.OwnerDraw = true;
        _buffs.DrawColumnHeader += (_, e) => { using var b = new SolidBrush(Bg); e.Graphics.FillRectangle(b, e.Bounds); TextRenderer.DrawText(e.Graphics, e.Header!.Text, Font, e.Bounds, Muted, TextFormatFlags.VerticalCenter | TextFormatFlags.Left); };
        _buffs.DrawSubItem += (_, e) =>
        {
            var sel = e.Item!.Selected; using var b = new SolidBrush(sel ? Line : Panel); e.Graphics.FillRectangle(b, e.Bounds);
            var color = e.ColumnIndex == 1 ? (e.Item.Tag as string) switch { "on" => Good, "gone" => Warn, _ => Muted } : Fg;
            TextRenderer.DrawText(e.Graphics, e.SubItem!.Text, Font, Rectangle.Inflate(e.Bounds, -4, 0), color, TextFormatFlags.VerticalCenter | TextFormatFlags.Left | TextFormatFlags.EndEllipsis);
        };
        mid.Controls.Add(_buffs, 0, 0); mid.Controls.Add(_count, 0, 1);
        root.Controls.Add(mid);

        // recording
        var recBox = new TableLayoutPanel { Dock = DockStyle.Top, AutoSize = true, ColumnCount = 1, Padding = new Padding(0, 10, 0, 0) };
        _recText.Height = 30; recBox.Controls.Add(_recText); recBox.Controls.Add(_cfgText);
        var recBtns = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Top, WrapContents = true, Padding = new Padding(0, 6, 0, 0) };
        recBtns.Controls.AddRange(new Control[] { _record, _stop, _openRec });
        recBox.Controls.Add(recBtns);
        root.Controls.Add(recBox);

        var foot = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Top, Padding = new Padding(0, 8, 0, 0) };
        foot.Controls.Add(_openPage);
        foot.Controls.Add(new Label { Text = "Reads the screen through the page you share. Sends nothing to the game; only checks whether the start key is down.", AutoSize = true, MaximumSize = new Size(420, 0), ForeColor = Muted, Margin = new Padding(10, 4, 0, 0) });
        root.Controls.Add(foot);
        Controls.Add(root);

        // actions
        _title.Text = Program.TargetTitle;
        _title.TextChanged += (_, _) => { Program.TargetTitle = _title.Text.Trim(); Program.SaveSettings(); _overlay.ResetGame(); };
        _refresh.Click += (_, _) => FillTitles();
        _title.DropDown += (_, _) => FillTitles();
        _overlayOn.Checked = Program.OverlayOn;
        _overlayOn.CheckedChanged += (_, _) => { Program.OverlayOn = _overlayOn.Checked; Program.SaveSettings(); };
        _test.Click += async (_, _) => await _hub.PostJsonAsync("api/overlay/alert", new { text = "Recast Test" }, _cts.Token);
        _record.Click += async (_, _) =>
        {
            if (_buffs.SelectedItems.Count == 0) { MessageBox.Show(this, "Select a buff in the list first.", "BWatcher"); return; }
            await _hub.PostJsonAsync("api/buffwatch/command", new { cmd = "record", i = int.Parse(_buffs.SelectedItems[0].Name, System.Globalization.CultureInfo.InvariantCulture) }, _cts.Token);
        };
        _stop.Click += async (_, _) => await _hub.PostJsonAsync("api/buffwatch/command", new { cmd = "stop" }, _cts.Token);
        _openRec.Click += async (_, _) => await _hub.PostJsonAsync("api/buffwatch/open", new { session = _session }, _cts.Token);
        _openPage.Click += (_, _) => Process.Start(new ProcessStartInfo(Program.HubUrl + "hub/timers.html") { UseShellExecute = true });

        // tray
        _tray.Icon = Icon; _tray.Text = "BWatcher"; _tray.Visible = true;
        var menu = new ContextMenuStrip();
        menu.Items.Add("Show", null, (_, _) => ShowMe());
        menu.Items.Add("Open Buff Watch page", null, (_, _) => _openPage.PerformClick());
        menu.Items.Add("Test alert", null, (_, _) => _test.PerformClick());
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Exit", null, (_, _) => { _exiting = true; Close(); });
        _tray.ContextMenuStrip = menu;
        _tray.DoubleClick += (_, _) => ShowMe();

        _poll.Tick += async (_, _) => await PollAsync();
        _poll.Start();
        FillTitles();
    }

    private void ShowMe() { Show(); WindowState = FormWindowState.Normal; Activate(); }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!_exiting && e.CloseReason == CloseReason.UserClosing)
        {
            e.Cancel = true; Hide();
            if (!_hinted) { _tray.ShowBalloonTip(3000, "BWatcher", "Still running in the tray. Right-click the icon to exit.", ToolTipIcon.Info); _hinted = true; }
            return;
        }
        _poll.Stop(); _cts.Cancel(); _tray.Visible = false;
        _overlay.Close();
        base.OnFormClosing(e);
    }

    private void FillTitles()
    {
        var cur = _title.Text;
        _title.BeginUpdate(); _title.Items.Clear();
        foreach (var t in NativeMethods.WindowTitles()) if (t != Text) _title.Items.Add(t);
        _title.EndUpdate(); _title.Text = cur;
    }

    /// <summary>Four times a second: the page's state from the hub, drawn here. The page pushes every change within ~60 ms.</summary>
    private async Task PollAsync()
    {
        if (_busy) return; _busy = true;
        try
        {
            using var doc = await _hub.GetJsonAsync("api/buffwatch/state", _cts.Token);
            Set(_gameDot, _gameText, _overlay.GameFound, _overlay.GameFound ? "found" + (Program.OverlayOn ? ", overlay on" : ", overlay off") : $"no window with \"{Program.TargetTitle}\"");
            if (doc is null)
            {
                Set(_hubDot, _hubText, false, "not running (start the MSClassic tray)");
                Set(_pageDot, _pageText, false, "-"); Set(_keyDot, _keyText, false, "-");
                return;
            }
            var r = doc.RootElement;
            Set(_hubDot, _hubText, true, "127.0.0.1:8770");
            long age = r.TryGetProperty("age", out var a) && a.ValueKind == JsonValueKind.Number ? a.GetInt64() : long.MaxValue;
            bool page = age < 3000;
            bool sharing = page && r.TryGetProperty("sharing", out var sh) && sh.GetBoolean();
            Set(_pageDot, _pageText, sharing, !page ? "not open" : sharing ? "open, watching" : "open, not sharing the game");

            var cfg = r.TryGetProperty("cfg", out var c) && c.ValueKind == JsonValueKind.Object ? c : default;
            string key = cfg.ValueKind == JsonValueKind.Object && cfg.TryGetProperty("key", out var k) ? k.GetString() ?? "" : "";
            bool armed = r.TryGetProperty("arm", out var arm) && arm.TryGetProperty("armed", out var am) && am.GetBoolean();
            Set(_keyDot, _keyText, armed && _overlay.WatchedVk != 0, key.Length == 0 ? "none set" : armed ? (_overlay.WatchedVk != 0 ? $"{key}: watching" : $"{key}: unknown key") : $"{key}: idle");
            if (cfg.ValueKind == JsonValueKind.Object)
            {
                int secs = cfg.TryGetProperty("secs", out var s) ? s.GetInt32() : 0, every = cfg.TryGetProperty("every", out var ev) ? ev.GetInt32() : 0;
                _cfgText.Text = $"Start key {(key.Length > 0 ? key : "none (starts at once)")} · length {secs} s · picture every {every} ms (change these on the page)";
            }

            long seq = r.TryGetProperty("seq", out var q) ? q.GetInt64() : 0;
            if (seq == _lastSeq) return;
            _lastSeq = seq;

            // buffs
            if (r.TryGetProperty("buffs", out var buffs) && buffs.ValueKind == JsonValueKind.Array)
            {
                int sel = _buffs.SelectedItems.Count > 0 ? _buffs.SelectedItems[0].Index : -1;
                _buffs.BeginUpdate();
                while (_buffs.Items.Count > buffs.GetArrayLength()) _buffs.Items.RemoveAt(_buffs.Items.Count - 1);
                int n = 0;
                foreach (var b in buffs.EnumerateArray())
                {
                    var name = b.GetProperty("name").GetString() ?? "";
                    var status = b.GetProperty("status").GetString() ?? "";
                    var dur = b.TryGetProperty("duration", out var d) && d.GetInt32() > 0 ? d.GetInt32() + " s" : "-";
                    var it = n < _buffs.Items.Count ? _buffs.Items[n] : _buffs.Items.Add(new ListViewItem(new[] { "", "", "" }));
                    if (it.SubItems.Count < 3) { it.SubItems.Add(""); it.SubItems.Add(""); }
                    it.Text = name; it.SubItems[1].Text = status; it.SubItems[2].Text = dur;
                    it.Tag = b.GetProperty("cls").GetString(); it.Name = b.GetProperty("i").GetInt32().ToString(System.Globalization.CultureInfo.InvariantCulture);
                    n++;
                }
                if (sel >= 0 && sel < _buffs.Items.Count) _buffs.Items[sel].Selected = true;
                _buffs.EndUpdate(); _buffs.Invalidate();
            }
            _count.Text = r.TryGetProperty("count", out var cn) ? cn.GetString() : "";

            // recording
            if (r.TryGetProperty("rec", out var rec) && rec.ValueKind == JsonValueKind.Object)
            {
                var name = rec.GetProperty("name").GetString();
                bool isArmed = rec.GetProperty("armed").GetBoolean();
                _session = rec.TryGetProperty("session", out var se) ? se.GetString() ?? "" : "";
                _recText.ForeColor = isArmed ? Accent : Warn;
                _recText.Text = isArmed ? $"● {name}: armed, press {key} when you cast it" : $"● Recording {name}: {rec.GetProperty("secs").GetInt32()} s, {rec.GetProperty("frames").GetInt32()} pictures";
                _stop.Text = isArmed ? "Cancel" : "Stop"; _stop.Enabled = true; _record.Enabled = false;
            }
            else if (r.TryGetProperty("review", out var rv) && rv.ValueKind == JsonValueKind.Object)
            {
                _session = rv.TryGetProperty("session", out var se) ? se.GetString() ?? "" : "";
                _recText.ForeColor = Accent;
                _recText.Text = $"{rv.GetProperty("name").GetString()}: {rv.GetProperty("kept").GetInt32()} of {rv.GetProperty("frames").GetInt32()} pictures kept, waiting for review on the page";
                _stop.Enabled = false; _record.Enabled = sharing;
            }
            else
            {
                _recText.ForeColor = Muted; _recText.Text = sharing ? "Not recording. Select a buff and press Record." : "Not recording. Share the game window on the Buff Watch page first.";
                _stop.Enabled = false; _record.Enabled = sharing; _session = "";
            }
        }
        finally { _busy = false; }
    }

    private static void Set(Label dot, Label text, bool ok, string msg) { dot.ForeColor = ok ? Good : Warn; text.Text = msg; }
    private static Label Dot() => new() { Text = "●", AutoSize = true, Font = new Font("Segoe UI", 11f), Margin = new Padding(0, 0, 2, 0) };
    private static Label Txt() => new() { AutoSize = true, ForeColor = Muted, MaximumSize = new Size(140, 0), Margin = new Padding(4, 0, 4, 4) };
    private static Button Btn(string text, bool primary = false) => new()
    {
        Text = text, AutoSize = true, FlatStyle = FlatStyle.Flat, Margin = new Padding(0, 0, 8, 0), Padding = new Padding(6, 2, 6, 2),
        BackColor = primary ? Accent : Panel, ForeColor = primary ? Color.FromArgb(26, 18, 6) : Fg, Font = new Font("Segoe UI", 9.5f, primary ? FontStyle.Bold : FontStyle.Regular),
        FlatAppearance = { BorderColor = primary ? Accent : Line },
    };
    private static void StyleInput(ComboBox c) { c.BackColor = Panel; c.ForeColor = Fg; c.FlatStyle = FlatStyle.Flat; }

    /// <summary>A small stopwatch icon drawn in code, so no icon file is needed.</summary>
    private static Icon MakeIcon()
    {
        using var bmp = new Bitmap(32, 32);
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            using var pen = new Pen(Accent, 3f);
            g.DrawEllipse(pen, 4, 6, 24, 24);
            g.DrawLine(pen, 16, 18, 16, 11); g.DrawLine(pen, 16, 18, 21, 21);
            g.FillRectangle(new SolidBrush(Accent), 13, 1, 6, 4);
        }
        return Icon.FromHandle(bmp.GetHicon());
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { _poll.Dispose(); _tray.Dispose(); _cts.Dispose(); }
        base.Dispose(disposing);
    }
}
