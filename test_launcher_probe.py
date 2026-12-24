"""Platform-independent regression test for the Windows launcher's Python probe.
Does not execute PowerShell or download anything; Windows itself requires a separate smoke test.
"""
from pathlib import Path
import re
import subprocess
import sys
import unittest

class ProbeTests(unittest.TestCase):
    def test_python_probe_no_nested_native_quotes(self):
        script = Path(__file__).with_name('start_windows.ps1').read_text(encoding='ascii')
        code = re.search(r"(?m)^\$probe = '([^\r\n]*)'$", script).group(1)
        self.assertNotIn('"', code)
        self.assertNotIn("'", code)
        self.assertEqual(subprocess.list2cmdline(['-I','-c',code]), '-I -c "' + code + '"')
        result = subprocess.run([sys.executable,'-I','-c',code],capture_output=True,text=True,timeout=20,check=True)
        self.assertEqual(result.stdout.strip(), '.'.join(map(str,sys.version_info[:3])))
        self.assertEqual(result.stderr,'')
        self.assertIn('$info.UseShellExecute = $false',script)
        self.assertIn('$info.RedirectStandardError = $true',script)
        self.assertIn('$info.Arguments = \'-I -c "\' + $probe + \'"\'',script)

if __name__ == '__main__':
    unittest.main(verbosity=2)
