# Summarize open tickets in a local CSV. No ticket system connection or changes.
[CmdletBinding()]
param([Parameter(Mandatory)][ValidateNotNullOrEmpty()][string]$Path)

$rows = @(Import-Csv -LiteralPath $Path -ErrorAction Stop)
if ($rows.Count -eq 0) { throw 'The CSV has no data rows.' }
$columns = @($rows[0].PSObject.Properties.Name)
foreach ($name in 'TicketId', 'Priority', 'Status') {
    if ($columns -notcontains $name) { throw "Missing CSV column: $name" }
}
$active = @($rows | Where-Object {
    ([string]$_.Status).Trim() -in @('Open', 'In Progress', 'Waiting')
})
foreach ($priority in 'P1', 'P2', 'P3', 'P4') {
    $count = @($active | Where-Object { ([string]$_.Priority).Trim() -eq $priority }).Count
    [pscustomobject]@{ Priority = $priority; Active = $count }
}
$unclassified = @($active | Where-Object {
    ([string]$_.Priority).Trim() -notin @('P1', 'P2', 'P3', 'P4')
}).Count
if ($unclassified -gt 0) {
    Write-Warning "$unclassified active row(s) have an invalid or missing priority."
}
