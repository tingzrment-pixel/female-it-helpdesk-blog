# Group recent Windows System critical/errors/warnings without printing event messages.
[CmdletBinding()]
param([ValidateRange(1,168)][int]$Hours = 24,
      [ValidateRange(1,1000)][int]$MaxEvents = 200)

$filter = @{ LogName = 'System'; StartTime = (Get-Date).AddHours(-$Hours); Level = 1,2,3 }
try {
    $recent = @(Get-WinEvent -FilterHashtable $filter -MaxEvents $MaxEvents -ErrorAction Stop)
} catch {
    if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') { throw }
    $recent = @()
}
if ($recent.Count -eq 0) {
    Write-Information 'No matching System events in this window.' -InformationAction Continue
    return
}
if ($recent.Count -eq $MaxEvents) {
    Write-Warning "Sample capped at $MaxEvents events. Counts describe this sample only."
}
$recent |
    Group-Object -Property ProviderName, Id |
    Sort-Object Count -Descending |
    ForEach-Object {
        [pscustomobject]@{
            Provider = $_.Group[0].ProviderName
            EventId  = $_.Group[0].Id
            Count    = $_.Count
        }
    }
