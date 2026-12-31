"""Run with python -m unittest discover -s tests -v."""
import base64
from copy import deepcopy
import csv
import gzip
from io import BytesIO
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont
import backend.app as server
from backend.scoring import ROOT, ROUTES, Pickup, evaluate
from ml.batch import rank


def pickup(**kw):
    return dict(dict(product="Headphones",amount=5499,original="RL-24",observed="rl-24",
                     sent=500,back=500,orders=4,returns=1,week=0,sim=.92),**kw)


def case():
    return dict(id="RL-ABCDE",created=1000,rev=0,demo=False,status=0,
                input=pickup(observed="RL-99"),
                events=[dict(at=1000,title="Pickup assessed",note="Check unit")])


class Api(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.old=server.DB
        server.DB=Path(self.tmp.name)/"reviews.sqlite3"
        self.client=TestClient(server.app)

    def tearDown(self):
        self.client.close()
        server.DB=self.old
        self.tmp.cleanup()

    def test_home_and_health(self):
        for page in ["/","/index.html"]:
            self.assertIn("window.RETURN_API=true",self.client.get(page).text)
        self.assertIn("RL",self.client.get("/engine.js").text)
        self.assertEqual(self.client.get("/api/health").json()["stored_cases"],0)
        self.assertEqual(self.client.get("/reports/model.json").status_code,404)

    def test_routing(self):
        for changes,route in [({},0),({"observed":"other"},1),({"back":400},1),
            ({"observed":""},2),({"back":None},2),({"unit":"Absent","observed":""},1),
            ({"condition":"Concern","category":"Fashion"},1),({"accessories":"Missing"},1),
            ({"sim":.6499},2),({"seal":"Broken","reason":"Empty box delivered"},3)]:
            with self.subTest(changes=changes):
                r=self.client.post("/api/score",json=pickup(**changes))
                self.assertEqual(r.status_code,200)
                self.assertEqual(r.json()["route"],ROUTES[route])

    def test_reject_bad_inputs_and_targets(self):
        for bad in [dict(issue=1),dict(week=2),dict(issues=2),dict(unit="Absent"),
                dict(returns=8),dict(sent=0),dict(amount=0),dict(sim=1.1),
                dict(customer="somebody@example.org"),dict(quality="Poor")]:
            self.assertEqual(self.client.post("/api/score",json=pickup(**bad)).status_code,422)

    def test_store_update_reopen_conflict_and_delete(self):
        path="/api/cases"
        item=case()
        first=self.client.post(path,json=item).json()
        self.assertEqual(first["rev"],1)
        self.assertEqual(self.client.post(path,json=item).status_code,409)
        changed=deepcopy(first)
        changed["status"]=2
        changed["events"].append(dict(at=1020,title="Issue confirmed",note="Second scan differs"))
        update=self.client.post(path,json=changed).json()
        self.assertEqual(update["rev"],2)
        self.assertEqual(self.client.post(path,json=changed).status_code,409)
        rewrite=deepcopy(update)
        rewrite["events"][0]["note"]="Changed"
        rewrite["events"].append(dict(at=1030,title="Review reopened",note="Rechecking"))
        self.assertEqual(self.client.post(path,json=rewrite).status_code,409)
        update["status"]=0
        update["events"].append(dict(at=1030,title="Review reopened",note="Rechecking"))
        again=self.client.post(path,json=update).json()
        self.assertEqual(again["rev"],3)
        with TestClient(server.app) as c:
            self.assertEqual(c.get(path).json()["cases"],[again])
        self.assertEqual(self.client.delete(path+"/"+item["id"]).status_code,200)
        self.assertEqual(self.client.get(path).json()["cases"],[])

    def test_demo_delete_protected(self):
        item=case()
        item["demo"]=True
        self.assertEqual(self.client.post("/api/cases",json=item).status_code,200)
        self.assertEqual(self.client.delete("/api/cases/"+item["id"]).status_code,404)

    def test_local_origin_and_content_checks(self):
        self.assertEqual(self.client.post("/api/score",json=pickup(),headers={"origin":"https://example.org"}).status_code,403)
        self.assertEqual(self.client.post("/api/score",content="bad").status_code,415)
        self.assertEqual(self.client.get("/api/health",headers={"host":"example.org"}).status_code,400)

    def test_malformed_evidence(self):
        item=case()
        item["input"]["pack"]="data:image/jpeg;base64,bm90YWpwZWc="
        self.assertEqual(self.client.post("/api/cases",json=item).status_code,422)
        self.assertEqual(self.client.post("/api/ocr",json={"image":"x"}).status_code,422)

    def test_valid_image_and_optional_ocr(self):
        im=Image.new("RGB",(500,122),"white")
        try:
            font=ImageFont.truetype("DejaVuSansMono-Bold.ttf",65)
        except OSError:
            font=ImageFont.load_default(size=65)
        ImageDraw.Draw(im).text((24,15),"RL784251",font=font,fill="black")
        stream=BytesIO()
        im.save(stream,"JPEG",quality=94)
        uri="data:image/jpeg;base64,"+base64.b64encode(stream.getvalue()).decode()
        item=case()
        item["events"][0]["photo"]=uri
        self.assertEqual(self.client.post("/api/cases",json=item).status_code,200)
        res=self.client.post("/api/ocr",json={"image":uri})
        if shutil.which("tesseract"):
            self.assertEqual(res.status_code,200,res.text)
            self.assertTrue(res.json()["requires_confirmation"])
            self.assertGreaterEqual(len(res.json()["text"]),3)
            print("Optional OCR read",res.json()["text"],"for RL784251")
        else:
            self.assertEqual(res.status_code,503)


class Reproducibility(unittest.TestCase):
    def test_csv_rank(self):
        a=rank(ROOT/"samples/pickups.csv",3)
        self.assertEqual(len(a),7)
        self.assertEqual(sum(r[-1] for r in a),3)
        self.assertEqual({r[3] for r in a},set(ROUTES))
        self.assertTrue(all(x[2]>=y[2] for x,y in zip(a,a[1:])))

    def test_duplicate_and_invalid_csv(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"cases.csv"
            for text in ["id,product,amount\na,Mouse,200\na,Shoe,300","id,product,amount,issue\na,Mouse,200,1",
                         "id,product,amount\na,Mouse,-5"]:
                p.write_text(text,encoding="utf-8")
                with self.assertRaises(ValueError):
                    rank(p,1)

    def test_dataset_integrity_and_label_maturity(self):
        grouped=[[] for _ in range(6)]
        ids=set()
        with gzip.open(ROOT/"reports/synthetic_returns.csv.gz","rt",encoding="utf-8") as f:
            for row in csv.DictReader(f):
                rid=int(row["return_id"])
                ids.add(rid)
                grouped[rid//10000].append((row["pickup_at"],row["resolved_at"],int(row["issue"])))
        self.assertEqual(len(ids),60000)
        for batch in grouped:
            self.assertEqual(sum(x[2] for x in batch),200)
        for a,b in zip(grouped,grouped[1:]):
            self.assertLess(max(x[1] for x in a),min(x[0] for x in b))

    @unittest.skipUnless(shutil.which("node"),"Install Node for cross-runtime parity")
    def test_browser_python_parity(self):
        code="""require('./dist/model');require('./dist/engine');
        process.stdout.write(JSON.stringify(RL.seed(1798060000000).map(x=>[x.input,x.result.p,x.result.route])))"""
        rows=json.loads(subprocess.check_output(["node","-e",code],cwd=ROOT))
        self.assertGreater(len(rows),1000)
        for d,p,i in rows:
            x=evaluate(Pickup.model_validate(d))
            self.assertAlmostEqual(x["score"],p,places=11)
            self.assertEqual(x["route"],ROUTES[i])
        print("Matched browser and Python on",len(rows),"demo records")


if __name__=="__main__":
    unittest.main()
