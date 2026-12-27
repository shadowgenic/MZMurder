param([switch]$Test)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $output = Join-Path $PSScriptRoot 'bin\portable'
    dotnet publish .\HandoutStudio.csproj -c Release --nologo -o $output --ignore-failed-sources
    if ($LASTEXITCODE -ne 0) { throw 'publish failed' }
    $app = Join-Path $output 'HandoutStudio.exe'
    $serverOutput = Join-Path $PSScriptRoot 'bin\mcp'
    dotnet publish .\HandoutStudio.csproj -c Release --nologo -p:StudioMcp=true -o $serverOutput --ignore-failed-sources
    if ($LASTEXITCODE -ne 0) { throw 'MCP publish failed' }
    $server = Join-Path $serverOutput 'HandoutStudioMcp.exe'
    if ($Test) {
        $process = Start-Process -FilePath $app -ArgumentList '--self-test' -PassThru -WindowStyle Hidden
        if (!$process.WaitForExit(60000)) { throw 'test timeout' }
        if ($process.ExitCode -ne 0) { throw 'see bin\portable\verification' }
        Get-Content -LiteralPath (Join-Path $output 'verification\result.txt') -Encoding utf8
        python -X utf8 .\test_mcp.py $server
        if ($LASTEXITCODE -ne 0) { throw 'MCP test failed' }
    }
    Copy-Item -LiteralPath $app -Destination '..\HandoutStudio.exe' -Force
    Copy-Item -LiteralPath $server -Destination '..\HandoutStudioMcp.exe' -Force
    Get-Item -LiteralPath '..\HandoutStudio.exe','..\HandoutStudioMcp.exe'
} finally { Pop-Location }
