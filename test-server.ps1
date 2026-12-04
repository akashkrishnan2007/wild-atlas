Start-Sleep -Seconds 3
try {
    $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000' -TimeoutSec 30 -UseBasicParsing -ErrorAction Stop
    Write-Host ("HTTP Status: " + $r.StatusCode)
    Write-Host "Server is running!"
    Write-Host ("Content length: " + $r.Content.Length)
} catch {
    Write-Host ("Error: " + $_.Exception.Message)
}