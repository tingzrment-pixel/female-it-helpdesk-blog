# Check local Windows adapters only. No probing, remote targets, or changes.
[CmdletBinding()]
param()

Get-NetIPConfiguration -ErrorAction Stop | ForEach-Object {
    [pscustomobject]@{
        Adapter = $_.InterfaceAlias
        IPv4    = (@($_.IPv4Address.IPAddress) -join ', ')
        Gateway = (@($_.IPv4DefaultGateway.NextHop) -join ', ')
        DNS     = (@($_.DNSServer |
            Where-Object { $_.AddressFamily -eq 2 } |
            ForEach-Object { $_.ServerAddresses }) -join ', ')
    }
}
