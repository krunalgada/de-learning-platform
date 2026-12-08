"""Work out every number the M12 (Gen AI) lessons quote, and write m12-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m12_expected.py                      # writes m12-expected.json next to this file
    python m12_expected.py --out other.json     # writes somewhere else

It reads only the generated files (sql/m12 scripts, products.csv, depots.csv).
The small hand-made examples (vectors, two ranked lists, test questions) are
written out below: the reference SQL must use the same values.

Nothing here comes from an AI model. Search quality and model replies differ from
run to run, so no number about them is stored.
"""

import argparse
import csv
import json
import math
import re
from fractions import Fraction
from pathlib import Path

HERE = Path(__file__).resolve().parent
CHUNK_SIZE = 500
RRF_K = 60

COMPANIES = {
    "freshmart": {
        "inbox": "review_inbox", "pages": "catalogue_pages", "judgements": "search_judgements",
        "id": "review_id", "field": "product",
        "names": ("products.csv", "product_id", "product_name"),
        "order_ref": r"FM-\d{6}", "word": "bruised",
        "axes": ["sweet", "crunchy", "juicy"],
        "items": [("Apples", [6, 8, 6]), ("Bananas", [8, 1, 2]), ("Carrots", [3, 9, 3]),
                  ("Grapes", [7, 3, 8]), ("Cucumber", [1, 6, 9]), ("Mango", [9, 1, 7])],
        "query": [8, 3, 6],
        "keyword": [12, 47, 5, 88, 23],
        "vector": [47, 91, 12, 30, 5],
        "questions": [("Can I return an opened item?", "Returns"),
                      ("Can I order online and collect in the store?", "Click and collect"),
                      ("What time do the shops open on a Sunday?", "Opening hours")],
        "out_of_scope": "Do you sell car insurance?",
    },
    "swiftship": {
        "inbox": "feedback_inbox", "pages": "policy_pages", "judgements": "feedback_judgements",
        "id": "feedback_id", "field": "depot",
        "names": ("depots.csv", "depot_id", "depot_name"),
        "order_ref": r"SS-\d{8}", "word": "damaged",
        "axes": ["fast", "careful", "friendly"],
        "items": [("Same day", [9, 4, 3]), ("Next day", [7, 5, 5]), ("Economy", [2, 4, 5]),
                  ("Fragile care", [3, 9, 5]), ("Signature", [4, 8, 8]), ("Doorstep help", [2, 6, 9])],
        "query": [7, 8, 4],
        "keyword": [31, 8, 64, 19, 2],
        "vector": [8, 55, 2, 31, 70],
        "questions": [("What happens if my parcel arrives damaged?", "Claims for damage"),
                      ("Do you deliver on Saturdays?", "Saturday delivery"),
                      ("Can I change the delivery address after booking?", "Address changes")],
        "out_of_scope": "Can you help me renew my passport?",
    },
}


def read_script(path):
    """The rows of one generated INSERT script, as lists of str and int."""
    text = path.read_text(encoding="ascii")
    body = text.split("FROM (VALUES\n", 1)[1].rsplit("\n) AS v (", 1)[0]
    body = body.replace("' + NCHAR(10) + N'", "\n")
    token = re.compile(r"N'((?:[^']|'')*)'|(-?\d+)|([()])")
    rows, row = [], None
    for text_value, number, bracket in token.findall(body):
        if bracket == "(":
            row = []
        elif bracket == ")":
            rows.append(row)
        elif number:
            row.append(int(number))
        else:
            row.append(text_value.replace("''", "'"))
    return rows


def distance(a, b):
    """Optimal string alignment distance, ignoring case."""
    a, b = a.lower(), b.lower()
    two_back, back = None, list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        row = [i] + [0] * len(b)
        for j in range(1, len(b) + 1):
            row[j] = min(back[j] + 1, row[j - 1] + 1, back[j - 1] + (a[i - 1] != b[j - 1]))
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                row[j] = min(row[j], two_back[j - 2] + 1)
        two_back, back = back, row
    return back[-1]


def tokens(text):
    return set(t for t in re.split(r"[^A-Za-z0-9]+", text.lower()) if t)


def places(value, n=3):
    return f"{value:.{n}f}"


def vectors_by_hand(spec):
    query = spec["query"]
    norm = lambda v: math.sqrt(sum(x * x for x in v))
    dot = lambda a, b: sum(x * y for x, y in zip(a, b))
    measures = {
        "cosine": lambda v: 1 - dot(v, query) / (norm(v) * norm(query)),
        "euclidean": lambda v: math.dist(v, query),
        "dot": lambda v: -dot(v, query),  # SQL returns the negative dot product
    }
    orders = {}
    for name, measure in measures.items():
        values = [round(measure(v), 3) for _, v in spec["items"]]
        assert len(set(values)) == len(values), f"tie in {name} {values}"
        orders[name] = [n for n, v in sorted(spec["items"], key=lambda item: measure(item[1]))]
    nearest = dict(spec["items"])[orders["cosine"][0]]
    return {
        "axes": spec["axes"],
        "items": [{"name": n, "vector": v} for n, v in spec["items"]],
        "query": query,
        "cosine_order": orders["cosine"],
        "euclidean_order": orders["euclidean"],
        "dot_order": orders["dot"],
        "query_norm": places(norm(query)),
        "first_cosine_distance": places(measures["cosine"](nearest)),
    }


def rrf(spec):
    scores = {}
    for ranked in (spec["keyword"], spec["vector"]):
        for rank, item in enumerate(ranked, start=1):
            scores[item] = scores.get(item, 0) + Fraction(1, RRF_K + rank)
    order = sorted(scores, key=lambda i: (-scores[i], i))
    return {"k": RRF_K, "keyword": spec["keyword"], "vector": spec["vector"],
            "fused": [{"id": i, "score": places(float(scores[i]), 4)} for i in order]}


def company(name, spec):
    folder = HERE / name / "sql" / "m12"
    file_name, id_column, name_column = spec["names"]
    with open(HERE / name / file_name, newline="", encoding="ascii") as f:
        known = {r[name_column].lower(): (int(r[id_column]), r[name_column]) for r in csv.DictReader(f)}

    inbox = read_script(folder / f"{spec['inbox']}.sql")
    not_json = bad_rating = unknown = unmatched = 0
    final, matched = {}, []
    for _, _, payload in inbox:
        try:
            review = json.loads(payload)
        except json.JSONDecodeError:
            not_json += 1
            continue
        if not 1 <= review["rating"] <= 5:
            bad_rating += 1
            continue
        typed = review[spec["field"]]
        if typed.lower() not in known:
            unknown += 1
            scored = sorted((distance(typed, n), n) for n in known)
            if scored[0][0] > 2 or scored[1][0] == scored[0][0]:
                unmatched += 1
                continue
            key_id, real = known[scored[0][1]]
            matched.append((review[spec["id"]],
                            {"typed": typed, "product_id": key_id, "product_name": real, "edit_distance": scored[0][0]}))
        final[review[spec["id"]]] = review["text"]

    order = sorted(final)
    has = lambda pattern: [i for i in order if re.search(pattern, final[i])]
    emails = has(r"[A-Za-z0-9._%+-]+@example\.com")
    # At the end of L03 the misspelled rows are not loaded yet.
    loaded = set(final) - {item_id for item_id, _ in matched}
    at_l03 = lambda ids: len(loaded.intersection(ids))

    judged = {}
    for query_id, query_text, item_id in read_script(folder / f"{spec['judgements']}.sql"):
        judged.setdefault((query_id, query_text), []).append(item_id)
    judgements = [{
        "query_id": query_id,
        "query_text": query_text,
        "relevant_count": len(ids),
        "relevant_without_keyword": sum(1 for i in ids if not tokens(final[i]) & tokens(query_text)),
    } for (query_id, query_text), ids in sorted(judged.items())]

    # Five of the six themes have a test query. What is left is the sixth
    # (price_value for FreshMart, easy_tracking for SwiftShip).
    resync = min(set(final) - {i for ids in judged.values() for i in ids})

    pages = read_script(folder / f"{spec['pages']}.sql")
    titles = {title for _, title, _ in pages}
    assert all(title in titles for _, title in spec["questions"])

    return {
        "inbox": {"rows": len(inbox), "not_json": not_json, "bad_rating": bad_rating, "unknown_product": unknown,
                  "loaded": len(inbox) - not_json - bad_rating - unknown},
        "redact": {"with_email": len(emails), "with_phone": len(has(r"07700 900\d{3}")),
                   "with_order_ref": len(has(spec["order_ref"])), "example_review_id": emails[0]},
        "redact_at_l03": {"with_email": at_l03(emails), "with_phone": at_l03(has(r"07700 900\d{3}")),
                          "with_order_ref": at_l03(has(spec["order_ref"]))},
        "fuzzy": {"matched": len(matched), "unmatched": unmatched, "example": min(matched, key=lambda m: m[0])[1]},
        "final_reviews": len(final),
        "full_text": {"word": spec["word"],
                      "contains_count": sum(1 for text in final.values() if spec["word"] in tokens(text))},
        "vectors_by_hand": vectors_by_hand(spec),
        "catalogue": {"pages": len(pages), "chunk_size": CHUNK_SIZE,
                      "chunks": sum(math.ceil(len(body) / CHUNK_SIZE) for _, _, body in pages)},
        "judgements": judgements,
        "resync": {"review_id": resync, "rows_reembedded": 1},
        "rrf_demo": rrf(spec),
        "rag": {"questions": [{"text": q, "expected_page_title": t} for q, t in spec["questions"]],
                "out_of_scope": spec["out_of_scope"]},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--out", type=Path, default=HERE / "m12-expected.json", help="file to write")
    args = parser.parse_args()
    result = {name: company(name, spec) for name, spec in COMPANIES.items()}
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="ascii", newline="\n")


if __name__ == "__main__":
    main()
