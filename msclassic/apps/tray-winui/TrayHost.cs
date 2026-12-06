using H.NotifyIcon;
using H.NotifyIcon.Core;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.Win32;
using System.Diagnostics;
using Windows.UI.ViewManagement;

namespace MscTray;

/// <summary>The tray icon and its menu. The menu is a WinUI MenuFlyout, so it follows the Windows theme, accent and rounded corners by itself.</summary>
public sealed class TrayHost : IDisposable
{
    readonly TrayConfig cfg; readonly List<ServerRunner> runners = new(); readonly TaskbarIcon icon; readonly UISettings ui = new();
    readonly string logDir; readonly DispatcherQueueWrapper ui2;
    sealed record DispatcherQueueWrapper(Microsoft.UI.Dispatching.DispatcherQueue Q);

    public TrayHost(TrayConfig cfg)
    {
        this.cfg = cfg;
        logDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), $"{cfg.Label}Tray", "logs");
        ui2 = new DispatcherQueueWrapper(Microsoft.UI.Dispatching.DispatcherQueue.GetForCurrentThread());
        foreach (var s in cfg.Servers) { var r = new ServerRunner(s, cfg.Root, logDir); r.Changed += () => ui2.Q.TryEnqueue(Refresh); runners.Add(r); }
        icon = new TaskbarIcon { ToolTipText = cfg.Label, MenuActivation = PopupActivationMode.LeftOrRightClick, NoLeftClickDelay = true };
        var ico = Path.Combine(AppContext.BaseDirectory, "Assets", cfg.Suite == "personal" ? "personal.ico" : "msclassic.ico");
        if (File.Exists(ico)) icon.Icon = new System.Drawing.Icon(ico);
        icon.ContextFlyout = BuildMenu();
        icon.ForceCreate();
        ui.ColorValuesChanged += (_, _) => ui2.Q.TryEnqueue(Refresh);    // theme or accent colour changed in Windows: rebuild
        Refresh();
        foreach (var r in runners) _ = Task.Run(() => { if (!r.Running) r.Start(); });
    }

    MenuFlyout BuildMenu()
    {
        var m = new MenuFlyout();
        m.Items.Add(new MenuFlyoutItem { Text = $"{cfg.Label} apps", IsEnabled = false });
        m.Items.Add(new MenuFlyoutSeparator());
        foreach (var r in runners)
        {
            var t = new ToggleMenuFlyoutItem { Text = $"{r.Name}  ·  port {r.Port}", IsChecked = r.Running, Tag = r };
            t.Click += (_, _) => { var rr = (ServerRunner)t.Tag; _ = Task.Run(() => { if (rr.Running) rr.Stop(); else rr.Start(); }); };
            m.Items.Add(t);
        }
        m.Items.Add(new MenuFlyoutSeparator());
        foreach (var r in runners.Where(x => x.OpenUrl != null)) { var i = new MenuFlyoutItem { Text = $"Open {r.Name}", Icon = new SymbolIcon(Symbol.World) }; var u = r.OpenUrl!; i.Click += (_, _) => Open(u); m.Items.Add(i); }
        foreach (var p in cfg.Pages) { var i = new MenuFlyoutItem { Text = $"Open {p.Name}", Icon = new SymbolIcon(Symbol.World) }; var u = p.Url; i.Click += (_, _) => Open(u); m.Items.Add(i); }
        m.Items.Add(new MenuFlyoutSeparator());
        var all = new MenuFlyoutItem { Text = "Start all", Icon = new SymbolIcon(Symbol.Play) }; all.Click += (_, _) => _ = Task.Run(() => runners.ForEach(r => { if (!r.Running) r.Start(); })); m.Items.Add(all);
        var none = new MenuFlyoutItem { Text = "Stop all", Icon = new SymbolIcon(Symbol.Stop) }; none.Click += (_, _) => _ = Task.Run(() => runners.ForEach(r => r.Stop())); m.Items.Add(none);
        var auto = new ToggleMenuFlyoutItem { Text = "Start with Windows", IsChecked = AutoStart }; auto.Click += (_, _) => AutoStart = auto.IsChecked; m.Items.Add(auto);
        var logs = new MenuFlyoutItem { Text = "Open logs folder", Icon = new SymbolIcon(Symbol.Folder) }; logs.Click += (_, _) => { Directory.CreateDirectory(logDir); Open(logDir); }; m.Items.Add(logs);
        m.Items.Add(new MenuFlyoutSeparator());
        var quit = new MenuFlyoutItem { Text = "Quit", Icon = new SymbolIcon(Symbol.Cancel) }; quit.Click += (_, _) => { Dispose(); Application.Current.Exit(); }; m.Items.Add(quit);
        return m;
    }

    void Refresh()
    {
        var running = runners.Count(r => r.Running);
        icon.ToolTipText = $"{cfg.Label}: {running} of {runners.Count} running";
        icon.ContextFlyout = BuildMenu();
        var err = runners.FirstOrDefault(r => r.LastError != null);
        if (err != null) icon.ToolTipText += $"\n{err.Name}: {err.LastError}";
    }

    static void Open(string target) { try { Process.Start(new ProcessStartInfo(target) { UseShellExecute = true }); } catch { /* no default handler */ } }

    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    string RunName => $"{cfg.Label}Tray";
    bool AutoStart
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(RunKey); return k?.GetValue(RunName) != null; }
        set { using var k = Registry.CurrentUser.OpenSubKey(RunKey, true)!; if (value) k.SetValue(RunName, $"\"{Environment.ProcessPath}\" --suite {cfg.Suite}"); else k.DeleteValue(RunName, false); }
    }

    public void Dispose() { foreach (var r in runners) r.Dispose(); icon.Dispose(); }
}
