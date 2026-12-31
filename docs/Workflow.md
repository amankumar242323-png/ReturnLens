# ReturnLens workflow and model card

## From pickup to decision

Suppose a pair of wireless headphones costs ₹5,499. The dispatch ID reads RL704824 and the returned ID reads RL704824B. The pickup weighs 469 g against 510 g at dispatch. The unit looks similar, but a second scan is advisable. The built-in swap case generates about 82.2% simulated discrepancy risk. A different serial routes the item to warehouse review even without the model. The discrepancy can arise at dispatch, delivery, pickup or later in transit.

| Step | What the operator does | What the system records |
| --- | --- | --- |
| 1. Dispatch reference | Enter product, amount, original unit ID and packed weight. Select a clear product photo or a frame before sealing. | Reference values and compressed image |
| 2. Return request | Select reason and channel. Enter earlier orders and return counts or look up a test alias. | Snapshot from before this request |
| 3. Reverse pickup | Verify the main unit, returned ID, comparable weight, seal, accessories and visible condition. Capture the second view. | Computed ID match, relative weight gap, image similarity and missing evidence |
| 4. Assess | Review the risk explanation, physical signals and proposed next action. | A stored route, initial event and a simulated approval when eligible |
| 5. Inspect | Recheck the handoff, use Update evidence if needed, then record the finding with a note and optional photo. | Verified match, confirmed discrepancy or inconclusive result |
| 6. Follow up | Use Reopen case for corrections. Check the activity log and filter or export a CSV. | A new event and revision for every saved change |

Updating evidence replaces the current input snapshot and adds a summary event. Old input images are not versioned. Inspectors can re-open any resolved case including a simulated approval. A confirmed discrepancy calls for investigation. The app never accuses a customer.

## Decision priority

The first matching row wins. The lab slider changes an experiment only.

| Priority | Evidence | Recommendation |
| --- | --- | --- |
| 1 | Customer reports receiving the wrong item or an empty box | Delivery review |
| 2 | Main item absent, serial differs, accessories missing, visible wear concern, broken seal, or absolute weight gap at least 20% | Warehouse QC |
| 3 | Unclear main item, missing weight, unknown serial outside fashion, poor image or visual similarity below 0.65 | Verify pickup |
| 4 | Estimated discrepancy probability at least 0.05 | Warehouse QC |
| 5 | Remaining cases | Fast refund, simulated |

A missing original ID means the ID check is unknown. Fashion often lacks a unique device serial, so the ID check is optional for fashion. A missing optional image contributes a missingness flag. An unusable view triggers verification. Unknown optional accessory, seal and condition fields alone do not force review. These are example policies for a teaching project.

**Wardrobing** needs human inspection of wear, tags and condition. Choose Visible wear · Shoes. A similar image can coexist with reasons for extra inspection. The model is trained to predict a missing or different unit. It cannot authenticate products or establish wear from a single photo.

## Inputs and history

| API fields | Meaning |
| --- | --- |
| `product`, `amount` | Required non-empty product and whole rupees |
| `category`, `channel`, `reason` | UI categories, example marketplaces and complaint routing |
| `customer` | Optional test alias containing letters, digits or underscore, up to 32 characters |
| `orders`, `returns`, `week`, `issues` | Prior delivered orders, earlier return requests, earlier requests in seven days and known prior discrepancies |
| `pincode` | Optional six-digit test area. The form displays prior personal cases with a completed manual match or discrepancy in the last 30 days. New, inconclusive, automatically approved and sample cases are excluded. |
| `unit`, `original`, `observed` | Present, Absent or Unclear and the two unit IDs. Input is trimmed and compared case-insensitively. |
| `sent`, `back` | Integer grams. Use the same packaging convention. Missing values stay unknown. |
| `sim`, `quality` | Visual similarity from 0 to 1 or null and source quality. The UI computes it locally. The API accepts a computed summary. |
| `accessories`, `condition`, `seal` | Manual checks recorded by the pickup agent |
| `pack`, `pickup`, `events[].photo` | Optional JPEG data URIs in saved records |

The alias lookup uses earlier user-entered cases only, excludes the current case and inspects outcomes known before the pickup. Enter total prior delivered orders from a separate source. Looking up an alias replaces the three return counts with local history. A real system needs a complete historical ledger. Both an alias and the PIN stay out of the model. Sharing a delivery route alone cannot justify delaying a refund.

## How the model works

1. `ml/train.py` builds six simulated 10,000-row batches with 200 discrepancies each. Events include missing units, lookalikes, different products and changes after pickup. The simulation defines the prevalence and evidence quality. Label `issue=1` means that warehouse inspection finds a missing or different main unit.
2. The first 30,000 rows fit a median imputer, standardization and logistic regression. The next 10,000 fit a sigmoid calibrator. Another 10,000 validate the decision threshold. The final 10,000 provide the held-out comparison. Gaps between batches allow earlier labels to resolve. Return IDs and future outcomes are excluded from the feature matrix.
3. Eleven inputs cover order count, prior return ratio, no-history flag, seven-day requests, prior issues, different or unknown serial, absent main unit, relative weight gap, image similarity and unavailable photo pair. Relative gap equals `abs(sent - back) / sent`. The model uses training medians when weight or similarity is missing.
4. Standardization and calibration are combined into one intercept and weight vector. The browser and Python compute `p = 1 / (1 + exp(-(intercept + weights · x)))`. Each explanation shows how an input shifts the log-odds relative to its training median. These are associations.
5. The demonstration assumes ₹50 per inspection and ₹1,000 of incremental benefit per detected discrepancy. A break-even probability of 5% is compared with the capacity cutoff on validation data. The larger value is frozen. The separate ranking experiment always selects a fixed number of cases. Net benefit in the lab equals issues found times benefit minus inspections times cost. Actual costs and savings are unknown.

The simulation uses a generated photo feature. For user-provided images, the app downsizes the product view, examines a central 96 × 96 area and compares colour histograms, local brightness and edges. It reduces the influence of uniform backgrounds. Similarity weights are 52%, 20% and 28% respectively. A blank image or very small view is unusable. The descriptor is a heuristic. Lighting, angle, lookalikes and packaging affect it. Comparable weight and a unique serial can help when the photos look alike.

A packing clip is decoded on the device. The operator pauses it and selects one frame. Only a compressed JPEG is saved. A single frame cannot verify a continuous chain of custody. The built-in clip is an illustration. Uploaded images accept JPG, PNG and WebP up to 12 MB. Video playback depends on browser codecs and the size limit is 85 MB. If a clip fails, use a clear still. Inspect OCR and barcode suggestions before accepting them.

## API and batch examples

Start the local service using the README. At [API docs](http://127.0.0.1:8040/docs), choose POST `/api/score` and use the following body with **Try it out**.

```json
{
  "product": "Studio wireless headphones",
  "category": "Audio",
  "channel": "Flipkart",
  "amount": 5499,
  "reason": "Defective product",
  "orders": 24,
  "returns": 9,
  "week": 3,
  "issues": 1,
  "original": "RL704824",
  "observed": "RL704824B",
  "unit": "Present",
  "sent": 510,
  "back": 469,
  "sim": 0.84,
  "quality": "Sample"
}
```

Expected output includes `"route": "Warehouse QC"`, `"serial": "Different"`, a probability around 0.82155 and the numeric inputs. The scoring endpoint is stateless. No record is saved until a case is submitted.

| Method and path | Behaviour |
| --- | --- |
| GET `/api/health` | Check service, local count and OCR availability |
| POST `/api/score` | Validate inputs and return a score, policy and features |
| GET `/api/cases` | Read locally saved cases and overrides |
| POST `/api/cases` | Save with revision 0 or append to the current revision. Stale writes and changes to prior events return HTTP 409. |
| POST `/api/ocr` | Provide `image` as a JPEG data URI. Check the suggested text manually. |
| DELETE `/api/cases/{case_id}` | Remove a user-created case, including evidence |

Use [pickups.csv](../samples/pickups.csv) as the template for `python -m ml.batch samples/pickups.csv --capacity 3 --output reports/ranked.csv`. IDs must be unique. Only fields known at pickup are accepted. The top-k flag is a pure ranking experiment. Always check the route column for delivery disputes, missing information and mandatory inspection. The batch tool leaves the database untouched.

## Evaluation and viva

- **Why is 98% accuracy inadequate?** Clearing every test case gives 98% accuracy while missing all 200 discrepancies.
- **What did the app's model find?** At 500 checks it found 152 discrepancies. Precision is 152 / 500 and recall is 152 / 200. It also held 348 matching returns and missed 48 discrepancies. Rules found 135 with the same capacity.
- **Why keep a human reviewer?** Measurement errors, genuine wrong deliveries, missing evidence and swaps after pickup can produce similar observations. Customer intent is never a training label.
- **What changed when photos were added?** In the synthetic comparison, pickup checks caught 148 cases. Checks plus the simulated photo feature caught 151. This cannot establish the real-world value of the visual algorithm.
- **What needs testing before real use?** Collect consented, paired product evidence and adjudicated warehouse outcomes. Audit a random sample of fast refunds to measure missed issues. Check calibration, review delays, appeal reversals, drift and false holds by category and history. Run in shadow mode first. Add authentication, access limits, evidence retention, audit controls and independent operational review.

[Benchmarks](../reports/benchmarks.csv), [calibration](../reports/calibration.csv) and [segment checks](../reports/segments.csv) are generated from the same held-out batch. Sample dashboard cases are generated separately for interface practice. Decisions entered in the UI never retrain the model automatically.
