"""Enforce the measured shell line-coverage floor."""
import sys
import xml.etree.ElementTree as ET

MIN_PERCENT = 40
report = ET.parse(sys.argv[1]).getroot()
covered = int(report.attrib["lines-covered"])
total = int(report.attrib["lines-valid"])
if total <= 0 or covered * 100 < total * MIN_PERCENT:
    sys.exit(f"Shell coverage below {MIN_PERCENT}% ({covered}/{total} lines)")
print(f"Shell coverage {covered}/{total} lines ({covered / total:.1%})")
