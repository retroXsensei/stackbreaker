set -e
cd "$(dirname "$0")"
export PW_CHROME="C:/Users/zairk/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe"
python make_assets.py > /dev/null
python extract.py slides.html work/slides.json work/icons
python build_pptx.py work/slides.json ../STACKBREAKER_Viva.pptx
python verify_pptx.py ../STACKBREAKER_Viva.pptx
powershell.exe -NoProfile -ExecutionPolicy Bypass -File export_ppt.ps1 -Pptx "D:\Workspace\dsa-project\presentation\STACKBREAKER_Viva.pptx" -Pdf "D:\Workspace\dsa-project\presentation\STACKBREAKER_Viva.pdf" -PngDir "D:\Workspace\dsa-project\presentation\build\preview-pptx"
