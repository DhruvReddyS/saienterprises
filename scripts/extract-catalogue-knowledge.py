#!/usr/bin/env python3
"""
Build Agent Sai's offline machine knowledge from Sai's own catalogue PDFs.

Run once whenever public/catalogues changes:
    python3 scripts/extract-catalogue-knowledge.py

Needs `pdftotext` (poppler) on the machine that runs it. The site itself only
reads the JSON this writes, so production never needs a PDF tool.

What it keeps:   specification rows ("Max cutting width   1150 mm") and plain
                 descriptive sentences about the machine.
What it drops:   letterheads, addresses, phone numbers, prices, quotation and
                 payment terms, scope-of-supply exclusions, GST lines.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOGUES = ROOT / "public" / "catalogues"
DOC_MAP = ROOT / "src" / "data" / "catalogueDocuments.ts"
OUT = ROOT / "src" / "data" / "machineKnowledge.json"

# Commercial or contact text never reaches the chat.
DROP = re.compile(
    r"sai enterprises|vikas surya|janak|janakpuri|new delhi|tel[-\s.:]|ph[:\s]|e-?mail|@|gstin|gst\b|"
    r"electronic message|signature|price|quotation|quote|our offer|offered|payment|validity|freight|"
    r"ex[-\s]?works|delivery period|scope of supply|not included|excluded|buyer|customer to|"
    r"rs\.?\s?\d|inr|₹|usd|\$\s?\d|subject to change|hyderabad\s+pune|nairobi|www\.|http",
    re.I,
)
BULLET = re.compile(r"^[\s➢•●▪■◆\-–*>]+|^\(?\d{1,2}[.)]\s+")
# Table units that sometimes sit in their own column before the per-model values.
UNITS = {"mm", "cm", "inch", "inches", "in", "n", "kn", "kg", "kw", "hp", "m", "mtr", "mtrs", "ltr", "ltrs",
         "sec", "min", "pcs", "sheets", "%", "v", "hz", "rpm", "m/min", "pcs/min", "sheets/hr", "ton", "tons"}
# Column headers and bare units are not specifications.
NOT_A_LABEL = {"model", "models", "unit", "units", "inch", "inches", "mm", "cm", "type", "item", "description", "sr", "s.no", "no"}


def doc_map():
    text = DOC_MAP.read_text()
    return dict(re.findall(r"'([a-z0-9-]+)':\s*\{\s*file:\s*'([^']+)'", text))


def clean(s):
    s = BULLET.sub("", s)
    s = s.replace(" ", " ").replace("’", "'").replace("“", '"').replace("”", '"')
    return re.sub(r"\s+", " ", s).strip(" .:-")


def extract(pdf: Path):
    raw = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True).stdout
    specs, prose = [], []
    for line in raw.splitlines():
        if not line.strip() or DROP.search(line):
            prose.append("")
            continue
        # Specification rows: a short label, then two or more spaces (or a colon), then a value with a figure.
        cells = [c for c in re.split(r"\s{2,}|\s*:\s+", line.strip()) if c.strip()]
        label = clean(cells[0]) if cells else ""
        values = [clean(c) for c in cells[1:4] if clean(c)]
        if (
            len(cells) >= 2
            and 2 <= len(label) <= 42
            and re.search(r"[a-zA-Z]{3}", label)
            and not re.search(r"\d{3,}", label)
            and values
            and any(re.search(r"\d", v) for v in values)
            and len(" ".join(values)) <= 90
        ):
            if label.lower() in NOT_A_LABEL or label.startswith("(") or values[0].lower() in {"unit", "units"}:
                prose.append("")
                continue
            if len(values) > 1 and (values[0].lower() in UNITS or not re.search(r"\d", values[0])):
                # First column is the unit (or a note in brackets), the rest are per-model figures.
                unit = "" if values[0].startswith("(") else " " + values[0]
                value = " / ".join(dict.fromkeys(values[1:])) + unit
            else:
                value = values[0] if len(set(values)) == 1 else " / ".join(dict.fromkeys(values))
            if value.strip().lower() == label.strip().lower():
                prose.append("")
                continue
            specs.append([label[:1].upper() + label[1:], value])
            prose.append("")
            continue
        prose.append(line.strip())

    # Plain sentences from what's left.
    text = re.sub(r"-\s+\n?(?=[a-z])", "", " ".join(prose))
    text = text.replace("•", ". ").replace("●", ". ").replace("➢", ". ")  # bullet lists become separate points
    # Brochure filler and bare headings carry no information.
    text = re.sub(r"(?i)\b(product description|technical specifications?|features\s*(and|&)?\s*advantages|salient features|standard accessories)\b[:.]?", ". ", text)
    text = re.sub(r"\s+", " ", text)
    sentences = []
    for sentence in re.split(r"(?<=[.!?;])\s+(?=[A-Z0-9])", text):
        s = clean(sentence)
        s = re.sub(r"[;,]?\s*\d{1,2}\.?$", "", s).strip(" ;,.")          # trailing list numbers
        s = re.sub(r"^(?:[A-Z0-9&/()\-]{2,}\s+){2,}(?=[A-Z][a-z])", "", s)  # ALL-CAPS heading glued on
        s = re.sub(r"\b(\w+)(?:[.\s]+\1\b)+", r"\1", s)               # "required. required." -> "required"
        if re.search(r"(?i)\brequired$", s) or len(s.split()) < 6:      # leftover table cells, fragments
            continue
        words = re.findall(r"[a-z]+", s.lower())
        letters = sum(ch.isalpha() for ch in s)
        repetitive = bool(words) and len(set(words)) / len(words) < 0.55
        salesy = re.search(r"(?i)\bwe (are|have been) (offering|providing|manufacturing)|optimum grade|gold standard|go to choice", s)
        if salesy:
            continue
        if 40 <= len(s) <= 230 and letters / max(len(s), 1) > 0.7 and not repetitive and not DROP.search(s):
            sentences.append(s[:1].upper() + s[1:] + ".")

    def dedupe(items, key):
        seen, out = set(), []
        for item in items:
            k = key(item)
            if k not in seen:
                seen.add(k)
                out.append(item)
        return out

    specs = dedupe(specs, lambda p: p[0].lower())[:14]
    sentences = dedupe(sentences, lambda s: s.lower()[:60])[:6]
    return {"specs": specs, "notes": sentences}


def main():
    mapping = doc_map()
    knowledge, empty = {}, []
    for product_id, file in sorted(mapping.items()):
        pdf = CATALOGUES / file
        if not pdf.exists():
            continue
        entry = extract(pdf)
        if entry["specs"] or entry["notes"]:
            knowledge[product_id] = entry
        else:
            empty.append(file)
    OUT.write_text(json.dumps(knowledge, ensure_ascii=False, indent=1) + "\n")
    print(f"{len(knowledge)} machines written to {OUT.relative_to(ROOT)}", file=sys.stderr)
    if empty:
        print("no usable text in: " + ", ".join(empty), file=sys.stderr)


if __name__ == "__main__":
    main()
