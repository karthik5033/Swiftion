$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot

$Python = "python"
if (Test-Path "$Root\backend\.venv\Scripts\python.exe") {
    $Python = "$Root\backend\.venv\Scripts\python.exe"
} elseif (Test-Path "$Root\.venv\Scripts\python.exe") {
    $Python = "$Root\.venv\Scripts\python.exe"
}

Write-Host "Starting RushLess backend on http://localhost:8000 ..."
$Backend = Start-Process -FilePath $Python `
    -ArgumentList "-m", "uvicorn", "app:app", "--reload", "--port", "8000" `
    -WorkingDirectory "$Root\backend" `
    -NoNewWindow `
    -PassThru

try {
    Write-Host "Starting RushLess web dev server on http://localhost:5173 ..."
    Push-Location "$Root\web"
    npm run dev
} finally {
    Pop-Location -ErrorAction SilentlyContinue
    if ($Backend -and -not $Backend.HasExited) {
        Write-Host "Stopping RushLess backend..."
        & taskkill /PID $Backend.Id /T /F 2>$null | Out-Null
    }
}
