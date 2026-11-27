<#
  Masaarna - Phenix API READ-ONLY probe  (v1, 25 Nov 2026)
  ---------------------------------------------------------
  * Only GET requests. Nothing is written to Phenix.
  * The password / token is typed by you and is NEVER saved to disk.
  * Results go to .\probe-output\  (business data: do not share publicly, not committed to git).
  Run:  double-click run-probe.bat   (or)   powershell -ExecutionPolicy Bypass -File .\probe-phenix.ps1
#>
param(
  [string]$Server   = "http://localhost:8282",
  [string]$CompId   = "",
  [string]$BranchId = "",
  [string]$User     = "",
  [string]$TestBarcode = ""
)
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$api  = "$($Server.TrimEnd('/'))/api/rest/TPhenixApi"
$out  = Join-Path $PSScriptRoot "probe-output"
New-Item -ItemType Directory -Force -Path $out | Out-Null
$log  = Join-Path $out "probe-log.txt"
function Log($m){ $line = "$(Get-Date -Format 'HH:mm:ss')  $m"; Write-Host $line; Add-Content -Path $log -Value $line -Encoding UTF8 }

Log "=== Phenix probe start  server=$Server ==="

# ---- 1. Is DataService answering? -------------------------------------------
try { $null = Invoke-WebRequest -Uri "$api/now/" -UseBasicParsing -TimeoutSec 10; Log "Server answers (no login)" }
catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code) { Log "Server answers with HTTP $code before login (normal)" }
  else { Log "NO ANSWER from $Server : $($_.Exception.Message)"; Log "Check: Phenix DataService running? correct port? firewall?"; Read-Host "Press Enter to close"; exit 1 }
}

# ---- 2. Login: token OR user/password session --------------------------------
$headers = @{ "Accept" = "application/json" }
$mode = Read-Host "Login with (1) phenixtoken  or (2) username + password ?  [1/2]"
$session = $null
function Plain($sec){ [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)) }
if ($mode -eq "1") {
  $headers["phenixtoken"] = Plain (Read-Host "Paste phenixtoken (hidden)" -AsSecureString)
  Log "Using phenixtoken (not saved)"
} else {
  if (-not $CompId)   { $CompId   = Read-Host "Company ID (compid)" }
  if (-not $BranchId) { $BranchId = Read-Host "Branch ID (branchid)" }
  if (-not $User)     { $User     = Read-Host "Phenix username (read-only user preferred)" }
  $pw = Plain (Read-Host "Phenix password (hidden)" -AsSecureString)
  $basic = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("${User}:${pw}"))
  $u = "$api/initialize/$([uri]::EscapeDataString($CompId))/$([uri]::EscapeDataString($BranchId))/$([uri]::EscapeDataString($User))/$([uri]::EscapeDataString($pw))/"
  try {
    $r = Invoke-WebRequest -Uri $u -Headers @{ Authorization = "Basic $basic"; Accept="application/json" } -UseBasicParsing -TimeoutSec 30
    $txt = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
    $pw = $null; $basic = $null
    # session id can come back in the body or in the Pragma response header
    $session = $null
    if ($r.Headers["Pragma"] -match "dssession=([^,;\s]+)") { $session = $Matches[1] }
    if (-not $session -and $txt -match '"(?:session|sessionid|SessionID|result)"\s*:\s*\[?\s*"?([A-Za-z0-9\.\-_]{6,})') { $session = $Matches[1] }
    ($txt -replace '[A-Za-z0-9\.\-_]{20,}','<hidden>') | Out-File (Join-Path $out "00-initialize-response.txt") -Encoding UTF8
    if (-not $session) { Log "Login answered but no session id found. See 00-initialize-response.txt (ids hidden)"; }
    else { $headers["Pragma"] = "dssession=$session"; Log "Login OK (session id kept in memory only)" }
  } catch { Log "LOGIN FAILED: $($_.Exception.Message)"; Read-Host "Press Enter to close"; exit 1 }
}

# ---- 3. Read-only calls -------------------------------------------------------
function Get-Phenix($name, $path){
  try {
    $r = Invoke-WebRequest -Uri "$api/$path" -Headers $headers -UseBasicParsing -TimeoutSec 300
    $txt = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
    $file = Join-Path $out "$name.json"
    [IO.File]::WriteAllText($file, $txt, [Text.Encoding]::UTF8)
    Log ("OK   {0,-28} {1,10:N0} bytes -> {2}" -f $path, $txt.Length, "$name.json")
    return $txt
  } catch {
    $code = $_.Exception.Response.StatusCode.value__
    Log ("FAIL {0,-28} HTTP {1} {2}" -f $path, $code, $_.Exception.Message)
    return $null
  }
}
Get-Phenix "01-now"              "now/"               | Out-Null
Get-Phenix "02-max-transaction"  "MaxTransactionId/"  | Out-Null
Get-Phenix "03-storages"         "Storage/"           | Out-Null
Get-Phenix "04-items-page1"      "ItemsGetAllList/0/1" | Out-Null
$all = Get-Phenix "05-items-all"  "ItemsGetAllList/0/0"
Get-Phenix "06-items-changes"    "ItemsGetChanges/"   | Out-Null

# ---- 4. Summary CSV (code, barcode, names, unit prices, stock fields) --------
if ($all) {
  try {
    $j = $all | ConvertFrom-Json
    $items = @()
    foreach ($k in @("items","result")) { if ($j.$k) { $items = @($j.$k); break } }
    if ($items.Count -gt 0 -and $items[0].items) { $items = @($items[0].items) }
    $rows = foreach ($m in $items) {
      foreach ($u in @($m.Funits)) {
        [pscustomobject]@{
          material_id = $m.Material_id; code = $m.Material_code
          barcode = $(if ($u.ut_barcode) { $u.ut_barcode } else { $m.Material_BarCode })
          name_ar = $m.Material_aname; name_en = $m.Material_ename
          unit = $u.Ut_Name; unit_default = $u.Ut_Def; unit_equal = $u.Ut_Equal
          sell_price = $u.Ut_Sell_Price; discount_price = $u.Ut_Dis_Price
          class_id = $m.Material_Class_ID; vat = $m.mat_vatper
          remain_amount = $m.Material_Resturant_RemainAmount; min = $m.Material_Min; frozen = $m.mat_isfrez
        }
      }
    }
    $csv = Join-Path $out "items-summary.csv"
    $rows | Export-Csv -Path $csv -NoTypeInformation -Encoding UTF8
    Log "Summary: $($items.Count) items, $(@($rows).Count) unit rows -> items-summary.csv"
    if ($TestBarcode) {
    $hit = $rows | Where-Object { "$($_.barcode)" -eq $TestBarcode }
    if ($hit) { Log "Test barcode $TestBarcode FOUND:"; $hit | Format-List | Out-String | ForEach-Object { Log $_ } }
    else { Log "Test barcode $TestBarcode not found in unit/material barcodes" } }
  } catch { Log "Could not build summary (format differs): $($_.Exception.Message). Raw JSON is saved." }
}

# ---- 5. Close session ---------------------------------------------------------
if ($session) { try { $null = Invoke-WebRequest -Uri "$api/CloseSession/" -Headers $headers -UseBasicParsing -TimeoutSec 15; Log "Session closed" } catch { Log "CloseSession failed (harmless)" } }
$headers = $null
Log "=== Done. Tell Claude: 'probe finished' ==="
Read-Host "Press Enter to close"
