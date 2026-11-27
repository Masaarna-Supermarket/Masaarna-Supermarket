<#
  Masaarna - Phenix API CHECK ONLY (28 Nov 2026)
  * ONE request per port: GET /api/rest/TPhenixApi/now/  (server time)
  * NO login, NO password, NO data read, nothing written to Phenix.
  * Only tells us: is the Phenix API (DataService) answering, and on which port.
#>
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$p = Read-Host "Port to check (press Enter for 8282)"
if (-not $p) { $p = "8282" }
$url = "http://localhost:$p/api/rest/TPhenixApi/now/"
Write-Host "`nChecking $url  (no login) ..."
try {
  $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
  Write-Host "ANSWERED: HTTP $($r.StatusCode). The Phenix API is running on port $p." -ForegroundColor Green
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code) { Write-Host "ANSWERED: HTTP $code (asks for login = normal). The Phenix API is running on port $p." -ForegroundColor Green }
  else { Write-Host "NO ANSWER on port $p : $($_.Exception.Message)" -ForegroundColor Yellow
         Write-Host "Either the DataService is not running, or it uses another port. Nothing was changed." }
}
Write-Host "`nTell Claude the green or yellow line above."
Read-Host "Press Enter to close"
