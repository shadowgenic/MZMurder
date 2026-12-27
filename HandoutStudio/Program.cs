using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Reflection;
using System.Text;
using System.Text.Json;

namespace HandoutStudio;

internal sealed partial class Studio : Form
{
    [STAThread]
    static void Main(string[] args)
    {
        Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
        ApplicationConfiguration.Initialize();
        var studio = new Studio(IsMcp ? null : args.FirstOrDefault());
        if (IsMcp) studio.StartServer();
        Application.Run(studio);
    }
    static Stream Resource(string name) => Assembly.GetExecutingAssembly().GetManifestResourceStream(name)!;
    static string Read(string name) { using var sr = new StreamReader(Resource(name)); return sr.ReadToEnd(); }
    readonly WebView2 view = new() { Dock = DockStyle.Fill };
    readonly string? initial;
    readonly string? probe;
    readonly bool testing;
    readonly string home;
    readonly string testDir = Path.Combine(AppContext.BaseDirectory, "verification");
    ProjectStore? project;
    ProjectStore? probeImages;
    readonly Dictionary<string, Form> windows = new();
    bool canClose;
    Studio(string? arg)
    {
        testing = arg == "--self-test";
        initial = testing ? null : arg;
        if (testing) probe = Environment.GetCommandLineArgs().Skip(2).FirstOrDefault();
        home = testing ? Path.Combine(Path.GetTempPath(), "HandoutStudioTest-" + Guid.NewGuid().ToString("N")) : ProjectStore.Home;
        Text = "綴り  |  Handout Studio";
        Icon = new Icon(Resource("studio.ico"));
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(970, 660);
        ClientSize = new Size(1480, 900);
        if (IsMcp) { Opacity = 0; ShowInTaskbar = false; }
        else if (!testing) WindowState = FormWindowState.Maximized;
        Controls.Add(view);
        Shown += Start;
        FormClosing += (_, e) => {
            if (canClose || view.CoreWebView2 == null || testing) return;
            e.Cancel = true;
            if (IsMcp) { Hide(); foreach(var child in windows.Values) child.Hide(); return; }
            view.CoreWebView2.PostWebMessageAsJson("{\"close\":true}");
        };
    }

    async void Start(object? sender, EventArgs args)
    {
        try
        {
            Directory.CreateDirectory(home);
            if (testing) { Directory.CreateDirectory(testDir); VerifyStore(home); }
            var env = await CoreWebView2Environment.CreateAsync(null, testing ? Path.Combine(home, "WebView") : Path.Combine(AppContext.BaseDirectory, "HandoutStudio.WebView2"));
            await view.EnsureCoreWebView2Async(env);
            var core = view.CoreWebView2;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = true;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            if (IsMcp) core.ProcessFailed += (_,e) => {
                if (e.ProcessFailedKind is CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.BrowserProcessExited)
                { Console.Error.WriteLine("WebView2 exited"); canClose=true; Close(); }
            };
            core.NewWindowRequested += (_,e) => OpenEditorWindow(env,e);
            bool started = false;
            core.NavigationStarting += (_,e) => { e.Cancel = started; started = true; };
            core.WebMessageReceived += (_,e) => {
                var msg = e.WebMessageAsJson;
                BeginInvoke(new Action(() => Respond(msg)));
            };
            var page = Read("index.html").Replace("/*css*/", Read("style.css"));
            var scripts = new List<string> { "model.js", "preview.js", "studio.js", "pdf.js", "surface.js", "workspace.js", "boardThemes.js", "design.js", "themeMaker.js", "proof.js", "panels.js", "menus.js", "timeline.js" };
            if (testing) scripts.Add("verify.js");
            if (IsMcp) scripts.Add("mcp.js");
            var js = string.Join("\n", scripts.Select(Read));
            js = js.Replace("/*renderer*/", Read("ContentRenderer.js"));
            core.NavigateToString(page.Replace("/*scripts*/", js));
        }
        catch (Exception ex)
        {
            if (testing) File.WriteAllText(Path.Combine(testDir, "failure.txt"), ex.ToString());
            else if (IsMcp) Console.Error.WriteLine(ex.Message);
            else MessageBox.Show(ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            canClose = true;
            Environment.ExitCode = 1;
            Close();
        }
    }

    async void OpenEditorWindow(CoreWebView2Environment env, CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true;
        if (e.Uri != "about:blank" || !System.Text.RegularExpressions.Regex.IsMatch(e.Name, @"^Studio[0-9]+$") || windows.ContainsKey(e.Name)) return;
        using var deferral = e.GetDeferral();
        var key = e.Name;
        var child = new Form { Icon = Icon, Text = "綴り", MinimumSize = new Size(520,420), ClientSize = new Size(1000,780) };
        var web = new WebView2 { Dock = DockStyle.Fill };
        child.Controls.Add(web);
        windows.Add(key, child);
        child.FormClosed += (_,_) => {
            windows.Remove(key);
            if (!IsDisposed && !canClose && !view.IsDisposed)
                view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { closed = key }));
        };
        try
        {
            if (IsMcp && !Visible) { child.ShowInTaskbar=false;child.Opacity=0; }
            child.Show();
            await web.EnsureCoreWebView2Async(env);
            var core = web.CoreWebView2;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.NewWindowRequested += (_,args) => args.Handled = true;
            core.NavigationStarting += (_,args) => args.Cancel = args.Uri != "about:blank";
            core.WindowCloseRequested += (_,_) => child.Close();
            core.DocumentTitleChanged += (_,_) => child.Text = core.DocumentTitle;
            e.NewWindow = core;
            if(IsMcp && !Visible) child.Hide();
            BeginInvoke(new Action(() => view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { ready = key }))));
        }
        catch { windows.Remove(key); child.Dispose(); }
    }
    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        canClose = true;
        foreach (var child in windows.Values.ToArray()) child.Close();
        base.OnFormClosed(e);
    }
    ProjectStore Current => project ?? throw new InvalidOperationException("プロジェクトを開いてください。");
    string Recent => Path.Combine(home, "recent.txt");
    object Open(string path)
    {
        var candidate = new ProjectStore(path, testing ? Path.Combine(home, "Projects") : home);
        var data = candidate.Load();
        candidate.Register();
        File.WriteAllText(Recent, candidate.Root);
        project = candidate;
        Text = $"{Path.GetFileName(project.Root)}   —   綴り  |  Handout Studio";
        return data;
    }
    string? pdfFolder;
    readonly Dictionary<string, (long size, DateTime time)?> pdfTargets = new(StringComparer.OrdinalIgnoreCase);

    static (long, DateTime)? PdfVersion(string path)
    {
        var info = new FileInfo(path);
        return info.Exists ? (info.Length, info.LastWriteTimeUtc) : null;
    }
    object? ChoosePdfFolder(JsonElement names, string? specified = null)
    {
        pdfTargets.Clear();
        if (specified != null) pdfFolder = Directory.CreateDirectory(LocalPath(specified)).FullName;
        else if (testing)
            pdfFolder = Directory.CreateDirectory(Path.Combine(home, "batch")).FullName;
        else
        {
            using var chooser = new FolderBrowserDialog { Description = "PDF の出力先を選択", UseDescriptionForTitle = true };
            if (pdfFolder != null) chooser.InitialDirectory = pdfFolder;
            if (chooser.ShowDialog(this) != DialogResult.OK) return null;
            pdfFolder = chooser.SelectedPath;
        }
        foreach (var n in names.EnumerateArray())
        {
            var name = ProjectStore.Leaf(n.GetString()!);
            if (!name.EndsWith(".pdf",StringComparison.OrdinalIgnoreCase) || name.Length <= 4 ||
                !pdfTargets.TryAdd(name, PdfVersion(Path.Combine(pdfFolder, name))))
                throw new InvalidDataException("PDF の名前が重複または無効です。 " + name);
        }
        return new { folder = pdfFolder, existing = pdfTargets.Where(t => t.Value.HasValue).Select(t => t.Key).ToArray() };
    }
    async Task WritePdf(string path, (long, DateTime)? previous)
    {
        var settings = view.CoreWebView2.Environment.CreatePrintSettings();
        settings.ShouldPrintHeaderAndFooter = false;
        settings.ShouldPrintBackgrounds = true;
        settings.PageWidth = 210 / 25.4;
        settings.PageHeight = 297 / 25.4;
        settings.MarginTop = settings.MarginBottom = settings.MarginLeft = settings.MarginRight = 0;
        var tmp = Path.Combine(Path.GetDirectoryName(path)!, Guid.NewGuid().ToString("N") + ".pdf");
        try
        {
            if (!await view.CoreWebView2.PrintToPdfAsync(tmp, settings))
                throw new IOException("PDF を保存できませんでした。");
            if (PdfVersion(path) != previous) throw new IOException("出力先のファイルが変更されたため上書きを中止しました。");
            File.Move(tmp, path, previous.HasValue);
        }
        finally { if (File.Exists(tmp)) File.Delete(tmp); }
    }

    async void Respond(string message)
    {
        using var json = JsonDocument.Parse(message);
        var req = json.RootElement;
        if (IsMcp && ReceiveRpc(req)) return;
        int seq = req.GetProperty("seq").GetInt32();
        string Get(string field) => req.GetProperty(field).GetString()!;
        object? result = null;
        string? error = null;
        try
        {
            switch (Get("op"))
            {
                case "start":
                    result = new { recent = File.Exists(Recent) ? File.ReadAllText(Recent) : "", initial = initial != null, testing, mcp = IsMcp };
                    break;
                case "mcpOpen" when IsMcp:
                    var root = LocalPath(Get("path"));
                    if (req.GetProperty("create").GetBoolean()) Directory.CreateDirectory(root);
                    result = Open(root);
                    break;
                case "mcpImage" when IsMcp:
                    result = Current.ImportImage(LocalPath(Get("path"), ".png"));
                    break;
                case "mcpPdf" when IsMcp:
                    result = ChoosePdfFolder(req.GetProperty("names"), Get("path"));
                    break;
                case "mcpView" when IsMcp:
                    if (req.GetProperty("visible").GetBoolean()) { Opacity = 1; ShowInTaskbar = true; Show(); Activate(); }
                    else Hide();
                    foreach (var child in windows.Values) { child.Opacity=1; child.ShowInTaskbar=true; child.Visible = Visible; }
                    break;
                case "mcpCapture" when IsMcp:
                    var key=Get("key");
                    var surface = key=="" ? view : (WebView2)windows[key].Controls[0];
                    using (var stream = new MemoryStream())
                    {
                        await surface.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, stream);
                        result=Convert.ToBase64String(stream.ToArray());
                    }
                    break;
                case "mcpCheck" when IsMcp: Current.CheckState(); break;
                case "mcpExport" when IsMcp:
                    var authorTarget = LocalPath(Get("path"), ".json");
                    var rel = Path.GetRelativePath(Current.Root,authorTarget);
                    if (!Path.IsPathRooted(rel) && !rel.StartsWith(".."+Path.DirectorySeparatorChar)) throw new IOException("ゲームの外に保存してください。");
                    using (var output = new StreamWriter(new FileStream(authorTarget,FileMode.CreateNew,FileAccess.Write),new UTF8Encoding(false)))
                        output.Write(Get("text"));
                    break;
                case "mcpImport" when IsMcp:
                    result = File.ReadAllText(LocalPath(Get("path"), ".json"));
                    break;
                case "initial" when initial != null: result = Open(File.Exists(initial) ? Path.GetDirectoryName(Path.GetFullPath(initial))! : initial); break;
                case "recent": result = Open(File.ReadAllText(Recent)); break;
                case "open":
                    using (var dlg = new FolderBrowserDialog { Description = "制作フォルダーを選択（新規は空フォルダー、既存はゲーム本体または html）", UseDescriptionForTitle = true })
                        if (dlg.ShowDialog(this) == DialogResult.OK) result = Open(dlg.SelectedPath);
                    break;
                case "copy":
                    if (Get("text").Length > 0) Clipboard.SetText(Get("text"));
                    break;
                case "paste": result = Clipboard.GetText(); break;
                case "folder":
                    var folder = Get("kind") switch {
                        "author" => Current.Private,
                        "game" => Current.Root,
                        "html" => Path.Combine(Current.Root,"html"),
                        "projects" => home,
                        "pdf" when pdfFolder != null => pdfFolder,
                        _ => throw new InvalidDataException()
                    };
                    if (!Directory.Exists(folder)) folder = Current.Root;
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(folder) {UseShellExecute=true});
                    break;
                case "state": Current.State(Get("text")); break;
                case "save": Current.Save(Get("name"), Get("text")); break;
                case "focusWindow":
                    var target = windows.GetValueOrDefault(Get("key")) ?? this;
                    if (target.WindowState == FormWindowState.Minimized) target.WindowState = FormWindowState.Normal;
                    target.Activate();
                    break;
                case "closeWindow": windows.GetValueOrDefault(Get("key"))?.Close(); break;
                case "rename": Current.Rename(Get("name"), Get("to"), req.GetProperty("saved").GetBoolean(), Get("text")); break;
                case "history": result = Current.History(Get("name")); break;
                case "revision": result = Current.Revision(Get("name"), Get("rev")); break;
                case "image": result = (probeImages ?? Current).ImageData(Get("name"), Get("folder")); break;
                case "import":
                    using (var file = new OpenFileDialog { Filter = "PNG 画像|*.png" })
                        if (file.ShowDialog(this) == DialogResult.OK) result = Current.ImportImage(file.FileName);
                    break;
                case "choosePdfFolder":
                    result = ChoosePdfFolder(req.GetProperty("names"));
                    break;
                case "batchPdf":
                    var name = Get("name");
                    if (pdfFolder == null || !pdfTargets.Remove(name, out var old) ||
                        old.HasValue && !req.GetProperty("overwrite").GetBoolean())
                        throw new IOException("出力先と上書きの指定を確認してください。");
                    await WritePdf(Path.Combine(pdfFolder, name), old);
                    result = true;
                    break;
                case "pdf":
                    using (var file = new SaveFileDialog { Filter = "PDF|*.pdf", FileName = ProjectStore.Leaf(Get("name")) })
                    {
                        if (!testing && file.ShowDialog(this) != DialogResult.OK) break;
                        var pdf = testing ? Path.Combine(testDir, "handout.pdf") : file.FileName;
                        await WritePdf(pdf, PdfVersion(pdf));
                        result = true;
                    }
                    break;
                case "exportNotes":
                    using (var file = new SaveFileDialog { Filter = "作者専用データ|*.json", FileName = "作者用-配布禁止.json" })
                        if (file.ShowDialog(this) == DialogResult.OK)
                        {
                            if (Path.GetRelativePath(Current.Root, file.FileName).Split(Path.DirectorySeparatorChar)[0] != ".." &&
                                !Path.IsPathRooted(Path.GetRelativePath(Current.Root, file.FileName))) throw new IOException("ゲームの配布フォルダーの外を指定してください。");
                            File.WriteAllText(file.FileName, Get("text"));
                            result = true;
                        }
                    break;
                case "importNotes":
                    using (var file = new OpenFileDialog { Filter = "作者専用データ|*.json" })
                        if (file.ShowDialog(this) == DialogResult.OK) result = File.ReadAllText(file.FileName);
                    break;
                case "close": canClose = true; Close(); return;
                case "pdfCheck" when testing:
                    var batch = Path.Combine(home, "batch");
                    var book = ProjectStore.Leaf(Get("name"));
                    var paths = Directory.GetFiles(batch, "*.pdf");
                    // Check the actual page dictionaries in WebView2's PDF output.
                    result = paths.Length == 8 && !File.Exists(Path.Combine(batch,"missing.pdf")) &&
                        paths.All(path => {
                            var pdf = Encoding.Latin1.GetString(File.ReadAllBytes(path));
                            var count = Path.GetFileName(path) == book ? 6 : 1;
                            return pdf.StartsWith("%PDF-") &&
                                System.Text.RegularExpressions.Regex.Matches(pdf, @"/Type\s*/Page\b").Count == count &&
                                System.Text.RegularExpressions.Regex.Matches(pdf, @"/Subtype\s*/Image\b").Count >= count;
                        });
                    break;
                case "probe" when testing: 
                    if (probe != null) { probeImages = new ProjectStore(probe, home); result = probeImages.Load(); }
                    break;
                case "fixture" when testing: result = Open(Path.Combine(home, "fixture")); break;
                case "gallery" when testing:
                    File.WriteAllBytes(Path.Combine(testDir,"HandoutThemes.png"), Convert.FromBase64String(Get("png")));
                    break;
                case "capture" when testing:
                    using (var s = File.Create(Path.Combine(testDir, ProjectStore.Leaf(Get("name"))+".png")))
                        await (req.TryGetProperty("key",out var childKey) ? (WebView2)windows[childKey.GetString()!].Controls[0] : view).CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, s);
                    break;
                case "done" when testing:
                    File.WriteAllText(Path.Combine(testDir, "result.txt"), Get("text"));
                    Environment.ExitCode = Get("text").StartsWith("OK") ? 0 : 1;
                    Close(); return;
                default: throw new InvalidOperationException();
            }
        }
        catch (Exception ex) { error = ex.Message; }
        if (!IsDisposed) view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new {seq, result, error}));
    }
    static void VerifyStore(string root)
    {
        string folder = Path.Combine(root, "fixture");
        var html = Directory.CreateDirectory(Path.Combine(folder, "html")).FullName;
        string path = Path.Combine(html, "HO-1-1.htm");
        var original = "<div>探偵は午後八時に到着。</div>";
        File.WriteAllText(path, original, Encoding.GetEncoding(932));
        var p = new ProjectStore(folder, Path.Combine(root,"Projects"));
        p.Register();
        p.Load();
        p.Save("HO-1-1.htm", "<h1>探偵</h1><div>午後8時、到着。</div>");
        if (p.Revision("HO-1-1.htm", p.History("HO-1-1.htm").Single()) != original) throw new Exception("history");
        File.WriteAllText(path, "<div>外部編集</div>");
        try { p.Save("HO-1-1.htm", "test"); throw new Exception("conflict"); } catch(IOException) {}
        try { p.Rename("HO-1-1.htm", "Other.htm", true, "{}"); throw new Exception("rename conflict"); } catch(IOException) {}
        try { p.Save("../out.htm", "test"); throw new Exception("path"); } catch(InvalidDataException) {}
        File.WriteAllText(path, original, Encoding.GetEncoding(932));
        var js = Directory.CreateDirectory(Path.Combine(folder, "js")).FullName;
        var data = Directory.CreateDirectory(Path.Combine(folder, "data")).FullName;
        File.WriteAllText(Path.Combine(data, "System.json"), """{"advanced":{"screenHeight":2160,"uiAreaHeight":1080}}""");
        File.WriteAllText(Path.Combine(js, "plugins.js"), "var $plugins = [{\"name\":\"FixScreenSize\",\"status\":true,\"parameters\":{\"RenderMode\":\"auto\",\"HiDPIScale\":\"3\"}},{\"name\":\"ContentRenderer\",\"status\":true,\"parameters\":{\"DefaultFontSize\":\"20\"}}];");
        using var pic = new Bitmap(90, 45);
        pic.Save(Path.Combine(folder,"test.png"), System.Drawing.Imaging.ImageFormat.Png);
        p.ImportImage(Path.Combine(folder,"test.png"));
        var high = Directory.CreateDirectory(Path.Combine(folder, "imgHiDPI", "html")).FullName;
        using var big = new Bitmap(180,90);
        big.Save(Path.Combine(high, "test.png"), System.Drawing.Imaging.ImageFormat.Png);
        big.Save(Path.Combine(high, "only.png"), System.Drawing.Imaging.ImageFormat.Png);
    }
}
