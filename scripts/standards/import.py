"""Normalize the Learning Commons U.S. standards export for the planner (Python 3.10+)."""

import gzip
import html
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

RELEASE = "v1.18.0"
TARGET = Path(__file__).resolve().parents[2] / "apps/web/public/standards"
SUBJECTS = ["Mathematics", "English Language Arts", "Science", "Social Studies"]
GRADES = ["K"] + [str(i) for i in range(1, 13)]
STATES = dict(entry.split(" ", 1) for entry in """al Alabama
ak Alaska
az Arizona
ar Arkansas
ca California
co Colorado
ct Connecticut
de Delaware
dc Washington, D.C.
fl Florida
ga Georgia
hi Hawaii
id Idaho
il Illinois
in Indiana
ia Iowa
ks Kansas
ky Kentucky
la Louisiana
me Maine
md Maryland
ma Massachusetts
mi Michigan
mn Minnesota
ms Mississippi
mo Missouri
mt Montana
ne Nebraska
nv Nevada
nh New Hampshire
nj New Jersey
nm New Mexico
ny New York
nc North Carolina
nd North Dakota
oh Ohio
ok Oklahoma
or Oregon
pa Pennsylvania
ri Rhode Island
sc South Carolina
sd South Dakota
tn Tennessee
tx Texas
ut Utah
vt Vermont
va Virginia
wa Washington
wv West Virginia
wi Wisconsin
wy Wyoming""".splitlines())

# Subject pages for records whose attribution statement doesn't contain a link.
SOURCES = {
    ("ar", "Science"): "https://dese.ade.arkansas.gov/Offices/learning-services/curriculum-support/science-standards-and-courses",
    ("in", "Science"): "https://www.in.gov/doe/students/indiana-academic-standards/science-and-computer-science/",
    ("md", "Science"): "https://msde.maryland.gov/academics/subjects/science",
    ("nd", "Mathematics"): "https://www.nd.gov/dpi/districtsschools/north-dakota-education-content-standards/mathematics",
    ("nd", "English Language Arts"): "https://www.nd.gov/dpi/districtsschools/north-dakota-education-content-standards/english-language-arts",
    ("ne", "English Language Arts"): "https://www.education.ne.gov/ela/english-language-arts-standards/",
    ("sc", "Social Studies"): "https://ed.sc.gov/instruction/standards/social-studies/standards/",
}


def source_url(state, framework, item):
    if state == "ga":
        return f"https://case.georgiastandards.org/{framework['caseIdentifierUUID']}/{item['caseIdentifierUUID']}"
    url = re.search(r"available at (https?://\S+)", item["attributionStatement"])
    if url:
        return url[1].rstrip(".").replace("http://", "https://", 1)
    return SOURCES[state, framework["academicSubject"]]


SYMBOLS = {
    "times": "×", "div": "÷", "cdot": "·", "pm": "±", "degree": "°",
    "pi": "π", "theta": "θ", "Theta": "Θ", "sin": "sin", "cos": "cos",
    "tan": "tan", "neq": "≠", "le": "≤", "ge": "≥", "leq": "≤", "geq": "≥",
    "approx": "≈", "left": "", "right": "",
}


def math_text(match):
    """Keep complex TeX intact. Make simple inline operators and fractions readable."""
    # An unescaped pair of money amounts (e.g. "$25 and $30") is not TeX.
    if re.search(r"[a-z]{3,}", re.sub(r"\\[a-z]+", "", match[1], flags=re.I), re.I):
        return match[0]
    value = re.sub(r"\\([a-zA-Z]+)\b", lambda m: SYMBOLS.get(m[1], m[0]), match[1])
    value = value.replace("\\ ", " ").replace("{°}", "°")
    value = re.sub(r"\\sqrt\{([^{}]+)\}", r"√(\1)", value)

    def group(text):
        return text if text.isalnum() else f"({text})"

    value = re.sub(r"\\frac\{([^{}]+)\}\{([^{}]+)\}", lambda m: f"{group(m[1])}/{group(m[2])}", value)
    return match[0] if "\\" in value else value


def plain_text(raw):
    text = re.sub(r"<(sup|sub)>(.*?)</\1>", lambda m: ("^" if m[1] == "sup" else "_") + m[2], raw)
    text = re.sub(r"</?(br|div|ul|ol|li|p)\b[^>]*>", " ", text, flags=re.I)
    text = re.sub(r"</?(em|i|b|a|strong|span|u)\b[^>]*>", "", text, flags=re.I)
    text = html.unescape(text).replace("**", "").replace("\u200b", "")
    text = re.sub(r"\$([^$\n]+)\$(?!\d)", math_text, text)
    return " ".join(text.split())


def read_export(directory):
    nodes = {}
    children = defaultdict(list)
    with (directory / "nodes.jsonl").open("rb") as stream:
        for line in stream:
            if b'"StandardsFramework' in line:
                row = json.loads(line)
                if row["labels"][0] in {"StandardsFramework", "StandardsFrameworkItem"}:
                    nodes[row["identifier"]] = row["properties"]
    with (directory / "relationships.jsonl").open("rb") as stream:
        for line in stream:
            if b'"hasChild"' in line and b'"StandardsFramework' in line:
                edge = json.loads(line)
                if edge["label"] == "hasChild" and edge["source_identifier"] in nodes:
                    children[edge["source_identifier"]].append(edge["target_identifier"])
    return nodes, children


def descendants(nodes, children, framework):
    # The release contains retired and future versions with overlapping codes.
    # Only emit items reachable from a current framework's hasChild edges.
    seen = set()

    def visit(parent, domain):
        for child in sorted(children[parent]):
            if child in seen:
                continue
            seen.add(child)
            row = nodes[child]
            text = plain_text(row.get("description", ""))
            # Some states classify their coded standards as groups because
            # they also contain individual benchmarks, e.g. GA's S2E1.
            if row.get("normalizedStatementType") == "Standard" or row.get("statementType") in {
                "Standard", "Content Standard", "Performance Expectation", "Developmental Expectation"
            }:
                yield row, text, domain
            label = domain
            if row.get("normalizedStatementType") != "Standard" and 3 < len(text) <= 90:
                label = text
            yield from visit(child, label)

    yield from visit(framework["identifier"], "")


PLACEHOLDER = re.compile(
    r"^(?:blank$|none$|n/a\b|\(?(?:standard )?not (?:addressed|applicable|assessed|taught)"
    r"|\(?(?:benchmarks? )?begins? in grade|no standard\b)|this progression ends in", re.I
)


def sort_key(row):
    natural = re.sub(r"\d+", lambda m: m[0].zfill(6), row["code"].lower())
    return (SUBJECTS.index(row["subject"]), row["code"] == "Uncoded",
            GRADES.index(row["grades"][0]), natural, row["id"])


def compile_state(state, frameworks, nodes, children, credits):
    rows = {}
    for framework in sorted(frameworks, key=lambda entry: entry["name"]):
        subject = framework["academicSubject"]
        credits.append(f"\n{framework['name'].strip()} ({framework['adoptionStatus']})")
        credits.append(framework["caseIdentifierURI"])
        statements = {framework["attributionStatement"]}
        for item, text, domain in descendants(nodes, children, framework):
            grades = [g for g in json.loads(item["gradeLevel"]) if g in GRADES]
            if not grades or not text or PLACEHOLDER.search(text):
                continue
            if item["jurisdiction"] != STATES[state] or item["academicSubject"] != subject:
                raise ValueError(f"Unexpected framework association for {item['identifier']}")
            statements.add(item["attributionStatement"])
            code = item.get("statementCode", "").strip() or "Uncoded"
            row = {"id": item["caseIdentifierUUID"], "code": code, "text": text,
                   "subject": subject, "grades": grades, "source": source_url(state, framework, item)}
            if domain:
                row["domain"] = domain
            # Multiple courses may repeat exactly the same standard.
            key = (subject, code, text, tuple(grades))
            rows.setdefault(key, row)
        credits.extend(sorted(statements))
    return sorted(rows.values(), key=sort_key)


def main(directory):
    nodes, children = read_export(directory)
    frameworks = defaultdict(list)
    for node in nodes.values():
        if node.get("isCurrent") == "true" and node["academicSubject"] in SUBJECTS:
            frameworks[node["jurisdiction"]].append(node)

    credits = [f"""Academic standards sources and licenses

Derived from Learning Commons Knowledge Graph {RELEASE} (December 17, 2026)
https://docs.learningcommons.org/knowledge-graph/datasets/standards/us-academic-standards
https://creativecommons.org/licenses/by/4.0/

Georgia standards are provided by the Georgia Department of Education.
The Georgia standards and the reformatted Georgia data here are CC BY-NC-SA.
https://case.georgiastandards.org/ims/case/v1p1/CFLicenses/2f22abe2-eb0a-415f-8b45-a13859b35aca
https://creativecommons.org/licenses/by-nc-sa/4.0/

We selected K–12 items from frameworks marked current, grouped them by state,
converted some formatting to plain text, and removed duplicates and placeholders.
'Uncoded' indicates a missing statement code. Each record retains a CASE UUID.
The status in parentheses comes directly from the provider. A current framework
may still be marked Draft or Pending Implementation. Check your state or district
for the standards in effect for your course and year."""]

    files = {}
    for state, name in STATES.items():
        credits.append(f"\n\n{name}\n{'=' * len(name)}")
        rows = compile_state(state, frameworks[name], nodes, children, credits)
        covered = {(r["subject"], g) for r in rows for g in r["grades"]}
        missing = {(s, g) for s in SUBJECTS for g in GRADES} - covered
        if missing or len({r["id"] for r in rows}) != len(rows):
            raise ValueError(f"Check {state} for duplicate IDs or missing grades {missing}")
        print(f"{state} {len(rows):5d}")
        data = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode()
        files[f"{state}.json.gz"] = gzip.compress(data, compresslevel=9, mtime=0)

    TARGET.mkdir(exist_ok=True, parents=True)
    for name, payload in files.items():
        (TARGET / name).write_bytes(payload)
    (TARGET / "credits.txt").write_text("\n".join(credits) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
