"""Score and rank pickup snapshots without training or changing the case database."""
import argparse
import csv
import re
from pathlib import Path
from backend.scoring import Pickup, evaluate


def rank(source: Path, capacity: int):
    if capacity < 0:
        raise ValueError("Capacity must be nonnegative")
    scored = []
    seen = set()
    with source.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        columns = reader.fieldnames or []
        if not {"id", "product", "amount"} <= set(columns) or len(set(columns)) != len(columns):
            raise ValueError("Need unique headers including id, product and amount")
        if set(columns) - set(Pickup.model_fields) - {"id"}:
            raise ValueError("Unexpected field in pickup sheet")
        for n, row in enumerate(reader, 2):
            key = row.pop("id", "") or ""
            if not re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9._-]{0,38}", key) or key in seen:
                raise ValueError(f"Invalid or duplicate ID on line {n}")
            seen.add(key)
            if None in row or None in row.values():
                raise ValueError(f"Column count mismatch on line {n}")
            values = {k:v.strip() for k,v in row.items() if v.strip()}
            try:
                for k in ("amount","sent","back","orders","returns","week","issues"):
                    if k in values:
                        values[k] = int(values[k])
                if "sim" in values:
                    values["sim"] = float(values["sim"])
                result = evaluate(Pickup.model_validate(values))
            except ValueError as exc:
                raise ValueError(f"Invalid pickup on line {n}. {exc}") from exc
            scored.append((key,result["score"],result["route"],result["serial"]))
    scored.sort(key=lambda x: (-x[1],x[0]))
    return [(n,key,round(p,9),route,serial,int(n<=capacity))
            for n,(key,p,route,serial) in enumerate(scored,1)]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("input",type=Path)
    cli.add_argument("--capacity",type=int,default=500)
    cli.add_argument("--output",type=Path,default=Path("reports/ranked.csv"))
    a = cli.parse_args()
    if a.output.resolve() == a.input.resolve():
        cli.error("Choose a different output file")
    try:
        rows = rank(a.input,a.capacity)
        a.output.parent.mkdir(parents=True,exist_ok=True)
        with a.output.open("w",encoding="utf-8",newline="") as f:
            writer = csv.writer(f)
            writer.writerow(["rank","id","probability","route","serial_check","in_top_k"])
            writer.writerows(rows)
    except (OSError,ValueError) as exc:
        cli.error(str(exc))
    print(f"Scored {len(rows)} returns. Wrote {a.output}")


if __name__ == "__main__":
    main()
