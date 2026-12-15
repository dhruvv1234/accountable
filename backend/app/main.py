from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict, ValidationError
from sqlalchemy import select, insert, update, delete, func, desc
from .db import (
    get_engine,
    initialize,
    organizations,
    contacts,
    deals,
    activities,
    STAGES,
    PROBABILITIES,
)
from .seed import seed


@asynccontextmanager
async def lifespan(_):
    e = get_engine()
    initialize(e)
    seed(e)
    yield


app = FastAPI(title="Accountable API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class Org(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=160)
    website: str = ""
    industry: str = ""
    notes: str = ""


class Contact(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=160)
    email: str = ""
    phone: str = ""
    job_title: str = ""
    status: str
    organization_id: int | None = None


class Deal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=160)
    organization_id: int
    contact_id: int | None = None
    stage: str
    value: int = Field(ge=0)
    probability: float = Field(ge=0, le=1)
    close_date: str
    position: int = 0


class Activity(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type: str
    contact_id: int | None = None
    deal_id: int | None = None
    description: str = Field(min_length=1)
    occurred_at: str
    follow_up_date: str | None = None
    completed: bool = False


TABLES = {
    "organizations": organizations,
    "contacts": contacts,
    "deals": deals,
    "activities": activities,
}
SCHEMAS = {
    "organizations": Org,
    "contacts": Contact,
    "deals": Deal,
    "activities": Activity,
}


def _validate_org(data: dict):
    if not data["name"].strip():
        raise HTTPException(422, "Name is required")


def _validate_contact(data: dict):
    if data["status"] not in {"Lead", "Qualified", "Customer"}:
        raise HTTPException(422, "Invalid contact status")
    if not data["name"].strip():
        raise HTTPException(422, "Name is required")


def _validate_deal(data: dict):
    if data["stage"] not in STAGES:
        raise HTTPException(422, "Invalid deal stage")
    if not data["name"].strip():
        raise HTTPException(422, "Name is required")
    try:
        date.fromisoformat(data["close_date"])
    except ValueError:
        raise HTTPException(422, "Close date must be an ISO date")


def _validate_activity(data: dict):
    if data["type"] not in {"note", "call", "email", "stage_change"}:
        raise HTTPException(422, "Invalid activity type")
    if bool(data.get("contact_id")) == bool(data.get("deal_id")):
        raise HTTPException(422, "Choose exactly one contact or deal")
    try:
        datetime.fromisoformat(data["occurred_at"].replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(422, "Activity date must be an ISO timestamp")
    if data.get("follow_up_date"):
        try:
            date.fromisoformat(data["follow_up_date"])
        except ValueError:
            raise HTTPException(422, "Follow-up date must be an ISO date")


def validated_payload(kind: str, payload: dict):
    clean = {
        k: v
        for k, v in payload.items()
        if k not in {"id", "created_at", "organization_name", "contact_name"}
    }
    try:
        data = SCHEMAS[kind].model_validate(clean).model_dump()
    except ValidationError as exc:
        raise HTTPException(422, exc.errors())
    validator = {
        "organizations": _validate_org,
        "contacts": _validate_contact,
        "deals": _validate_deal,
        "activities": _validate_activity,
    }[kind]
    validator(data)
    return data


def rows(table, search="", status=None, sort="id", direction="asc"):
    e = get_engine()
    q = select(table)
    if search:
        fields = [c for c in table.c if getattr(c.type, "python_type", None) is str]
        q = (
            q.where(func.lower(func.coalesce(func.concat(*[]), "")) == "")
            if False
            else q
        )
        if fields:
            from sqlalchemy import or_

            q = q.where(or_(*[func.lower(c).contains(search.lower()) for c in fields]))
    if status and table is contacts:
        q = q.where(contacts.c.status == status)
    if sort not in table.c:
        sort = "id"
    q = q.order_by(desc(table.c[sort]) if direction == "desc" else table.c[sort])
    with e.connect() as c:
        return [dict(r) for r in c.execute(q).mappings()]


def serialize(row):
    result = dict(row)
    if "completed" in result:
        result["completed"] = bool(result["completed"])
    return result


@app.get("/api/health")
def health():
    return {"ok": True, "binding": "loopback"}


@app.get("/api/{kind}")
def list_records(
    kind: str,
    search: str = "",
    status: str | None = None,
    sort: str = "id",
    direction: str = "asc",
):
    if kind == "dashboard":
        return dashboard()
    if kind not in TABLES:
        raise HTTPException(404, "Unknown record type")
    if status and status not in {"Lead", "Qualified", "Customer"}:
        raise HTTPException(422, "Invalid contact status")
    try:
        result = [
            serialize(r) for r in rows(TABLES[kind], search, status, sort, direction)
        ]
        if kind in {"contacts", "deals"}:
            with get_engine().connect() as c:
                orgs = {r.id: r.name for r in c.execute(select(organizations)).all()}
                people = {r.id: r.name for r in c.execute(select(contacts)).all()}
            for row in result:
                row["organization_name"] = orgs.get(row.get("organization_id"), "")
                if kind == "deals":
                    row["contact_name"] = people.get(row.get("contact_id"), "")
        return result
    except Exception as ex:
        raise HTTPException(422, str(ex))


@app.post("/api/{kind}")
def create_record(kind: str, payload: dict):
    if kind not in TABLES:
        raise HTTPException(404, "Unknown record type")
    table = TABLES[kind]
    try:
        data = validated_payload(kind, payload)
        if kind == "contacts" and data.get("status") not in {
            "Lead",
            "Qualified",
            "Customer",
        }:
            raise ValueError("Invalid contact status")
        if kind == "deals":
            if data.get("stage") not in STAGES:
                raise ValueError("Invalid deal stage")
            data = {
                **data,
                "probability": PROBABILITIES[data["stage"]],
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        if kind in {"organizations", "contacts"}:
            data = {**data, "created_at": datetime.now(timezone.utc).isoformat()}
        if kind == "activities":
            if data.get("type") not in {"note", "call", "email", "stage_change"}:
                raise ValueError("Invalid activity type")
            data = {**data, "completed": int(bool(data.get("completed", False)))}
        with get_engine().begin() as c:
            rid = c.execute(
                insert(table).values(**data).returning(table.c.id)
            ).scalar_one()
        with get_engine().connect() as c:
            result = dict(
                c.execute(select(table).where(table.c.id == rid)).mappings().one()
            )
        return serialize(result)
    except HTTPException:
        raise
    except Exception as ex:
        raise HTTPException(422, str(ex))


@app.put("/api/{kind}/{rid}")
def edit_record(kind: str, rid: int, payload: dict):
    if kind not in TABLES:
        raise HTTPException(404, "Unknown record type")
    table = TABLES[kind]
    try:
        payload = validated_payload(kind, payload)
        if kind == "contacts" and payload.get("status") not in {
            "Lead",
            "Qualified",
            "Customer",
        }:
            raise ValueError("Invalid contact status")
        if kind == "deals" and payload.get("stage") not in STAGES:
            raise ValueError("Invalid deal stage")
        if kind == "activities":
            payload = {
                **payload,
                "completed": int(bool(payload.get("completed", False))),
            }
        with get_engine().begin() as c:
            old = c.execute(select(table).where(table.c.id == rid)).mappings().first()
            if not old:
                raise HTTPException(404, "Record not found")
            if kind == "deals" and old["stage"] != payload.get("stage"):
                payload = {**payload, "probability": PROBABILITIES[payload["stage"]]}
                c.execute(
                    insert(activities).values(
                        type="stage_change",
                        deal_id=rid,
                        description=f"Moved from {old['stage']} to {payload['stage']}",
                        occurred_at=datetime.now(timezone.utc).isoformat(),
                        completed=0,
                    )
                )
            c.execute(update(table).where(table.c.id == rid).values(**payload))
            result = dict(
                c.execute(select(table).where(table.c.id == rid)).mappings().one()
            )
        return serialize(result)
    except HTTPException:
        raise
    except Exception as ex:
        raise HTTPException(422, str(ex))


@app.delete("/api/{kind}/{rid}")
def remove_record(kind: str, rid: int):
    if kind not in TABLES:
        raise HTTPException(404, "Unknown record type")
    table = TABLES[kind]
    try:
        with get_engine().begin() as c:
            if not c.execute(select(table.c.id).where(table.c.id == rid)).first():
                raise HTTPException(404, "Record not found")
            if kind == "organizations":
                linked = (
                    c.execute(
                        select(func.count())
                        .select_from(contacts)
                        .where(contacts.c.organization_id == rid)
                    ).scalar_one()
                    + c.execute(
                        select(func.count())
                        .select_from(deals)
                        .where(deals.c.organization_id == rid)
                    ).scalar_one()
                )
            elif kind == "contacts":
                linked = c.execute(
                    select(func.count())
                    .select_from(deals)
                    .where(deals.c.contact_id == rid)
                ).scalar_one()
            else:
                linked = 0
            if linked:
                raise HTTPException(
                    409,
                    f"Cannot delete: {linked} linked record(s) remain. Remove those links first.",
                )
            c.execute(delete(table).where(table.c.id == rid))
        return {"deleted": True}
    except HTTPException:
        raise
    except Exception as ex:
        raise HTTPException(422, str(ex))


@app.get("/api/dashboard")
def dashboard():
    e = get_engine()
    today = date.today().isoformat()
    with e.connect() as c:
        ds = [dict(x) for x in c.execute(select(deals)).mappings()]
        acts = [
            dict(x)
            for x in c.execute(
                select(activities).order_by(desc(activities.c.occurred_at)).limit(12)
            ).mappings()
        ]
        conmap = {r.id: r.name for r in c.execute(select(contacts)).all()}
        open_ds = [d for d in ds if d["stage"] not in ("Won", "Lost")]
        bystage = [
            {
                "stage": s,
                "count": sum(d["stage"] == s for d in open_ds),
                "value": sum(d["value"] for d in open_ds if d["stage"] == s),
                "expected": round(
                    sum(
                        d["value"] * d["probability"]
                        for d in open_ds
                        if d["stage"] == s
                    )
                ),
            }
            for s in STAGES[:4]
        ]
        follows = [
            dict(x)
            for x in c.execute(
                select(activities)
                .where(
                    activities.c.follow_up_date.is_not(None),
                    activities.c.completed == 0,
                )
                .order_by(activities.c.follow_up_date)
            ).mappings()
        ]
        won = [d for d in ds if d["stage"] == "Won"]
        monthly = []
        for i in range(5, -1, -1):
            y, m = date.today().year, date.today().month - i
            while m <= 0:
                y -= 1
                m += 12
            key = f"{y:04}-{m:02}"
            group = [d for d in won if d["close_date"].startswith(key)]
            monthly.append(
                {
                    "month": key,
                    "count": len(group),
                    "revenue": sum(d["value"] for d in group),
                }
            )
        return {
            "openValue": sum(d["value"] for d in open_ds),
            "expectedRevenue": round(
                sum(d["value"] * d["probability"] for d in open_ds)
            ),
            "lateDeals": [d for d in open_ds if d["close_date"] < today],
            "stages": bystage,
            "monthly": monthly,
            "wonCount": len(won),
            "wonRevenue": sum(d["value"] for d in won),
            "activities": [
                {
                    **serialize(a),
                    "related": (
                        conmap.get(a.get("contact_id"))
                        or next(
                            (d["name"] for d in ds if d["id"] == a.get("deal_id")), ""
                        )
                    ),
                }
                for a in acts
            ],
            "followUps": [
                {
                    **serialize(a),
                    "overdue": a["follow_up_date"] < today,
                    "related": conmap.get(a.get("contact_id"), ""),
                }
                for a in follows
            ],
        }


@app.get("/api/{kind}/{rid}/detail")
def detail(kind: str, rid: int):
    if kind not in {"organizations", "contacts", "deals"}:
        raise HTTPException(404, "Unknown detail")
    table = TABLES[kind]
    with get_engine().connect() as c:
        row = c.execute(select(table).where(table.c.id == rid)).mappings().first()
        if not row:
            raise HTTPException(404, "Record not found")
        base = dict(row)
        if kind == "organizations":
            linked_contacts = [
                dict(x)
                for x in c.execute(
                    select(contacts).where(contacts.c.organization_id == rid)
                ).mappings()
            ]
            linked_deals = [
                dict(x)
                for x in c.execute(
                    select(deals).where(deals.c.organization_id == rid)
                ).mappings()
            ]
            return {**base, "contacts": linked_contacts, "deals": linked_deals}
        where = (
            activities.c.contact_id == rid
            if kind == "contacts"
            else activities.c.deal_id == rid
        )
        result = {
            **base,
            "activities": [
                serialize(dict(x))
                for x in c.execute(
                    select(activities)
                    .where(where)
                    .order_by(desc(activities.c.occurred_at))
                ).mappings()
            ],
        }
        if kind == "contacts":
            result["organization"] = c.execute(
                select(organizations.c.name).where(
                    organizations.c.id == base.get("organization_id")
                )
            ).scalar_one_or_none()
            result["deals"] = [
                dict(x)
                for x in c.execute(
                    select(deals).where(deals.c.contact_id == rid)
                ).mappings()
            ]
        else:
            result["organization"] = c.execute(
                select(organizations.c.name).where(
                    organizations.c.id == base.get("organization_id")
                )
            ).scalar_one_or_none()
            result["contact"] = c.execute(
                select(contacts.c.name).where(contacts.c.id == base.get("contact_id"))
            ).scalar_one_or_none()
        return result
