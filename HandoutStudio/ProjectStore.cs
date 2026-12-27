using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Security.Cryptography;

namespace HandoutStudio;

internal sealed class ProjectStore
{
    public static readonly string Home = Path.Combine(AppContext.BaseDirectory, "Projects");
    static readonly UTF8Encoding Utf8 = new(false, true);
    readonly Dictionary<string, string> versions = new(StringComparer.OrdinalIgnoreCase);
    public string Root { get; }
    public string Private { get; }
    public string Pictures => Path.Combine(Root, "img", "html");
    string Html => Path.Combine(Root, "html");
    const string Csv = "ruby_dict.csv";
    public ProjectStore(string folder, string? home = null)
    {
        var dir = new DirectoryInfo(folder);
        if (dir.Name.Equals("html", StringComparison.OrdinalIgnoreCase) && dir.Parent != null) dir = dir.Parent;
        Root = dir.FullName;
        if (!dir.Exists) throw new DirectoryNotFoundException(Root);
        var projects = home ?? Home;
        var name = dir.Name == dir.Root.Name ? "Drive-" + Root[0] : dir.Name;
        Private = Path.Combine(projects, Leaf(name));
        for (int n = 2; Directory.Exists(Private) || File.Exists(Private); n++)
        {
            var known = Optional(Path.Combine(Private, "project.txt")).Trim();
            if (known.Equals(Root, StringComparison.OrdinalIgnoreCase)) break;
            Private = Path.Combine(projects, name + " (" + n + ")");
        }
    }
    static string Hash(byte[] data) => Convert.ToHexString(SHA256.HashData(data));
    public static string Leaf(string name)
    {
        if (name.Length == 0 || name.Trim() != name || name.EndsWith('.') || name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
            Regex.IsMatch(name, @"^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)", RegexOptions.IgnoreCase))
            throw new InvalidDataException($"ファイル名を確認してください。 {name}");
        return name;
    }
    string Target(string name) => name == Csv ? Path.Combine(Root, "data", Csv)
        : name.EndsWith(".htm", StringComparison.OrdinalIgnoreCase) ? Path.Combine(Html, Leaf(name)) : throw new InvalidDataException(name);
    static (string text, string encoding) Decode(byte[] data)
    {
        try { return (Utf8.GetString(data).TrimStart('\uFEFF'), "UTF-8"); }
        catch (DecoderFallbackException)
        {
            return (Encoding.GetEncoding(932, EncoderFallback.ExceptionFallback, DecoderFallback.ExceptionFallback).GetString(data), "Shift_JIS");
        }
    }
    object Read(string name)
    {
        var path = Target(name);
        var data = File.ReadAllBytes(path);
        versions[name] = Hash(data);
        var (text, encoding) = Decode(data);
        return new { name, text, encoding };
    }
    static string[] Files(string dir, string ext) => Directory.Exists(dir)
        ? Directory.EnumerateFiles(dir).Where(p => Path.GetExtension(p).Equals(ext, StringComparison.OrdinalIgnoreCase))
            .Select(p => Path.GetFileName(p)!).Order(StringComparer.OrdinalIgnoreCase).ToArray() : [];
    string Optional(string path) => File.Exists(path) ? File.ReadAllText(path) : "";
    string? loadedState;
    public object Load()
    {
        var plugins = Optional(Path.Combine(Root, "js", "plugins.js"));
        var designSupport = Optional(Path.Combine(Root, "js", "plugins", "ContentRenderer.js")).Contains("MadamisHandoutStyleVersion = 2");
        JsonElement? settings = null, screen = null;
        double limit = 1;
        var actors = new Dictionary<string,string>();
        var notices = new List<string>();
        try
        {
            if (plugins.Contains('['))
            {
                using var doc = JsonDocument.Parse(plugins[plugins.IndexOf('[')..(plugins.LastIndexOf(']')+1)]);
                foreach (var item in doc.RootElement.EnumerateArray())
                    if (item.GetProperty("name").GetString() == "FixScreenSize" && item.GetProperty("status").GetBoolean())
                        screen = item.GetProperty("parameters").Clone();
                    else if (item.GetProperty("name").GetString() == "ContentRenderer")
                    {
                        settings = item.GetProperty("parameters").Clone();
                        if (!item.GetProperty("status").GetBoolean()) notices.Add("ContentRenderer が無効です。");
                    }
            }
        }
        catch (Exception) { notices.Add("plugins.js を解析できません。既定値で表示します。"); }
        try
        {
            var raw = Optional(Path.Combine(Root, "data", "Actors.json"));
            if (raw.Length > 0)
            {
                using var doc = JsonDocument.Parse(raw);
                foreach (var a in doc.RootElement.EnumerateArray())
                    if (a.ValueKind == JsonValueKind.Object) actors[a.GetProperty("id").ToString()] = a.GetProperty("name").ToString();
            }
        }
        catch (JsonException) { notices.Add("Actors.json を解析できません。"); }
        if (screen != null)
        {
            try
            {
                using var system = JsonDocument.Parse(Optional(Path.Combine(Root, "data", "System.json")));
                if (system.RootElement.TryGetProperty("advanced", out var cfg) &&
                    cfg.TryGetProperty("screenHeight", out var pixels) && cfg.TryGetProperty("uiAreaHeight", out var ui) &&
                    ui.GetDouble() > 0) limit = pixels.GetDouble() / ui.GetDouble();
            }
            catch (JsonException) { notices.Add("System.json の画面寸法を確認できません。"); }
        }
        object[] files = Files(Html, ".htm").Select(Read).ToArray();
        string[] high = screen == null ? [] : Files(Path.Combine(Root, "imgHiDPI", "html"), ".png");
        string[] twice = screen == null ? [] : Files(Path.Combine(Root, "img2x", "html"), ".png");
        var normal = Files(Pictures, ".png");
        var dictionary = File.Exists(Target(Csv)) ? Read(Csv) : null;
        loadedState = Optional(Path.Combine(Private, "studio.json"));
        return new { root = Root, privateDir = Private, title = Path.GetFileName(Root), files, settings, actors, dictionary, notices, designSupport,
            screen, limit, normal, high, twice, images = normal.Concat(high).Concat(twice).Distinct().ToArray(), state = loadedState };
    }
    static void Atomic(string path, byte[] data, bool replace = true)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var tmp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllBytes(tmp, data);
            File.Move(tmp, path, replace);
        }
        finally { if (File.Exists(tmp)) File.Delete(tmp); }
    }
    public void Register()
    {
        var path = Path.Combine(Private, "project.txt");
        if (!File.Exists(path)) Atomic(path, Utf8.GetBytes(Root), false);
        if (!File.ReadAllText(path).Trim().Equals(Root, StringComparison.OrdinalIgnoreCase))
            throw new IOException("作者データの作品フォルダーが一致しません。");
    }
    public void CheckState()
    {
        if (loadedState != null && loadedState != Optional(Path.Combine(Private,"studio.json")))
            throw new IOException("作者データが別の画面で更新されました。開き直してください。");
    }
    public void State(string json)
    {
        CheckState();
        Atomic(Path.Combine(Private, "studio.json"), Utf8.GetBytes(json));
        loadedState=json;
    }
    public void Rename(string name, string to, bool saved, string state)
    {
        CheckState();
        if (name == Csv || to == Csv || string.Equals(name, to, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("別の原稿名を指定してください。");
        var from = Target(name);
        var dest = Target(to);
        var history = Path.Combine(Private, "history", name);
        var next = Path.Combine(Private, "history", to);
        if (versions.ContainsKey(to) || File.Exists(dest) || Directory.Exists(dest) || Directory.Exists(next) || File.Exists(next))
            throw new IOException("変更先に同名の原稿または保存履歴があります。");
        if (saved != versions.ContainsKey(name) || saved != File.Exists(from) ||
            (saved && Hash(File.ReadAllBytes(from)) != versions[name]))
            throw new IOException("原稿が外部で変更されたため、改名を中止しました。");
        bool moved = false;
        if (saved) File.Move(from, dest);
        try
        {
            if (saved && Directory.Exists(history)) { Directory.Move(history, next); moved = true; }
            State(state);
        }
        catch
        {
            try { if (moved) Directory.Move(next, history); }
            finally { if (saved) File.Move(dest, from); }
            throw;
        }
        if (versions.Remove(name, out var hash)) versions[to] = hash;
    }
    public void Save(string name, string text)
    {
        CheckState();
        var path = Target(name);
        var old = File.Exists(path) ? File.ReadAllBytes(path) : null;
        if (versions.GetValueOrDefault(name) != (old == null ? null : Hash(old)))
            throw new IOException($"{name} は外部で変更されました。上書きを中止しました。原稿を別名で複製し、開き直してください。");
        if (old != null && !versions.Keys.Contains(name, StringComparer.Ordinal)) throw new IOException("大文字・小文字のみ異なる同名のファイルがあります。");
        if (old != null) Atomic(Path.Combine(Private, "history", name, DateTime.Now.ToString("yyyyMMdd-HHmmss-fffffff")+".bak"), old, false);
        var data = Utf8.GetBytes(text);
        Atomic(path, data, old != null);
        versions[name] = Hash(data);
    }
    public string[] History(string name) => Files(Path.Combine(Private, "history", Leaf(name)), ".bak").Reverse().ToArray();
    public string Revision(string name, string rev)
    {
        if (!History(name).Contains(rev)) throw new FileNotFoundException();
        return Decode(File.ReadAllBytes(Path.Combine(Private, "history", name, rev))).text;
    }
    public string ImageData(string name, string folder)
    {
        if (folder is not ("img" or "imgHiDPI" or "img2x") || !name.EndsWith(".png", StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException();
        return "data:image/png;base64," + Convert.ToBase64String(File.ReadAllBytes(Path.Combine(Root, folder, "html", Leaf(name))));
    }
    public string ImportImage(string path)
    {
        var name = Leaf(Path.GetFileNameWithoutExtension(path) + ".png");
        var bytes = File.ReadAllBytes(path);
        using var stream = new MemoryStream(bytes);
        using var check = new Bitmap(stream);
        if (!check.RawFormat.Equals(System.Drawing.Imaging.ImageFormat.Png)) throw new InvalidDataException("PNG 画像を指定してください。");
        var target = Path.Combine(Pictures, name);
        if (!File.Exists(target) || !File.ReadAllBytes(target).SequenceEqual(bytes)) Atomic(target, bytes, false);
        return name;
    }
}
