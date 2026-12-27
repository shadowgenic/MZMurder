using System.Text;
using System.Text.Json;


namespace HandoutStudio;

// A single STA Studio per stdio connection. No listening socket or arbitrary script execution.
internal sealed partial class Studio
{
#if STUDIO_MCP
    static bool IsMcp => true;
#else
    static bool IsMcp => false;
#endif
    readonly TaskCompletionSource<JsonElement> catalog = new(TaskCreationOptions.RunContinuationsAsynchronously);
    TaskCompletionSource<JsonElement>? response;
    static string LocalPath(string path, string? ext = null)
    {
        if (!Path.IsPathFullyQualified(path) || !Path.IsPathRooted(path) || path.Length < 3 || path[1]!=':' ||
            path.AsSpan(2).Contains(':') || ext!=null && !Path.GetExtension(path).Equals(ext,StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("ローカルの絶対パスで指定してください。"+ext);
        return Path.GetFullPath(path);
    }
    bool ReceiveRpc(JsonElement req)
    {
        switch(req.GetProperty("op").GetString())
        {
            case "mcpReady":
                Hide();
                catalog.TrySetResult(req.GetProperty("tools").Clone());
                return true;
            case "mcpResult":
                response?.TrySetResult(req.GetProperty("value").Clone());
                return true;
            default: return false;
        }
    }
    void StartServer()
    {
        // Create the handle on the UI thread before the input reader can post work.
        _ = Handle;
        _ = Task.Run(async () => {
            try { await Listen(); }
            catch (Exception e) { Console.Error.WriteLine(e.Message); }
            finally {
                if (!IsDisposed) BeginInvoke(new Action(()=>{canClose=true;Close();}));
            }
        });
    }
    async Task<JsonElement> Dispatch(string name,JsonElement args)
    {
        var reply = new TaskCompletionSource<JsonElement>(TaskCreationOptions.RunContinuationsAsynchronously);
        var payload=JsonSerializer.Serialize(new{studioTool=name,args});
        BeginInvoke(new Action(()=>{
            try { response=reply;view.CoreWebView2.PostWebMessageAsJson(payload); }
            catch(Exception e){reply.TrySetException(e);}
        }));
        return await reply.Task;
    }
    async Task Listen()
    {
        var utf=new UTF8Encoding(false);
        using var input=new StreamReader(Console.OpenStandardInput(),utf);
        using var output=new StreamWriter(Console.OpenStandardOutput(),utf){AutoFlush=true,NewLine="\n"};
        string? line;
        while((line=await input.ReadLineAsync())!=null)
        {
            if(string.IsNullOrWhiteSpace(line))continue;
            object? id=null;
            void Error(int code,string message)=>output.WriteLine(JsonSerializer.Serialize(new{jsonrpc="2.0",id,error=new{code,message}}));
            JsonElement req;
            try { req=JsonSerializer.Deserialize<JsonElement>(line); }
            catch(JsonException){Error(-32700,"Parse error");continue;}
            if(req.ValueKind!=JsonValueKind.Object||!req.TryGetProperty("jsonrpc",out var version)||version.ValueKind!=JsonValueKind.String||!version.ValueEquals("2.0"u8)||
               !req.TryGetProperty("method",out var method)||method.ValueKind!=JsonValueKind.String)
            { Error(-32600,"Invalid Request");continue; }
            if(!req.TryGetProperty("id",out var key))continue;
            id=key;
            try
            {
                var p=req.TryGetProperty("params",out var value)?value:JsonSerializer.SerializeToElement(new{});
                object result;
                switch(method.GetString())
                {
                    case "initialize":
                        var v=p.TryGetProperty("protocolVersion",out var pv)?pv.GetString():null;
                        result=new{
                            protocolVersion=v is "2024-11-05" or "2025-03-26" or "2025-06-18" or "2025-11-25"?v:"2025-11-25",
                            capabilities=new{tools=new{listChanged=false}},
                            serverInfo=new{name="handout-studio",version="1.0.0"},
                            instructions="workspace open で制作フォルダーを開く。ファイル名は .htm 付き、段落と配列の位置は0始まり。編集は下書き。ゲームへの書き込みは workspace save。作者データをプレイヤーに公開しない。view show で同じ編集画面を表示。"
                        };break;
                    case "ping": result=new{};break;
                    case "tools/list":result=new{tools=await catalog.Task.WaitAsync(TimeSpan.FromSeconds(30))};break;
                    case "tools/call":
                        string name=p.GetProperty("name").GetString()!;
                        var tools=await catalog.Task.WaitAsync(TimeSpan.FromSeconds(30));
                        if(!tools.EnumerateArray().Any(t=>t.GetProperty("name").GetString()==name))
                        { Error(-32602,"Unknown tool");continue; }
                        var args=p.TryGetProperty("arguments",out var a)?a:JsonSerializer.SerializeToElement(new{});
                        if(args.ValueKind!=JsonValueKind.Object){Error(-32602,"Expected arguments object");continue;}
                        result=await Dispatch(name,args);
                        break;
                    default: Error(-32601,"Method not found");continue;
                }
                output.WriteLine(JsonSerializer.Serialize(new{jsonrpc="2.0",id,result}));
            }
            catch(Exception e){Error(-32602,e.GetBaseException().Message);}
        }
    }
}

