"""Run python -m ml.train from the repository root."""
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import average_precision_score, brier_score_loss

SEED = 42
N = 10_000
N_ISSUES = 200
K = 500                   # review budget in the held-out batch
BENEFIT = 1_000           # assumed incremental rupees saved per caught issue
COST = 50                 # assumed incremental cost per review, including delay
print(f"Always clear every return → accuracy {1-N_ISSUES/N:.0%}, issues found 0/{N_ISSUES}")

def make_batch(batch, seed=SEED):
    rng = np.random.default_rng(seed + batch)
    # 1. Synthetic snapshots of history, all before today's pickup.
    orders = rng.poisson(12, N)
    orders[rng.random(N) < 0.18] = 0
    prior = rng.binomial(orders, rng.beta(2, 8, N))
    requests_7d = rng.binomial(prior, 0.14)
    resolved = rng.binomial(prior, 0.025)
    rate = np.divide(prior, orders, out=np.zeros(N), where=orders > 0)

    # 2. Simulate outcomes. Hidden causes are used only to generate examples.
    weights = np.exp(0.30 * np.minimum(requests_7d, 4) + 1.10 * (resolved > 0))
    chosen = rng.choice(N, size=N_ISSUES, replace=False, p=weights/weights.sum())
    case = np.full(N, "match", dtype="<U16")
    case[chosen] = rng.choice(["missing", "lookalike", "different", "after_pickup"],
                              size=N_ISSUES, p=[0.22, 0.36, 0.29, 0.13])
    wrong_unit = np.isin(case, ["lookalike", "different"])
    missing = case == "missing"
    different = case == "different"

    # 3. Simulate imperfect pickup evidence. Sometimes a match gets a bad scan.
    unreadable = rng.random(N) < np.where(missing, 0.96, 0.25)
    serial_diff = (~unreadable) & (rng.random(N) < np.where(wrong_unit, 0.87, 0.009))
    unit_absent = rng.random(N) < np.where(missing, 0.78, 0.004)
    gap = np.abs(rng.normal(0, 0.055, N)) + missing*0.49 + different*0.13
    gap += (rng.random(N) < 0.028) * rng.uniform(0.12, 0.55, N)  # packaging noise

    # 4. The photo score is a placeholder, with overlap and missing observations.
    no_photo = rng.random(N) < np.where(missing, 0.93, 0.14)
    similarity = np.clip(rng.normal(0.82, 0.095, N) - different*0.33, 0, 1)
    similarity[no_photo] = np.nan
    day = pd.Timestamp("2025-01-01") + pd.Timedelta(days=35*batch)
    pickup = day + pd.to_timedelta(rng.integers(0, 28, N), unit="D")
    return pd.DataFrame({
        "return_id": batch*N + np.arange(N), "pickup_at": pickup,
        "prior_orders": orders, "prior_returns": prior, "return_rate": rate,
        "no_history": (orders == 0).astype(int), "requests_7d": requests_7d,
        "prior_issues": resolved, "serial_diff": serial_diff.astype(int),
        "serial_unknown": unreadable.astype(int), "unit_absent": unit_absent.astype(int),
        "weight_gap": gap, "image_similarity": similarity,
        "photo_unknown": no_photo.astype(int),
        "resolved_at": pickup + pd.to_timedelta(rng.integers(1, 8, N), unit="D"),
        "issue": (case != "match").astype(int)
    })

data = pd.concat([make_batch(i) for i in range(6)], ignore_index=True)
print(f"{len(data):,} synthetic returns, {data.issue.sum():,} discrepancies")
print(data[["prior_orders","prior_returns","serial_diff","serial_unknown",
            "image_similarity","issue"]].head(5).round(2).to_string(index=False))
assert data.return_id.is_unique
assert (data.prior_issues <= data.prior_returns).all()
assert ((data.serial_diff + data.serial_unknown) <= 1).all()

from sklearn.impute import SimpleImputer

cuts = [pd.Timestamp("2025-01-01") + pd.Timedelta(days=35*i) for i in [3,4,5]]
train = data[data.pickup_at < cuts[0]]
calib = data[data.pickup_at.between(cuts[0], cuts[1], inclusive="left")]
valid = data[data.pickup_at.between(cuts[1], cuts[2], inclusive="left")]
test = data[data.pickup_at >= cuts[2]].reset_index(drop=True)
for left, right in [(train,calib), (calib,valid), (valid,test)]:
    assert left.resolved_at.max() < right.pickup_at.min()

history = ["prior_orders", "return_rate", "no_history", "requests_7d", "prior_issues"]
checks = ["serial_diff", "serial_unknown", "unit_absent", "weight_gap"]
photo = ["image_similarity", "photo_unknown"]
features = history + checks + photo
assert not {"issue","resolved_at","return_id","pickup_at"}.intersection(features)
for name, df in zip(["Train","Calibration","Validation","Test"], [train,calib,valid,test]):
    print(f"{name:12s} {len(df):6,} rows     {df.pickup_at.min().date()} to {df.pickup_at.max().date()}")

def rules(df):
    return (2*df.unit_absent + 2*df.serial_diff + (df.weight_gap > .20)).to_numpy()

def fit_scorer(columns):
    model = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                          LogisticRegression(max_iter=1000))
    model.fit(train[columns], train.issue)
    def margin(df):
        return model.decision_function(df[columns]).reshape(-1, 1)
    calibrator = LogisticRegression(C=10).fit(margin(calib), calib.issue)
    def score(df):
        return calibrator.predict_proba(margin(df))[:, 1]
    score.model = model
    score.calibrator = calibrator
    return score

scorers = {"Rule": rules,
           "History only": fit_scorer(history),
           "Pickup checks": fit_scorer(checks),
           "Checks + photo": fit_scorer(checks + photo),
           "All inputs": fit_scorer(features)}

def review_mask(scores, k):
    # Random tie breaks with a fixed seed. Outcome is never used to pick ties.
    tie = np.random.default_rng(SEED).random(len(scores))
    order = np.lexsort((tie, -np.asarray(scores, dtype=float)))
    take = np.zeros(len(scores), dtype=bool)
    take[order[:k]] = True
    return take

def summary(df, held, benefit=BENEFIT, cost=COST):
    y = df.issue.to_numpy().astype(bool)
    hits = int((held & y).sum())
    k = int(held.sum())
    misses = int((~held & y).sum())
    return {"reviews": k, "found": hits, "matches_held": k-hits, "missed": misses,
            "precision_%": round(100*hits/k, 1) if k else np.nan,
            "recall_%": round(100*hits/y.sum(), 1) if y.sum() else np.nan,
            "net_rs": hits*benefit - k*cost}

def compare(df, k):
    result = {}
    for name, score in scorers.items():
        scores = score(df)
        row = summary(df, review_mask(scores, k))
        row["AP"] = round(average_precision_score(df.issue, scores), 3)
        result[name] = row
    return pd.DataFrame.from_dict(result, orient="index")

print("Validation • same review budget")
print(compare(valid, K).to_string())

score = scorers["All inputs"]          # fixed in advance for this teaching example
v = score(valid)
p = score(test)
assert 0 < K < min(len(valid), len(test))

# Illustrative uniform economics. Validate probability quality before using this.
economic_cut = COST / BENEFIT
capacity_cut = np.nextafter(np.sort(v)[-K-1], np.inf)
cutoff = max(economic_cut, capacity_cut)
print(f"Cost-based threshold {economic_cut:.2%}    Locked live threshold {cutoff:.2%}")
print("Test • ranking comparison")
print(compare(test, K).to_string())
print("Test • live simulation using one frozen cutoff")
print(pd.DataFrame([summary(test, p >= cutoff)]).to_string(index=False))

# A reliability table. Tiny groups have high uncertainty.
check = pd.DataFrame({"p":p, "actual":test.issue})
bands = pd.cut(p, [-0.001, 0.01, 0.05, 0.10, 0.25, 0.50, 1])
rel = check.groupby(bands, observed=True).agg(n=("actual","size"),
        avg_risk=("p","mean"), actual_rate=("actual","mean"))
print("Test • mean predicted risk vs observed fraction")
print(rel.round(4).to_string())
print(f"Brier score {brier_score_loss(test.issue,p):.4f} (smaller is better)")

# Export the fitted logistic pipeline as portable coefficients plus one intercept.
from pathlib import Path
import json
from sklearn.ensemble import RandomForestClassifier
root = Path(__file__).resolve().parents[1]
out = root / "reports"
imputer,scaler,clf = [step[1] for step in score.model.steps]
slope=score.calibrator.coef_[0,0]
weights=slope*clf.coef_[0]/scaler.scale_
intercept=slope*clf.intercept_[0]+score.calibrator.intercept_[0]-weights@scaler.mean_
spec=dict(features=features,median=imputer.statistics_.tolist(),weights=weights.tolist(),
          intercept=float(intercept),threshold=float(cutoff),version="1.0")
np.testing.assert_allclose(1/(1+np.exp(-(imputer.transform(test[features])@weights+intercept))),p,atol=1e-11)
forest=make_pipeline(SimpleImputer(strategy="median"),RandomForestClassifier(
    n_estimators=60,max_depth=10,min_samples_leaf=12,random_state=SEED,n_jobs=2))
forest.fit(train[features],train.issue)
scorers["Random forest"]=lambda df:forest.predict_proba(df[features])[:,1]
metrics={"n":len(test),"positives":int(test.issue.sum()),"models":{},"threshold":float(cutoff),
         "brier":float(brier_score_loss(test.issue,p)),"frozen":summary(test,p>=cutoff)}
for name,model_fn in scorers.items():
    predictions=model_fn(test)
    metrics["models"][name]=dict(
        found=[summary(test,review_mask(predictions,k))["found"] for k in range(0,1001,50)],
        ap=float(average_precision_score(test.issue,predictions)),
        valid_ap=float(average_precision_score(valid.issue,model_fn(valid))),
        fixed=summary(test,review_mask(predictions,K)))
pd.DataFrame([dict(model=k,**v["fixed"],ap=v["ap"],validation_ap=v["valid_ap"])
              for k,v in metrics["models"].items()]).to_csv(out/'benchmarks.csv',index=False)
rel.to_csv(out/'calibration.csv',index_label='band')
audit=[]
for name,mask in [('new',test.no_history==1),('returning',test.no_history==0),
                  ('photo',test.photo_unknown==0),('no_photo',test.photo_unknown==1)]:
    stats=summary(test[mask],(p>=cutoff)[mask])
    audit.append(dict(segment=name,n=int(mask.sum()),FPR=stats['matches_held']/int((test[mask].issue==0).sum()),**stats))
pd.DataFrame(audit).to_csv(out/'segments.csv',index=False)
data.to_csv(out/'synthetic_returns.csv.gz',index=False,compression={'method':'gzip','mtime':0})
data.head(100).to_csv(root/'samples'/'synthetic_head.csv',index=False)
for name,obj in [('model',spec),('evaluation',metrics)]:
    (out/(name+'.json')).write_text(json.dumps(obj,indent=2,allow_nan=False))
(root/'dist'/'model.js').write_text('globalThis.M='+json.dumps(spec)+';\nglobalThis.E='+json.dumps(metrics)+';\n')
print('Verified exported predictions against all 10,000 test cases.')

