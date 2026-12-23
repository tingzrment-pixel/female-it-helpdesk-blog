# Inspect fixed local Windows volumes. Does not delete or write files.
[CmdletBinding()]
param([ValidateRange(1,99)][int]$WarningPercent = 15)

$disks = Get-CimInstance -ClassName Win32_LogicalDisk -Filter 'DriveType = 3' -ErrorAction Stop
$disks | Where-Object { $_.Size -gt 0 -and $null -ne $_.FreeSpace } | ForEach-Object {
    $pct = 100 * [double]$_.FreeSpace / [double]$_.Size
    [pscustomobject]@{
        Drive       = $_.DeviceID
        SizeGiB     = [math]::Round($_.Size / 1GB, 1)
        FreeGiB     = [math]::Round($_.FreeSpace / 1GB, 1)
        FreePercent = [math]::Round($pct, 1)
        State       = if ($pct -lt $WarningPercent) { 'Review' } else { 'OK' }
    }
}
