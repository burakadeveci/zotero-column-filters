# Stops only the Zotero instances started for plugin development.
#
# zotero-plugin-scaffold's default on Windows is `taskkill /f /im zotero.exe`,
# which would also force-close your everyday Zotero (and its open database).
# Dev/test instances are recognised by the profile path on their command line.
$devMarkers = @('\zotero-dev\', '\.scaffold\')

Get-CimInstance Win32_Process -Filter "Name = 'zotero.exe'" |
  Where-Object {
    $cmd = $_.CommandLine
    $cmd -and ($devMarkers | Where-Object { $cmd.Contains($_) })
  } |
  ForEach-Object {
    Write-Host "Stopping dev Zotero (PID $($_.ProcessId))"
    Stop-Process -Id $_.ProcessId -Force
  }
