using Microsoft.UI.Xaml;

namespace MscTray;

public partial class App : Application
{
    TrayHost? host; Mutex? single; Window? anchor;
    public App() { InitializeComponent(); UnhandledException += (_, e) => { try { var d = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MSClassicTrayErrors"); Directory.CreateDirectory(d); File.AppendAllText(Path.Combine(d, "errors.log"), DateTime.Now + " " + e.Exception + Environment.NewLine); } catch { } e.Handled = true; }; }

    protected override void OnLaunched(LaunchActivatedEventArgs args)
    {
        var argv = Environment.GetCommandLineArgs();
        var suite = argv.SkipWhile(a => a != "--suite").Skip(1).FirstOrDefault() ?? "msclassic";
        single = new Mutex(true, $"Local\\MSClassicTrayWinUI.{suite}", out var created);
        if (!created) { Exit(); return; }                        // already running: one icon per suite
        var cfg = TrayConfig.Load(suite);
        // WinUI needs a window to live in; this one is never shown (Windows 11 Mica shows on the menu itself)
        anchor = new Window { Title = $"{cfg.Label} tray" };
        host = new TrayHost(cfg);
    }
}
