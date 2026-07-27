# Generates abb-ca.pem with corporate CA certificates from the Windows
# Certificate Store. Called by scripts/generate-ca-certs.js at postinstall.

param(
  [string]$OutputFile
)

$caNames = @('Zscaler Root CA', 'ABB RSA Root CA G1')
$pemContent = ''

$store = New-Object System.Security.Cryptography.X509Certificates.X509Store(
  [System.Security.Cryptography.X509Certificates.StoreName]::Root,
  [System.Security.Cryptography.X509Certificates.StoreLocation]::LocalMachine
)
$store.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadOnly)

foreach ($cn in $caNames) {
  $cert = $store.Certificates | Where-Object { $_.Subject -match $cn } | Select-Object -First 1

  if ($cert) {
    $b64 = [Convert]::ToBase64String($cert.RawData, 'InsertLineBreaks')
    $pemContent += "-----BEGIN CERTIFICATE-----`n$b64`n-----END CERTIFICATE-----`n"
    Write-Host "  Added: $($cert.Subject)"
  }
}

$store.Close()

if ($pemContent -eq '') {
  exit 1
}

[System.IO.File]::WriteAllText($OutputFile, $pemContent, [System.Text.Encoding]::ASCII)
