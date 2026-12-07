using BWatcher.Services;
using BWatcher.ViewModels;
using H.NotifyIcon;
using Microsoft.UI;
using Microsoft.UI.Windowing;
using Microsoft.UI.Xaml.Media;
using WinRT.Interop;

namespace BWatcher;

public sealed partial class MainWindow : Window
{
    public MainViewModel Vm { get; }
    private readonly IntPtr _hwnd;
    private readonly KeyWatcher _keys;
    private readonly TaskbarIcon _tray;
    private bool _exiting;

    public MainWindow(MainViewModel vm)
    {
        Vm = vm;
        InitializeComponent();
        _hwnd = WindowNative.GetWindowHandle(this);

        ExtendsContentIntoTitleBar = true;
        SetTitleBar(TitleBar);
        AppWindow.SetIcon(Path.Combine(AppContext.BaseDirectory, "Assets", "bwatcher.ico"));
        if (AppWindow.Presenter is OverlappedPresenter p) { p.PreferredMinimumWidth = 640; p.PreferredMinimumHeight = 560; }

        // the start key: Raw Input to this window, also while the game has focus
        _keys = new KeyWatcher(_hwnd);
        _keys.Pressed += () => DispatcherQueue.TryEnqueue(Vm.OnStartKey);
        Vm.Keys = _keys;

        // tray icon with a native menu at the pointer
        var menu = new Cmd(ShowMenu);
        _tray = new TaskbarIcon { ToolTipText = "BWatcher", NoLeftClickDelay = true, LeftClickCommand = new Cmd(ShowWindow), RightClickCommand = menu };
        var ico = Path.Combine(AppContext.BaseDirectory, "Assets", "bwatcher.ico");
        if (File.Exists(ico)) _tray.Icon = new System.Drawing.Icon(ico);
        _tray.ForceCreate();

        AppWindow.Closing += (_, e) =>
        {
            if (!_exiting && Vm.CloseToTray) { e.Cancel = true; AppWindow.Hide(); }
        };
        Closed += (_, _) => { _keys.Dispose(); _tray.Dispose(); };
        SizeChanged += (_, e) => Relayout(e.Size.Width);
        Vm.LookChanged += ApplyLook;
        Root.Loaded += (_, _) => ApplyLook();
        bool sized = false;
        Activated += (_, _) =>
        {
            if (sized) return; sized = true;
            double scale = (Content as FrameworkElement)?.XamlRoot?.RasterizationScale ?? 1.0;
            AppWindow.Resize(new Windows.Graphics.SizeInt32((int)(1000 * scale), (int)(860 * scale)));
            Relayout(1000);
        };
    }

    /// <summary>Status cards: four across on a wide window, two by two on a narrow one.</summary>
    private void Relayout(double width)
    {
        bool narrow = width < 860;
        StatusGrid.ColumnDefinitions.Clear(); StatusGrid.RowDefinitions.Clear();
        int cols = narrow ? 2 : 4;
        for (int c = 0; c < cols; c++) StatusGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        for (int r = 0; r < 4 / cols; r++) StatusGrid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
        for (int k = 0; k < StatusGrid.Children.Count; k++)
        {
            var el = (FrameworkElement)StatusGrid.Children[k];
            Grid.SetColumn(el, k % cols); Grid.SetRow(el, k / cols);
        }
    }

    /// <summary>Theme (Windows / light / dark, also for the caption buttons) and the content size.</summary>
    private void ApplyLook()
    {
        Root.RequestedTheme = Vm.Theme switch { 1 => ElementTheme.Light, 2 => ElementTheme.Dark, _ => ElementTheme.Default };
        bool dark = Root.ActualTheme == ElementTheme.Dark;
        var tb = AppWindow.TitleBar;
        tb.ButtonBackgroundColor = Colors.Transparent; tb.ButtonInactiveBackgroundColor = Colors.Transparent;
        tb.ButtonForegroundColor = dark ? Colors.White : Colors.Black;
        tb.ButtonHoverBackgroundColor = dark ? Windows.UI.Color.FromArgb(24, 255, 255, 255) : Windows.UI.Color.FromArgb(24, 0, 0, 0);
        Scroller.ChangeView(null, null, (float)Vm.ZoomFactor, true);
    }

    public void ShowWindow()
    {
        AppWindow.Show();
        if (AppWindow.Presenter is OverlappedPresenter p && p.State == OverlappedPresenterState.Minimized) p.Restore();
        Win32.SetForegroundWindow(_hwnd);
    }

    public void ExitApp() { _exiting = true; Close(); Application.Current.Exit(); }

    private void ShowMenu()
    {
        var items = new (string Text, Action Run)[]
        {
            ("Show BWatcher", ShowWindow),
            ("Open Buff Watch page", () => Vm.OpenPageCommand.Execute(null)),
            ("Test alert", () => Vm.TestAlertCommand.Execute(null)),
            ("Open recordings", () => Vm.OpenRecordingsCommand.Execute(null)),
            ("Report bug", () => System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://github.com/or1n/or1ns-web-hub/issues/new?labels=bug&title=BWatcher%3A%20") { UseShellExecute = true })),
            ("", () => { }),
            ("Exit", ExitApp),
        };
        var m = Win32.CreatePopupMenu();
        for (int i = 0; i < items.Length; i++) Win32.AppendMenuW(m, items[i].Text.Length == 0 ? 0x800u : 0u, (UIntPtr)(i + 1), items[i].Text.Length == 0 ? null : items[i].Text);
        Win32.GetCursorPos(out var pt);
        Win32.SetForegroundWindow(_hwnd);
        int chosen = Win32.TrackPopupMenuEx(m, 0x2 | 0x100 | 0x80 | 0x20, pt.X, pt.Y, _hwnd, IntPtr.Zero);
        Win32.PostMessageW(_hwnd, 0, 0, 0);
        Win32.DestroyMenu(m);
        if (chosen > 0) items[chosen - 1].Run();
    }

    // ---- game window picker: suggests the titles of open windows ----
    private void TitleBox_GotFocus(object sender, RoutedEventArgs e) => Suggest("");
    private void TitleBox_TextChanged(AutoSuggestBox sender, AutoSuggestBoxTextChangedEventArgs args)
    {
        if (args.Reason == AutoSuggestionBoxTextChangeReason.UserInput) Suggest(sender.Text);
    }
    private void TitleBox_QuerySubmitted(AutoSuggestBox sender, AutoSuggestBoxQuerySubmittedEventArgs args)
    {
        if (args.ChosenSuggestion is string s) Vm.WindowTitle = s;
        else Suggest("");
    }
    private void Suggest(string filter)
    {
        var own = Title;
        TitleBox.ItemsSource = Win32.WindowTitles().Where(t => t != own && (filter.Length == 0 || t.Contains(filter, StringComparison.OrdinalIgnoreCase))).Take(30).ToList();
    }

    // ---- small helpers used by x:Bind ----
    private static readonly SolidColorBrush Good = new(Windows.UI.Color.FromArgb(255, 63, 185, 122));
    private static readonly SolidColorBrush Bad = new(Windows.UI.Color.FromArgb(255, 229, 72, 77));
    private static readonly SolidColorBrush Idle = new(Windows.UI.Color.FromArgb(255, 138, 143, 152));
    public static Brush Light(bool ok) => ok ? Good : Bad;
    public static Brush ToneBrush(string tone) => tone switch { "on" => Good, "gone" => Bad, _ => Idle };
    public static Visibility Show(bool on) => on ? Visibility.Visible : Visibility.Collapsed;

    private sealed class Cmd(Action run) : System.Windows.Input.ICommand
    {
        public event EventHandler? CanExecuteChanged { add { } remove { } }
        public bool CanExecute(object? parameter) => true;
        public void Execute(object? parameter) => run();
    }
}
