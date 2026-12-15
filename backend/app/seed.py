from datetime import date, timedelta
from sqlalchemy import insert, select, delete
from .db import (
    organizations,
    contacts,
    deals,
    activities,
    STAGES,
    PROBABILITIES,
    initialize,
    get_engine,
)


def seed(target=None, reset=False):
    target = target or get_engine()
    initialize(target)
    with target.begin() as c:
        if reset:
            for table in (activities, deals, contacts, organizations):
                c.execute(delete(table))
        elif c.execute(select(organizations.c.id).limit(1)).first():
            return
        today = date.today()
        orgs = [
            {
                "name": n,
                "website": f"https://{slug}.example",
                "industry": ind,
                "notes": f"B2B client in {ind.lower()}",
                "created_at": today.isoformat(),
            }
            for n, slug, ind in [
                ("Northstar Health", "northstar", "Healthcare"),
                ("Brightpath Studio", "brightpath", "Professional services"),
                ("Meridian Labs", "meridian", "Technology"),
                ("Fieldwork Co.", "fieldwork", "Manufacturing"),
                ("Anchor Point", "anchor", "Finance"),
            ]
        ]
        ids = []
        for row in orgs:
            ids.append(
                c.execute(
                    insert(organizations).values(**row).returning(organizations.c.id)
                ).scalar_one()
            )
        names = [
            ("Maya Chen", "Lead"),
            ("Ana Ruiz", "Qualified"),
            ("Priya Shah", "Customer"),
            ("Jon Bell", "Lead"),
            ("Sam Green", "Qualified"),
        ]
        people = []
        for i, (name, status) in enumerate(names):
            people.append(
                c.execute(
                    insert(contacts)
                    .values(
                        name=name,
                        email=name.lower().replace(" ", ".") + "@example.com",
                        phone="+1 555 0100",
                        job_title="Operations Director",
                        status=status,
                        organization_id=ids[i],
                        created_at=today.isoformat(),
                    )
                    .returning(contacts.c.id)
                ).scalar_one()
            )
        deal_names = [
            "Workflow assessment",
            "Partner enablement",
            "Operations audit",
            "Field service rollout",
            "Growth advisory",
            "Regional rollout",
        ]
        for i, stage in enumerate(STAGES):
            c.execute(
                insert(deals).values(
                    name=deal_names[i],
                    organization_id=ids[i % len(ids)],
                    contact_id=people[i % len(people)],
                    stage=stage,
                    value=[48000, 74000, 88000, 92000, 52000, 28000][i],
                    probability=PROBABILITIES[stage],
                    close_date=(
                        today + timedelta(days=[-4, 12, 18, 3, -20, -30][i])
                    ).isoformat(),
                    position=0,
                    created_at=today.isoformat(),
                )
            )
        for i, (typ, description, follow) in enumerate(
            [
                ("note", "Captured initial needs", today - timedelta(days=2)),
                ("call", "Talked through service scope", today + timedelta(days=1)),
                ("email", "Sent the revised quote", today - timedelta(days=3)),
                ("note", "Prepared implementation plan", today + timedelta(days=4)),
                ("call", "Confirmed workshop dates", today + timedelta(days=2)),
            ]
        ):
            c.execute(
                insert(activities).values(
                    type=typ,
                    contact_id=people[i],
                    description=description,
                    occurred_at=(today - timedelta(days=i)).isoformat() + "T10:00:00",
                    follow_up_date=follow.isoformat(),
                    completed=0,
                )
            )
