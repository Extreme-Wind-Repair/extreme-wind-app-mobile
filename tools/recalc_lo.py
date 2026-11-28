# Recalcula todas as formulas de um .xlsx no LibreOffice (headless) e salva no mesmo arquivo.
import os, subprocess, sys, tempfile, pathlib, shutil
MACRO = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE script:module PUBLIC "-//OpenOffice.org//DTD OfficeDocument 1.0//EN" "module.dtd">
<script:module xmlns:script="http://openoffice.org/2000/script" script:name="Module1" script:language="StarBasic">
Sub Recalc(arq As String)
  Dim args(0) As New com.sun.star.beans.PropertyValue
  args(0).Name = "Hidden" : args(0).Value = True
  doc = StarDesktop.loadComponentFromURL(ConvertToURL(arq), "_blank", 0, args())
  doc.calculateAll()
  doc.store()
  doc.close(True)
End Sub
</script:module>"""
XLB = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE library:library PUBLIC "-//OpenOffice.org//DTD OfficeDocument 1.0//EN" "library.dtd">
<library:library xmlns:library="http://openoffice.org/2000/library" library:name="Standard" library:readonly="false" library:passwordprotected="false">
 <library:element library:name="Module1"/>
</library:library>"""
def recalc(arq, timeout=240):
    arq = os.path.abspath(arq)
    prof = tempfile.mkdtemp(prefix="lo_")
    url = pathlib.Path(prof).as_uri()
    env = dict(os.environ, HOME=prof)
    subprocess.run(["soffice", "-env:UserInstallation=" + url, "--headless", "--terminate_after_init"], env=env, capture_output=True, timeout=120)
    d = pathlib.Path(prof) / "user" / "basic" / "Standard"
    d.mkdir(parents=True, exist_ok=True)
    (d / "Module1.xba").write_text(MACRO, encoding="utf-8")
    (d / "script.xlb").write_text(XLB, encoding="utf-8")
    r = subprocess.run(["soffice", "-env:UserInstallation=" + url, "--headless", "--norestore",
                        'macro:///Standard.Module1.Recalc("%s")' % arq], env=env, capture_output=True, text=True, timeout=timeout)
    shutil.rmtree(prof, ignore_errors=True)
    return r.returncode
if __name__ == "__main__":
    sys.exit(recalc(sys.argv[1]))
