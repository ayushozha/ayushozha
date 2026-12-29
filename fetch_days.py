"""Export only the counts visible to signed-out profile visitors."""
import json
import re
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import urlopen


class Calendar(HTMLParser):
    def __init__(self):
        super().__init__()
        self.cells = {}
        self.counts = {}
        self.tip = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "td" and "data-date" in attrs:
            self.cells[attrs["id"]] = attrs["data-date"]
        if tag == "tool-tip":
            self.tip = attrs.get("for")

    def handle_data(self, data):
        if self.tip:
            match = re.match(r"(No|[\d,]+) contributions? on ", data.strip())
            if match:
                value = match[1].replace(",", "")
                self.counts[self.tip] = 0 if value == "No" else int(value)

    def handle_endtag(self, tag):
        if tag == "tool-tip":
            self.tip = None


calendar = Calendar()
with urlopen("https://github.com/users/ayushozha/contributions", timeout=30) as response:
    calendar.feed(response.read().decode())
days = sorted((day, calendar.counts[key]) for key, day in calendar.cells.items())
start = date.fromisoformat(days[0][0])
if not 365 <= len(days) <= 371 or any(
    (date.fromisoformat(day) - start).days != i for i, (day, _) in enumerate(days)
):
    raise ValueError("Incomplete contribution calendar")
Path("docs/days.json").write_text(json.dumps(days, indent=1) + "\n")
