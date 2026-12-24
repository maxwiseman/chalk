# U.S. academic standards

The app serves a local snapshot of the [Learning Commons U.S. academic standards dataset](https://docs.learningcommons.org/knowledge-graph/datasets/standards/us-academic-standards). Its [open export](https://docs.learningcommons.org/knowledge-graph/using-knowledge-graph/local-files) covers all 50 states and Washington, D.C. The [REST API](https://docs.learningcommons.org/knowledge-graph/using-knowledge-graph/rest-api/introduction) is another option. Static files keep searches local and let teachers browse without a vendor account, API key or per-search request to a third party.

The December 17, 2026 snapshot (v1.18.0) has 150,504 searchable entries, including 3,609 for Tennessee and 5,915 for Georgia. All jurisdictions have entries for K–12 in mathematics, English language arts, science and social studies. Counts include individual components, expectations and parent standards. Coverage of electives and extra subjects varies by state. This is a snapshot, so check state guidance for the applicable school year.

## Access

Each `apps/web/public/standards/<lowercase postal code>.json.gz` contains a gzip-compressed UTF-8 JSON array. Load only the selected state's file. Each record has a CASE UUID (`id`), `code`, `text`, `subject`, `grades` (strings), `source` (URL) and an optional `domain` label from the framework hierarchy. Use the UUID for identity. Codes may repeat between grades and subjects. The label `Uncoded` signals a missing code and should never be cited as an official identifier.

The importer walks the graph's `hasChild` edges from each framework marked `isCurrent=true`. It includes normalized standards and several types of parent standards which states classify as groups. It strips common formatting, converts simple math expressions to plain text, removes explicit placeholders, excludes PK-only items and collapses repeated rows with identical subject, code, text and grades. Complex math may retain TeX. Source links point to the state or framework provider, including [Georgia's SuitCASE](https://case.georgiastandards.org/) by item and [Tennessee's subject documents](https://www.tn.gov/education/districts/academic-standards.html). Some older publisher links can move.

The provider also marks certain current frameworks as draft (Indiana math and ELA) or pending implementation (Maryland math and ELA, Minnesota math and social studies, Oklahoma science). [Source credits](../../apps/web/public/standards/credits.txt) list statuses for each framework.

## Refresh

Run these commands from the repository root with Python 3.10+ and about 1 GB of temporary disk space. The input files belong outside the repository. For a newer release, update the release and date in the importer, use the matching download paths, check source attributions and compare the new counts before shipping.

```sh
data=$(mktemp -d)
base=https://cdn.learningcommons.org/knowledge-graph/v1.18.0/exports
curl -fSL "$base/nodes.jsonl?ref=docs_curl" -o "$data/nodes.jsonl"
curl -fSL "$base/relationships.jsonl?ref=docs_curl" -o "$data/relationships.jsonl"
python3 scripts/standards/import.py "$data"
```

The importer verifies all 2,652 jurisdiction/subject/grade combinations and unique IDs within each jurisdiction before writing any output. As a quick check, look up fourth-grade equivalent fractions in Tennessee (`4.NF.A.1`) and Georgia (`4.NR.4.1`).

## Attribution and reuse

Keep [credits.txt](../../apps/web/public/standards/credits.txt) accessible alongside the files. The Learning Commons Knowledge Graph is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original standards can have additional terms. The [Georgia Department of Education license](https://case.georgiastandards.org/ims/case/v1p1/CFLicenses/2f22abe2-eb0a-415f-8b45-a13859b35aca) specifies attribution, noncommercial use and share-alike. The reformatted Georgia data retain those terms. Review rights before any commercial release.
