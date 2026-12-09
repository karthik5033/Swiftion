# Usage: powershell -File prompts/run.ps1 W1_shell   -> runs agy with 00_rules.txt + <name>.txt, logs to prompts/logs/<name>.log
param([Parameter(Mandatory)][string]$Name)
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
New-Item -ItemType Directory -Force "$PSScriptRoot\logs" | Out-Null
$prompt = (Get-Content "$PSScriptRoot\00_rules.txt" -Raw) + "`n" + (Get-Content "$PSScriptRoot\$Name.txt" -Raw)
# PowerShell 5.1 mangles embedded double quotes in native args, so swap them for single quotes
$prompt = $prompt.Replace('"', "'")
& "$HOME\.gemini\bin\agy.exe" -p $prompt --mode accept-edits --print-timeout 1200s 2>&1 | Out-File "$PSScriptRoot\logs\$Name.log" -Encoding utf8
Get-Content "$PSScriptRoot\logs\$Name.log" -Tail 40
