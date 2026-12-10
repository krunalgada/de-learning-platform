# 23-mcp-tools.ps1 - asks the Data API builder MCP endpoint which tools it offers.
# The list is the same for every role (dml-tools decides it). A role is checked when a tool is used.
# Start the API first (dab start). The endpoint only answers requests from this laptop (allowed-hosts is empty).
param(
    [string]$BaseUrl = "http://localhost:5000",
    [string]$Role = "authenticated"
)

$endpoint = "$BaseUrl/mcp"
$headers = @{ "Accept" = "application/json, text/event-stream"; "X-MS-API-ROLE" = $Role }

# The answer is plain JSON or one "data:" line of a server-sent event. Return the JSON text either way.
function Get-JsonText {
    param($Response)
    $text = $Response.Content
    if ($text -is [byte[]]) { $text = [System.Text.Encoding]::UTF8.GetString($text) }
    $line = ($text -split "`n" | Where-Object { $_ -like "data:*" } | Select-Object -First 1)
    if ($line) { return $line.Substring(5).Trim() }
    return $text
}

try {
    # 1. initialize: the first message of every MCP conversation. The answer carries a session id.
    $initialize = '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"m13-check","version":"1.0"}}}'
    $first = Invoke-WebRequest -Uri $endpoint -Method Post -Headers $headers -ContentType "application/json" -Body $initialize -UseBasicParsing
    $session = @($first.Headers["Mcp-Session-Id"])[0]
    if ($session) { $headers["Mcp-Session-Id"] = $session }

    # 2. tell the server we are ready, then 3. ask for the tool list (keeping the session id header).
    $ready = '{"jsonrpc":"2.0","method":"notifications/initialized"}'
    Invoke-WebRequest -Uri $endpoint -Method Post -Headers $headers -ContentType "application/json" -Body $ready -UseBasicParsing | Out-Null
    $list = '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
    $answer = Invoke-WebRequest -Uri $endpoint -Method Post -Headers $headers -ContentType "application/json" -Body $list -UseBasicParsing
    $tools = (Get-JsonText $answer | ConvertFrom-Json).result.tools
}
catch {
    Write-Host "FAILED: the MCP endpoint did not answer: $($_.Exception.Message)"
    exit 1
}

if (-not $tools) { Write-Host "FAILED: the endpoint answered, but with no tool list."; exit 1 }

Write-Host "MCP tools (asked as role '$Role'):"
foreach ($tool in $tools) { Write-Host (" - " + $tool.name) }
Write-Host ("DONE: " + @($tools).Count + " tools.")
