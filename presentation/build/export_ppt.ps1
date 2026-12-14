param([string]$Pptx, [string]$Pdf, [string]$PngDir)
if (Test-Path $PngDir) { Remove-Item -Recurse -Force $PngDir -Confirm:$false }
New-Item -ItemType Directory -Force $PngDir | Out-Null
$app = New-Object -ComObject PowerPoint.Application
try {
  $pres = $app.Presentations.Open($Pptx, $true, $false, $false)
  $pres.SaveAs($Pdf, 32)
  $i = 1
  foreach ($s in $pres.Slides) { $s.Export((Join-Path $PngDir ("slide-{0:D2}.png" -f $i)), "PNG", 1920, 1080); $i++ }
  "exported " + $pres.Slides.Count + " slides"
  $pres.Close()
} finally { $app.Quit() }
