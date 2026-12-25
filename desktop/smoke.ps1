# Starts the built program the way a player would and checks the parts that only
# Windows can prove. Run from the project folder after build.sh.
$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:47911'
function Check($what, $ok) { if (-not $ok) { throw "FAILED: $what" }; Write-Host "ok: $what" }
function Windows { Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -match '--app=http://127.0.0.1:47911' -and $_.CommandLine -notmatch '--type=' } }

$app = Start-Process dist/Squarez.exe -PassThru
Start-Sleep 12
Check 'the program is running' (-not $app.HasExited)
Check 'its window is open' (@(Windows).Count -ge 1)
Check 'it serves the game' ((Invoke-WebRequest $base).Content -match 'data-app="home"')

$game = @{ name = 'Windows'; cols = 8; rows = 8; first = 1 } | ConvertTo-Json
$token = (Invoke-RestMethod "$base/api/host" -Method Post -ContentType 'application/json' -Body $game).token
$addresses = @(Invoke-RestMethod "$base/api/addresses" | ForEach-Object { $_ })
Write-Host "addresses: $addresses"
Check 'it lists an address for other players' ($addresses.Count -ge 1)
Check 'that address answers' ((Invoke-RestMethod "$($addresses[0])/api/room").host -eq 'Windows')
$found = @(Invoke-RestMethod "$base/api/search" | ForEach-Object { $_ })
Write-Host "found: $($found | ConvertTo-Json -Compress)"
Check 'a search finds the game' ($found.name -contains 'Windows')
Invoke-RestMethod "$base/api/stop" -Method Post -ContentType 'application/json' -Body (@{ token = $token } | ConvertTo-Json) | Out-Null

$second = Start-Process dist/Squarez.exe -PassThru
Check 'a second copy hands over to the first' ($second.WaitForExit(8000) -and -not $app.HasExited)

# Two windows share one browser process, and each request closes one of them.
Start-Sleep 5
for ($i = 0; $i -lt 6 -and @(Windows).Count; $i++) {
  Windows | ForEach-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue } | ForEach-Object { $_.CloseMainWindow() | Out-Null }
  Start-Sleep 2
}
Check 'its windows close' (-not @(Windows).Count)
Check 'the program quits after its window closes' ($app.WaitForExit(15000))
