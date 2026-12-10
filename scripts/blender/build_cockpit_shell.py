"""Build the current, metre-based, PDF-dimensioned cockpit shell and seat assets."""
from pathlib import Path
import runpy

runpy.run_path(str(Path(__file__).with_name('build_homebuilder_airframe.py')), run_name='__main__')
