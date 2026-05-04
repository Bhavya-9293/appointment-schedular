$ErrorActionPreference = 'Continue'
$base = 'http://localhost:3000/api'

function Call($m, $p, $b = $null) {
  $a = @{ Method = $m; Uri = "$base$p"; ContentType = 'application/json' }
  if ($b) { $a.Body = ($b | ConvertTo-Json -Depth 6) }
  Invoke-RestMethod @a
}

Write-Host "`n=== 1) Create doctor ===" -ForegroundColor Cyan
$doc = Call POST /doctors @{
  name = 'Dr. Aditi Rao'; specialization = 'GP';
  availableDays = @(1, 2, 3, 4, 5, 6); startTime = '09:00'; endTime = '17:00';
  slotDurationMinutes = 60
}
$docId = $doc.data.id
$doc | ConvertTo-Json -Depth 5

Write-Host "`n=== 2) Today's availability ===" -ForegroundColor Cyan
$av = Call GET "/doctors/$docId/availability"
$av | ConvertTo-Json -Depth 6

Write-Host "`n=== 3) Book first slot today ===" -ForegroundColor Cyan
$today = (Get-Date -Format 'yyyy-MM-dd')
$slot = $av.data.requested.availableSlots[0]
Write-Host "  today=$today  slot=$slot"
$appt = Call POST /appointments @{
  doctorId = $docId; patientPhone = '+919876543210'; patientName = 'Bhavya';
  reason = 'Checkup'; appointmentDate = $today; slotTime = $slot
}
$appt | ConvertTo-Json -Depth 5

Write-Host "`n=== 4) Double-book attempt (expect 409) ===" -ForegroundColor Cyan
try {
  Call POST /appointments @{
    doctorId = $docId; patientPhone = '+911111111111';
    appointmentDate = $today; slotTime = $slot
  } | Out-Null
  Write-Host "  ERROR: expected failure" -ForegroundColor Red
} catch {
  Write-Host "  -> $($_.Exception.Response.StatusCode)" -ForegroundColor Yellow
  Write-Host "     $($_.ErrorDetails.Message)"
}

Write-Host "`n=== 5) Fill remaining slots today ===" -ForegroundColor Cyan
$remaining = (Call GET "/doctors/$docId/availability").data.requested.availableSlots
foreach ($s in $remaining) {
  try {
    Call POST /appointments @{
      doctorId = $docId; patientPhone = '+919000000000';
      appointmentDate = $today; slotTime = $s
    } | Out-Null
  } catch {}
}
Write-Host "  Filled $($remaining.Count) slots"

Write-Host "`n=== 6) Next available day (today is full) ===" -ForegroundColor Cyan
(Call GET "/doctors/$docId/next-available") | ConvertTo-Json -Depth 6

Write-Host "`n=== 7) Horizon=1 fallback ===" -ForegroundColor Cyan
(Call GET "/doctors/$docId/next-available?maxLookaheadDays=1") | ConvertTo-Json -Depth 6

Write-Host "`n=== 8) Sunday skip (date=2026-05-10 = Sunday) ===" -ForegroundColor Cyan
(Call GET "/doctors/$docId/next-available?date=2026-05-10") | ConvertTo-Json -Depth 6

Write-Host "`n=== 9) List by phone ===" -ForegroundColor Cyan
$encodedPhone = [System.Uri]::EscapeDataString('+919876543210')
(Call GET "/appointments?phone=$encodedPhone") | ConvertTo-Json -Depth 4

Write-Host "`n=== 10) Cancel ===" -ForegroundColor Cyan
(Call PATCH "/appointments/$($appt.data.id)/cancel") | ConvertTo-Json -Depth 4

Write-Host "`n=== 11) Validation error (expect 400) ===" -ForegroundColor Cyan
try {
  Call POST /doctors @{
    name = 'X'; availableDays = @(7); startTime = '25:00';
    endTime = '09:00'; slotDurationMinutes = 0
  } | Out-Null
  Write-Host "  ERROR: expected failure" -ForegroundColor Red
} catch {
  Write-Host "  -> $($_.Exception.Response.StatusCode)" -ForegroundColor Yellow
  $_.ErrorDetails.Message
}

Write-Host "`n=== DONE ===" -ForegroundColor Green
