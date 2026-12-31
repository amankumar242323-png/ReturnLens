# ReturnLens

**Reverse pickup decisions and warehouse review** · Aman Kumar · MCA, IIIT Vadodara

What should happen when the returned product looks correct but its unit ID differs? ReturnLens records dispatch evidence, compares the pickup, ranks cases, and gives an inspector the final review. The app also handles wrong-delivery claims, missing units, repeated returns, missing accessories and visible wear.

This is an educational project with fictional examples. The marketplace names illustrate four sales channels. There is no affiliation, marketplace API, real payout, or finding of misconduct.

## Run in one step

Open **Open_ReturnLens.html** in a modern desktop browser. It includes the model, interface and video sample. Read [START_HERE.txt](START_HERE.txt) for a Hinglish walkthrough. The **Project guide** in the dashboard opens sample returns.

1. In **New return**, select **Item swap · Headphones** and continue. Compare the serials.
2. Select **Assess return** and expand the score explanation. Save it to **Warehouse QC**.
3. Record an inspection result and a note. Check **Activity log**, reopen the case or export it.
4. Repeat with **Matching unit · Mouse** and switch between the two photo pair buttons. Try the packing clip on a headphones return.
5. Use **Model lab** to adjust inspection capacity and hypothetical costs. The demo dashboard and test benchmark use separate data.

## Run with a local database

Recommended environment is Python 3.12. On Windows, extract the whole project and open **Start_Windows.bat**. The first run installs dependencies in a project environment. For a manual installation use the commands below from this directory.

```sh
python -m venv .venv
```

Activate with `.venv\Scripts\activate.bat` in Windows Command Prompt or `source .venv/bin/activate` on macOS and Linux. Then run

```sh
python -m pip install -r requirements.txt
python start.py
```

Open [the dashboard](http://127.0.0.1:8040/) or [interactive API docs](http://127.0.0.1:8040/docs). The header shows **SQLite**. Press Ctrl+C in the terminal to stop. The optional `--no-browser` switch leaves the browser closed. To read printed IDs from cropped photos, install Tesseract with English data and make `tesseract` available on PATH. Manual input is always available. A compatible browser may recognize machine-readable labels directly.

| Edition | Persistence | Evidence |
| --- | --- | --- |
| Hosted page or offline HTML | IndexedDB for that origin and profile, or a visible session-only warning | Local comparison and browser-dependent barcode reading |
| Python local | `data/reviews.sqlite3` or the path in `RETURNLENS_DB` | Same comparison, optional Tesseract on localhost |

Profiles and editions do not sync. Each new demo case is fictional. Hide sample data to view only your own entries. Keep test data free of names, addresses, faces and real unit identifiers. Only the case ID, summary fields and latest note are included in case exports. Activity exports list all notes. Do not enter sensitive notes.

## Reproduce the study

The fitted model ships with the app. To retrain with Python 3.12, install the ML requirements inside the environment first. The commands regenerate metrics and replace both copies of the model. Restart the local app and reload after rebuilding.

```sh
python -m pip install -r requirements-ml.txt
python -m ml.train
python bundle.py
python -m ml.batch samples/pickups.csv --capacity 3 --output reports/ranked.csv
python -m unittest discover -s tests -v
node --test tests/engine.test.js
```

Use Node 20+ for the JavaScript suite and cross-runtime test. The web app itself needs no Node installation. Run notebooks with a Python kernel in Jupyter or Colab. The notebooks are learning exercises. The reproducible application build starts in `ml/train.py`.

## Results on the held-out simulation

Each model can review the same 500 of 10,000 returns. Exactly 200 contain a missing or different unit. The reported precision and recall describe the ranking experiment before operational overrides.

| Ranking method | Issues found | Matches held | Missed | Precision | Recall | Average precision |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Rule | 135 | 365 | 65 | 27.0% | 67.5% | 0.403 |
| History only | 26 | 474 | 174 | 5.2% | 13.0% | 0.035 |
| Pickup checks | 148 | 352 | 52 | 29.6% | 74.0% | 0.586 |
| Checks + photo | 151 | 349 | 49 | 30.2% | 75.5% | 0.635 |
| All inputs, logistic | 152 | 348 | 48 | 30.4% | 76.0% | 0.649 |
| Random forest | 153 | 347 | 47 | 30.6% | 76.5% | 0.703 |

The app uses calibrated logistic regression for inspectable contributions and the same small inference function in both runtimes. The forest ranked one additional issue in the simulation. With a fixed 5% score threshold alone, logistic regression selected 385 returns and caught 150 issues. The live interface adds explicit checks for physical evidence and complaints. Neither benchmark measures that combined policy on actual customer returns.

## Source map

| Location | Purpose |
| --- | --- |
| `dist/engine.js` | History, image descriptors, model, explanations, routing and sample data |
| `dist/index.html`, `style.css`, `art.js` | Responsive interface, icons and original product illustrations |
| `dist/app.js`, `forms.js`, `store.js` | Dashboard, intake, media capture, review, history, exports and storage |
| `backend/` | FastAPI, validation, SQLite transactions, OCR and scoring |
| `ml/` | Deterministic simulation, training, evaluation, export and batch scoring |
| `reports/` | 60,000 synthetic rows in compressed CSV, model, benchmarks, calibration, segments and test logs |
| `samples/` | Valid input CSV, training schema sample and four-second WebM |
| `tests/` | Python integration and JavaScript tests |
| `notebooks/` | Introductory and full study notebooks |
| [Workflow](docs/Workflow.md) | Data definitions, routing, API examples, limitations and viva notes |

After changing browser code, run `python bundle.py`. This embeds the WebM and rebuilds the self-contained HTML. Edit the files in `dist` instead of editing the assembled page. The static deployable directory is `dist`.

## Optional local container

```sh
docker build -t returnlens .
docker run --rm -p 127.0.0.1:8040:8040 -v returnlens_data:/app/data returnlens
```

The image includes the API and Tesseract. The volume persists the SQLite file. Use the local address shown above. Keep the service on your own machine. It has no multi-user authentication, shared access controls, tamper-proof audit system or payment integration.
