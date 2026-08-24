"""Development/demo seed data. All records flagged with seed=True.
Generates: 10 categories, 30 services, 20 professionals, 100 customers,
100 reviews, 50 consultations, 30 cases, 100+ transactions, plus fixed
test accounts (customer / professional / admin)."""
import os
import random
from datetime import timedelta

from core import db, new_id, now, now_iso

random.seed(42)

AVATARS_M = [
    "https://images.unsplash.com/photo-1600878459138-e1123b37cb30?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1589386417686-0d34b5903d23?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1609436132311-e4b0c9370469?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1623662346414-af98877cab19?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
]
AVATARS_F = [
    "https://images.unsplash.com/photo-1655249493799-9cee4fe983bb?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1573497019236-17f8177b81e8?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1580894732444-8ecded7900cd?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1598272209367-03a5b93de09d?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
]

CATEGORIES = [
    ("Income Tax", "income-tax", "Receipt"),
    ("GST", "gst", "Invoice"),
    ("Company Incorporation", "company-incorporation", "Buildings"),
    ("ROC / MCA Compliance", "roc-mca", "FileText"),
    ("TDS / TCS", "tds-tcs", "Percent"),
    ("Accounting & Bookkeeping", "accounting", "Calculator"),
    ("NRI Taxation", "nri-taxation", "GlobeHemisphereWest"),
    ("Tax Planning", "tax-planning", "ChartLineUp"),
    ("Business Advisory", "business-advisory", "Briefcase"),
    ("Audit & Assurance", "audit", "ShieldCheck"),
]

EXPERTISE = ["Income Tax", "GST Registration", "GST Compliance", "ITR Filing", "Tax Notices",
             "TDS", "Company Incorporation", "ROC/MCA", "Accounting", "Bookkeeping",
             "International Tax", "Foreign Assets", "Tax Planning", "Advisory", "Audit",
             "Assessments", "Appeals", "Payroll", "Corporate Law", "Indirect Tax"]

FIRST_M = ["Amit", "Rahul", "Vikram", "Suresh", "Karan", "Rohan", "Arjun", "Nikhil", "Sanjay", "Deepak"]
FIRST_F = ["Priya", "Neha", "Anjali", "Divya", "Kavya", "Sneha", "Pooja", "Ritu", "Meera", "Shreya"]
LAST = ["Sharma", "Verma", "Gupta", "Iyer", "Reddy", "Nair", "Patel", "Mehta", "Bose", "Kapoor",
        "Rao", "Joshi", "Malhotra", "Chopra", "Desai", "Bhat", "Menon", "Shah", "Agarwal", "Kulkarni"]
CITIES = ["Mumbai", "Delhi", "Bengaluru", "Chennai", "Hyderabad", "Pune", "Kolkata", "Ahmedabad", "Gurgaon", "Noida"]
LANGS = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Marathi", "Gujarati", "Bengali"]

SERVICE_DEFS = {
    "Income Tax": [("ITR Filing – Salaried", 1499, 3), ("ITR Filing – Business/Profession", 2999, 5), ("Income Tax Notice Response", 4999, 7)],
    "GST": [("GST Registration", 1999, 4), ("GST Monthly Return Filing", 999, 2), ("GST Annual Return (GSTR-9)", 4999, 7)],
    "Company Incorporation": [("Private Limited Registration", 9999, 12), ("LLP Registration", 7999, 10), ("OPC Registration", 6999, 10)],
    "ROC / MCA Compliance": [("Annual ROC Filing", 4999, 7), ("Director KYC (DIR-3)", 999, 2), ("Change of Directors", 3499, 5)],
    "TDS / TCS": [("TDS Return Filing", 1499, 3), ("TDS on Property (26QB)", 1999, 3), ("TAN Registration", 999, 2)],
    "Accounting & Bookkeeping": [("Monthly Bookkeeping", 3999, 30), ("Financial Statement Preparation", 5999, 10), ("Payroll Processing", 2999, 5)],
    "NRI Taxation": [("NRI ITR Filing", 3999, 5), ("DTAA Advisory", 5999, 7), ("Foreign Asset Reporting", 6999, 7)],
    "Tax Planning": [("Personal Tax Planning", 2999, 3), ("Capital Gains Planning", 4999, 5), ("Investment Advisory", 3999, 4)],
    "Business Advisory": [("Business Registration Advisory", 2999, 4), ("Virtual CFO (Monthly)", 14999, 30), ("Startup Compliance Package", 9999, 15)],
    "Audit & Assurance": [("Statutory Audit", 24999, 30), ("Internal Audit", 14999, 20), ("Tax Audit", 9999, 15)],
}

REVIEW_TEXTS = [
    "Extremely knowledgeable and patient. Resolved my tax notice quickly.",
    "Great experience, filed my ITR in no time. Highly recommend.",
    "Professional and responsive. Answered all my GST queries.",
    "Helped me structure my investments to save tax. Very thorough.",
    "Prompt and clear guidance on company incorporation.",
    "Good advice but response was a little slow at times.",
    "Excellent understanding of NRI taxation. Saved me a lot.",
    "Very professional handling of my TDS matters.",
]


async def already_seeded():
    return (await db.professionals.count_documents({"seed": True})) > 0


async def run_seed():
    if await already_seeded():
        return {"seeded": False, "reason": "already seeded"}

    # Categories
    cat_docs = []
    for name, slug, icon in CATEGORIES:
        cat_docs.append({"id": new_id(), "name": name, "slug": slug, "icon": icon,
                         "description": f"Expert {name} services from verified Chartered Accountants.",
                         "seed": True, "created_at": now_iso()})
    await db.categories.insert_many([{**c} for c in cat_docs])
    cat_by_name = {c["name"]: c for c in cat_docs}

    # Global services catalog (30)
    svc_docs = []
    for cname, defs in SERVICE_DEFS.items():
        for title, price, days in defs:
            svc_docs.append({"id": new_id(), "category_id": cat_by_name[cname]["id"],
                             "category": cname, "title": title, "price": price,
                             "delivery_days": days, "seed": True, "created_at": now_iso()})
    await db.services.insert_many([{**s} for s in svc_docs])

    # Professionals (20) + linked user accounts
    prof_docs = []
    for i in range(20):
        female = i % 2 == 0
        first = (FIRST_F if female else FIRST_M)[i // 2 % 10]
        name = f"CA {first} {LAST[i]}"
        avatar = random.choice(AVATARS_F if female else AVATARS_M)
        exp = random.sample(EXPERTISE, k=random.randint(3, 5))
        status = "VERIFIED" if i < 18 else "PENDING"
        uid = new_id()
        phone = f"98000000{i:02d}"
        await db.users.insert_one({"id": uid, "name": name, "phone": phone, "email": None,
                                   "role": "professional", "avatar": avatar, "seed": True, "created_at": now_iso()})
        pid = new_id()
        prof = {"id": pid, "user_id": uid, "name": name, "avatar": avatar,
                "headline": f"{exp[0]} Specialist · Chartered Accountant",
                "bio": f"Chartered Accountant with {5 + i % 20} years of experience helping "
                       f"individuals and businesses with {', '.join(exp[:2])} and more.",
                "expertise": exp, "experience_years": 5 + i % 20,
                "languages": random.sample(LANGS, k=random.randint(2, 3)),
                "city": random.choice(CITIES),
                "rating": round(random.uniform(3.8, 5.0), 1),
                "review_count": 0, "consult_price": random.choice([499, 799, 999, 1499, 1999, 2499]),
                "verification_status": status, "online": random.random() > 0.4,
                "working_days": [1, 2, 3, 4, 5, 6] if i % 2 else [1, 2, 3, 4, 5],
                "working_hours": {"start": "10:00", "end": "19:00"},
                "blocked_dates": [], "total_consultations": random.randint(10, 200),
                "wallet_balance": round(random.uniform(2000, 40000), 2),
                "seed": True, "created_at": now_iso()}
        prof_docs.append(prof)
        await db.professionals.insert_one({**prof})
        # each pro offers 2-3 services
        for cname in random.sample(list(SERVICE_DEFS.keys()), k=random.randint(2, 3)):
            title, price, days = random.choice(SERVICE_DEFS[cname])
            await db.prof_services.insert_one({"id": new_id(), "professional_id": pid,
                                               "service_type": title, "category": cname,
                                               "price": price, "delivery_days": days,
                                               "description": "", "seed": True, "created_at": now_iso()})

    verified_pros = [p for p in prof_docs if p["verification_status"] == "VERIFIED"]

    # Customers (100)
    cust_docs = []
    for i in range(100):
        female = i % 3 == 0
        name = f"{(FIRST_F if female else FIRST_M)[i % 10]} {LAST[i % 20]}"
        uid = new_id()
        cust = {"id": uid, "name": name, "phone": f"9100000{i:03d}", "email": None,
                "role": "customer", "avatar": None, "seed": True, "created_at": now_iso()}
        cust_docs.append(cust)
        await db.users.insert_one({**cust})

    # Reviews (100)
    for i in range(100):
        p = random.choice(verified_pros)
        c = random.choice(cust_docs)
        await db.reviews.insert_one({"id": new_id(), "professional_id": p["id"],
                                     "customer_id": c["id"], "customer_name": c["name"],
                                     "consultation_id": None, "rating": random.randint(3, 5),
                                     "comment": random.choice(REVIEW_TEXTS), "seed": True,
                                     "created_at": (now() - timedelta(days=random.randint(0, 120))).isoformat()})
    for p in verified_pros:
        rs = await db.reviews.find({"professional_id": p["id"]}, {"_id": 0, "rating": 1}).to_list(500)
        if rs:
            avg = round(sum(r["rating"] for r in rs) / len(rs), 1)
            await db.professionals.update_one({"id": p["id"]}, {"$set": {"rating": avg, "review_count": len(rs)}})

    # Consultations (50) + transactions
    statuses = ["COMPLETED"] * 25 + ["CONFIRMED"] * 8 + ["CANCELLED"] * 5 + ["IN_PROGRESS"] * 3 + \
               ["ACCEPTED"] * 5 + ["PAYMENT_PENDING"] * 4
    txn_count = 0
    for i in range(50):
        p = random.choice(verified_pros)
        c = random.choice(cust_docs)
        st = statuses[i % len(statuses)]
        created = now() - timedelta(days=random.randint(0, 90))
        paid = st not in ("PAYMENT_PENDING", "CANCELLED") or random.random() > 0.5
        cid = new_id()
        oid = "order_" + new_id().replace("-", "")[:16]
        cons = {"id": cid, "customer_id": c["id"], "customer_name": c["name"],
                "professional_id": p["id"], "professional_name": p["name"],
                "professional_avatar": p["avatar"], "mode": random.choice(["video", "audio", "chat"]),
                "scheduled_at": None, "instant": True, "price": p["consult_price"], "currency": "INR",
                "status": st, "payment_status": "PAID" if paid else "PENDING",
                "order_id": oid, "payment_id": ("pay_" + new_id().replace("-", "")[:16]) if paid else None,
                "room_id": None, "started_at": None, "ended_at": None,
                "duration_sec": random.randint(600, 2400) if st == "COMPLETED" else None,
                "summary": None,
                "timeline": [{"status": st, "at": created.isoformat()}], "seed": True,
                "created_at": created.isoformat()}
        await db.consultations.insert_one({**cons})
        if paid:
            txn_count += 1
            await db.transactions.insert_one({"id": new_id(), "type": "payment", "status": "SUCCESS",
                                              "amount": p["consult_price"], "currency": "INR",
                                              "order_id": oid, "payment_id": cons["payment_id"],
                                              "consultation_id": cid, "customer_id": c["id"],
                                              "reference": cons["payment_id"], "seed": True,
                                              "created_at": created.isoformat()})
        if st == "CANCELLED" and paid:
            txn_count += 1
            await db.transactions.insert_one({"id": new_id(), "type": "refund", "status": "COMPLETED",
                                              "amount": p["consult_price"], "currency": "INR",
                                              "consultation_id": cid, "reference": "rfnd_" + new_id()[:10],
                                              "seed": True, "created_at": created.isoformat()})

    # Cases (30)
    case_titles = ["ITR filing for FY 2023-24", "GST registration for new business",
                   "Response to income tax notice u/s 143(2)", "Company incorporation - Pvt Ltd",
                   "Annual ROC compliance", "NRI tax return with foreign income",
                   "Monthly bookkeeping setup", "Capital gains on property sale",
                   "TDS return correction", "Startup compliance package"]
    case_statuses = ["COMPLETED"] * 12 + ["IN_PROGRESS"] * 8 + ["OPEN"] * 4 + \
                    ["AWAITING_INFO"] * 3 + ["UNDER_REVIEW"] * 3
    for i in range(30):
        p = random.choice(verified_pros)
        c = random.choice(cust_docs)
        cname = random.choice(list(SERVICE_DEFS.keys()))
        title = random.choice(case_titles)
        created = now() - timedelta(days=random.randint(0, 60))
        await db.cases.insert_one({"id": new_id(), "customer_id": c["id"], "customer_name": c["name"],
                                   "professional_id": p["id"], "professional_name": p["name"],
                                   "service_type": title, "category": cname, "title": title,
                                   "description": "Please assist with the above requirement.",
                                   "amount": random.choice([2999, 4999, 9999]), "currency": "INR",
                                   "status": case_statuses[i % len(case_statuses)], "priority": "normal",
                                   "documents": [], "deliverables": [],
                                   "timeline": [{"status": "OPEN", "note": "Case created", "at": created.isoformat()}],
                                   "seed": True, "created_at": created.isoformat()})

    # Extra payout transactions to reach ~100
    while txn_count < 100:
        p = random.choice(verified_pros)
        txn_count += 1
        await db.transactions.insert_one({"id": new_id(), "type": "payout", "status": "SUCCESS",
                                          "amount": round(random.uniform(1000, 15000), 2), "currency": "INR",
                                          "professional_id": p["id"], "reference": "UTR" + str(random.randint(10**9, 10**10 - 1)),
                                          "account": "XXXX1234", "seed": True,
                                          "created_at": (now() - timedelta(days=random.randint(0, 60))).isoformat()})

    # Analytics events for dashboard funnel
    for etype, count in [("SEARCH_PERFORMED", 320), ("PROFESSIONAL_VIEWED", 210),
                         ("BOOKING_CREATED", 90), ("PAYMENT_SUCCESS", 62), ("CONSULTATION_COMPLETED", 40)]:
        docs = [{"id": new_id(), "type": etype, "user_id": None, "meta": {},
                 "created_at": (now() - timedelta(days=random.randint(0, 30))).isoformat()} for _ in range(count)]
        await db.analytics_events.insert_many(docs)

    await _seed_test_accounts(verified_pros, cat_by_name)
    return {"seeded": True}


async def _seed_test_accounts(verified_pros, cat_by_name):
    # Fixed test customer
    await db.users.insert_one({"id": new_id(), "name": "Rahul Sharma", "phone": "9000000001",
                               "email": "rahul@example.com", "role": "customer", "avatar": None,
                               "seed": True, "created_at": now_iso()})
    # Fixed verified test professional (rich profile)
    uid = new_id()
    await db.users.insert_one({"id": uid, "name": "CA Priya Nair", "phone": "9000000002",
                               "email": "priya@example.com", "role": "professional",
                               "avatar": AVATARS_F[0], "seed": True, "created_at": now_iso()})
    pid = new_id()
    await db.professionals.insert_one({
        "id": pid, "user_id": uid, "name": "CA Priya Nair", "avatar": AVATARS_F[0],
        "headline": "Income Tax & GST Specialist · Chartered Accountant",
        "bio": "15+ years advising individuals, startups and SMEs on income tax, GST and business compliance.",
        "expertise": ["Income Tax", "GST Registration", "GST Compliance", "ITR Filing", "Tax Planning"],
        "experience_years": 15, "languages": ["English", "Hindi", "Tamil"], "city": "Bengaluru",
        "rating": 4.9, "review_count": 0, "consult_price": 999, "verification_status": "VERIFIED",
        "online": True, "working_days": [1, 2, 3, 4, 5], "working_hours": {"start": "10:00", "end": "19:00"},
        "blocked_dates": [], "total_consultations": 128, "wallet_balance": 18500.0,
        "seed": True, "created_at": now_iso()})
    for cname in ["Income Tax", "GST"]:
        title, price, days = SERVICE_DEFS[cname][0]
        await db.prof_services.insert_one({"id": new_id(), "professional_id": pid, "service_type": title,
                                           "category": cname, "price": price, "delivery_days": days,
                                           "description": "", "seed": True, "created_at": now_iso()})
    # Admin
    admin_phone = os.environ.get("ADMIN_PHONE", "9999999999")
    if not await db.users.find_one({"phone": admin_phone}):
        await db.users.insert_one({"id": new_id(), "name": "Platform Admin", "phone": admin_phone,
                                   "email": "admin@caconnect.app", "role": "admin", "avatar": None,
                                   "seed": True, "created_at": now_iso()})
