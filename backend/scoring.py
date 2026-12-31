"""Calibrated inference using portable parameters. The UI uses the same model."""
from __future__ import annotations
import json
import math
from pathlib import Path
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

ROOT = Path(__file__).resolve().parents[1]
MODEL = json.loads((ROOT / "reports" / "model.json").read_text(encoding="utf-8"))
ROUTES = ("Fast refund", "Warehouse QC", "Verify pickup", "Delivery review")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False, strict=True)


class Pickup(Strict):
    product: str = Field(min_length=1,max_length=90)
    customer: str = Field(default="",pattern=r"^[A-Za-z0-9_]{0,32}$")
    pincode: str = Field(default="",pattern=r"^([1-9][0-9]{5})?$")
    category: Literal["Audio","Computing","Wearables","Mobile","Fashion","Other"] = "Audio"
    channel: Literal["Amazon","Flipkart","Myntra","Meesho","Other"] = "Other"
    amount: int = Field(ge=1,le=10_000_000)
    reason: Literal["Defective product","Size or fit","Not as expected","Changed mind",
                    "Wrong item delivered","Empty box delivered","Damaged product","Other"] = "Other"
    unit: Literal["Present","Absent","Unclear"] = "Present"
    sent: int | None = Field(default=None,ge=1,le=1_000_000)
    back: int | None = Field(default=None,ge=0,le=1_000_000)
    orders: int = Field(default=0,ge=0,le=100_000)
    returns: int = Field(default=0,ge=0,le=100_000)
    issues: int = Field(default=0,ge=0,le=100_000)
    week: int = Field(default=0,ge=0,le=100_000)
    original: str = Field(default="",max_length=48)
    observed: str = Field(default="",max_length=48)
    sim: float | None = Field(default=None,ge=0,le=1)
    accessories: Literal["Complete","Missing","Unknown"] = "Complete"
    condition: Literal["Clear","Concern","Unknown"] = "Clear"
    seal: Literal["Intact","Broken","Unknown"] = "Intact"
    quality: Literal["None","Poor","Measured","Sample"] = "None"
    art: Literal["headphones","speaker","phone","tee","shoe","box","earbuds","mouse","watch"] = "box"
    pack: str = Field(default="",max_length=2_000_000)
    pickup: str = Field(default="",max_length=2_000_000)

    @model_validator(mode="after")
    def coherent(self):
        if not max(self.issues,self.week)<=self.returns<=self.orders:
            raise ValueError("Inconsistent history")
        if self.unit=="Absent" and self.observed:
            raise ValueError("An absent item cannot have a verified ID")
        if self.quality=="Poor" and self.sim is not None:
            raise ValueError("Unusable images cannot have a similarity score")
        return self


def evaluate(x:Pickup)->dict:
    missing=x.unit=="Absent"
    serial="Unknown"
    if not missing and x.original and x.observed:
        serial="Match" if x.original.upper()==x.observed.upper() else "Different"
    gap=None if x.sent is None or x.back is None else abs(x.sent-x.back)/x.sent
    raw=[x.orders,x.returns/x.orders if x.orders else 0,int(not x.orders),x.week,x.issues,
         int(serial=="Different"),int(serial=="Unknown"),int(missing),gap,x.sim,int(x.sim is None)]
    vals=[m if v is None else v for m,v in zip(MODEL["median"],raw,strict=True)]
    z=MODEL["intercept"]+sum(w*v for w,v in zip(MODEL["weights"],vals,strict=True))
    p=1/(1+math.exp(-max(-600,min(z,600))))
    if x.reason in ("Wrong item delivered","Empty box delivered"):
        route=3
    elif (missing or serial=="Different" or x.seal=="Broken" or x.accessories=="Missing"
          or x.condition=="Concern" or (gap is not None and gap>=.20)):
        route=1
    elif (x.unit=="Unclear" or gap is None or x.quality=="Poor" or
          (serial=="Unknown" and x.category!="Fashion") or (x.sim is not None and x.sim<.65)):
        route=2
    else:
        route=int(p>=MODEL["threshold"])
    return {"score":p,"route":ROUTES[route],"model_version":MODEL["version"],"serial":serial,
            "weight_gap":gap,"features":dict(zip(MODEL["features"],vals,strict=True))}
