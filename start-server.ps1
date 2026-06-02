Set-Location $PSScriptRoot
$env:PORT = "5610"
node -e "eval(require('fs').readFileSync('server.js','utf8'))"
