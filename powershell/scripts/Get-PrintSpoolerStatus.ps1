# Read the local Windows Print Spooler status. Does not start or stop anything.
[CmdletBinding()]
param()

$service = Get-Service -Name 'Spooler' -ErrorAction Stop
[pscustomobject]@{
    Service     = $service.Name
    DisplayName = $service.DisplayName
    Status      = [string]$service.Status
    NextCheck   = if ($service.Status -eq 'Running') {
        'Check the queue, printer connection, and whether another user is affected.'
    } else {
        'Check policy and recent events. Get approval before changing service state.'
    }
}
