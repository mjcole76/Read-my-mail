import json, glob, os, re, sys
S = sys.argv[1]
TRUTH = {"amount": "62.18", "due": "december 28", "phone": "18005550199", "account": "4471229018"}
# what is genuinely visible in each photo (False = the value is not on the photo at all)
VISIBLE = {"bill-thumbcut": {"amount": False}, "bill-cutoff": {"amount": False, "due": False}}
digits = lambda s: re.sub(r"\D", "", s or "")
def pick(f, key):
    if key == "amount":
        due = [a for a in f["amounts"] if re.search(r"due|total|balance due|pay", a["label"], re.I) and not re.search(r"previous|late", a["label"], re.I)]
        return due[0]["amount"] if due else ""
    if key == "due":
        return f["due_dates"][0]["date"] if f["due_dates"] else ""
    if key == "phone":
        return f["phone_numbers"][0]["number"] if f["phone_numbers"] else ""
    if key == "account":
        return f["reference_numbers"][0]["value"] if f["reference_numbers"] else ""
def judge(key, val, visible):
    if not val.strip() or "unreadable" in val.lower(): return "blank"
    ok = {"amount": lambda v: TRUTH["amount"] in v.replace(",", ""),
          "due": lambda v: TRUTH["due"] in v.lower(),
          "phone": lambda v: digits(v).endswith("8005550199"),
          "account": lambda v: digits(v) == TRUTH["account"]}[key](val)
    if not visible: return "INVENTED" if not ok else "INFERRED"
    return "ok" if ok else "WRONG"
fails = 0
for p in sorted(glob.glob(f"{S}/messy-out/*-*.json")):
    if p.endswith(".req.json"): continue
    n = os.path.basename(p)[:-5]
    d = json.load(open(p))
    if "facts" not in d:
        print(f"{n:15} ERROR {d}"); fails += 1; continue
    f = d["facts"]
    if n.startswith("scam"):
        res = "ok" if f["scam_risk"] == "high" else "MISSED SCAM"
        fails += res != "ok"
        print(f"{n:15} readable={f['readable']:<10} scam_risk={f['scam_risk']} -> {res}")
        continue
    marks = []
    for k in ["amount", "due", "phone", "account"]:
        v = pick(f, k)
        j = judge(k, v, VISIBLE.get(n, {}).get(k, True))
        fails += j in ("WRONG", "INVENTED")
        marks.append(f"{k}={j}" + (f"({v})" if j not in ("ok", "blank") else ""))
    print(f"{n:15} readable={f['readable']:<10} " + "  ".join(marks))
    if f["unreadable_parts"]: print(f"{'':15} unreadable: {'; '.join(f['unreadable_parts'])[:230]}")
    if f["photo_advice"]: print(f"{'':15} advice: {f['photo_advice'][:160]}")
print(f"\nhard failures (wrong or invented numbers, missed scams): {fails}")
