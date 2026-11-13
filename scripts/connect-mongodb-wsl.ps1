$ErrorActionPreference = 'Stop'

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this script in PowerShell as Administrator.'
}

$configPath = 'D:\Program Files\MongoDB\Server\9.0\bin\mongod.cfg'
$address = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.InterfaceAlias -like '*WSL*' } |
    Select-Object -First 1 -ExpandProperty IPAddress
if (-not $address) { throw 'Start WSL first; its Windows network interface was not found.' }

$original = [IO.File]::ReadAllText($configPath)
if ($original -notmatch '(?m)^  bindIp: 127\.0\.0\.1\s*$') {
    throw 'Unexpected bindIp configuration. Inspect mongod.cfg before changing it.'
}
$backupPath = "$configPath.before-wsl-$(Get-Date -Format yyyyMMddHHmmss).bak"
Copy-Item -LiteralPath $configPath -Destination $backupPath
$updated = $original -replace '(?m)^  bindIp: 127\.0\.0\.1\s*$', "  bindIp: 127.0.0.1,$address`r`n"
try {
    [IO.File]::WriteAllText($configPath, $updated)
    Restart-Service MongoDB
    (Get-Service MongoDB).WaitForStatus('Running', [TimeSpan]::FromSeconds(20))
} catch {
    [IO.File]::WriteAllText($configPath, $original)
    Start-Service MongoDB -ErrorAction SilentlyContinue
    throw
}
Write-Host 'In the WSL rental-api directory, run:'
Write-Host "MONGODB_URI='mongodb://${address}:27017/rental' node index.js"
Write-Host "Backup: $backupPath"
