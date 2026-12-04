# Tags every sentence of a language's snapshot with a part-of-speech tagger and lemmatiser trained on the language's
# Universal Dependencies treebank (spaCy), so the deck build knows which word each form is in that sentence: "mine"
# in "Det er en mine" is the noun, in "De var mine" a form of "min". Run by fetch.ts, never by the build or CI.
#
#   python3 tag.py <sources dir> <spaCy model>
#
# Reads sentences.tsv.gz (id, text, ...) and writes tagged.tsv.gz: one line per sentence, the id, then its words as
# "start,length,lemma,UPOS" separated by tabs (punctuation and spaces left out). Deterministic for a given model.
import gzip
import sys

import spacy

src, model = sys.argv[1], sys.argv[2]
nlp = spacy.load(model, exclude=["ner"])
rows = []
with gzip.open(f"{src}/sentences.tsv.gz", "rt", encoding="utf-8") as f:
    for line in f:
        cols = line.rstrip("\n").split("\t")
        rows.append((cols[0], cols[1]))

out = []
for (sid, _), doc in zip(rows, nlp.pipe((t for _, t in rows), batch_size=256)):
    words = [f"{t.idx},{len(t.text)},{t.lemma_.replace(',', ' ').replace(chr(9), ' ')},{t.pos_}" for t in doc if t.pos_ not in ("PUNCT", "SPACE", "SYM")]
    out.append("\t".join([sid, *words]))

with open(f"{src}/tagged.tsv.gz", "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", compresslevel=9, mtime=0, filename="") as g:
    g.write(("\n".join(out) + "\n").encode("utf-8"))
print(f"tagged.tsv.gz: {len(out)} rows ({model} {nlp.meta['version']})")
