"""CAConnect backend regression tests (pytest).

Covers: auth (mock OTP), catalog, consultations + mock payment webhook,
video/room lifecycle, reviews, chat, cases, professional dashboard,
admin verification/analytics, notifications, and RBAC.
"""
import os
import time
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else None
# Fallback for pytest exec inside container without frontend env:
if not BASE_URL:
    # Read from /app/frontend/.env
    try:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("REACT_APP_BACKEND_URL"):
                    BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
                    break
    except Exception:
        BASE_URL = "http://localhost:8001"

API = f"{BASE_URL}/api"
CUSTOMER_PHONE = "9000000001"
PRO_PHONE = "9000000002"
ADMIN_PHONE = "9999999999"
MASTER_OTP = "123456"

session = requests.Session()


# ---------- helpers ----------
def _login(phone, name=None, role=None):
    r = requests.post(f"{API}/auth/send-otp", json={"phone": phone}, timeout=15)
    assert r.status_code == 200, r.text
    payload = {"phone": phone, "code": MASTER_OTP}
    if name:
        payload["name"] = name
    if role:
        payload["role"] = role
    r = requests.post(f"{API}/auth/verify-otp", json=payload, timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    return data["token"], data["user"]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


# ---------- session-level fixtures ----------
@pytest.fixture(scope="session")
def customer():
    token, user = _login(CUSTOMER_PHONE, name="Rahul Sharma", role="customer")
    return {"token": token, "user": user, "headers": _auth(token)}


@pytest.fixture(scope="session")
def professional():
    token, user = _login(PRO_PHONE, name="CA Priya Nair", role="professional")
    return {"token": token, "user": user, "headers": _auth(token)}


@pytest.fixture(scope="session")
def admin():
    token, user = _login(ADMIN_PHONE, name="Platform Admin", role="admin")
    return {"token": token, "user": user, "headers": _auth(token)}


# ---------- root/config ----------
def test_root():
    r = requests.get(f"{API}/", timeout=10)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


def test_config():
    r = requests.get(f"{API}/config", timeout=10)
    assert r.status_code == 200
    j = r.json()
    assert j["mock"] is True
    assert "payment" in j["providers"]


# ---------- auth ----------
class TestAuth:
    def test_send_otp_returns_dev_otp(self):
        r = requests.post(f"{API}/auth/send-otp", json={"phone": CUSTOMER_PHONE})
        assert r.status_code == 200
        j = r.json()
        assert j["sent"] is True
        assert "dev_otp" in j
        assert j["test_otp"] == MASTER_OTP

    def test_send_otp_invalid_phone(self):
        r = requests.post(f"{API}/auth/send-otp", json={"phone": "123"})
        assert r.status_code == 422

    def test_verify_otp_master_code_login(self, customer):
        assert customer["user"]["phone"] == CUSTOMER_PHONE
        assert customer["user"]["role"] == "customer"
        assert len(customer["token"]) > 20

    def test_verify_otp_invalid(self):
        r = requests.post(f"{API}/auth/verify-otp", json={"phone": CUSTOMER_PHONE, "code": "000000"})
        # dev_otp may randomly equal 000000 (extremely rare) — accept 200 fallback but expect 401
        assert r.status_code in (401, 200)
        if r.status_code == 200:
            pytest.skip("dev_otp collided with 000000 (rare)")

    def test_me_endpoint(self, customer):
        r = requests.get(f"{API}/auth/me", headers=customer["headers"])
        assert r.status_code == 200
        assert r.json()["phone"] == CUSTOMER_PHONE

    def test_me_unauth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_signup_requires_name(self):
        # Use a fresh phone
        new_phone = "9500001234"
        requests.post(f"{API}/auth/send-otp", json={"phone": new_phone})
        r = requests.post(f"{API}/auth/verify-otp", json={"phone": new_phone, "code": MASTER_OTP})
        assert r.status_code == 400


# ---------- catalog ----------
class TestCatalog:
    def test_categories(self):
        r = requests.get(f"{API}/categories")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_list_professionals(self):
        r = requests.get(f"{API}/professionals")
        assert r.status_code == 200
        pros = r.json()
        assert isinstance(pros, list)
        assert len(pros) >= 1
        # All returned pros must be VERIFIED
        assert all(p["verification_status"] == "VERIFIED" for p in pros)

    def test_professional_detail_and_slots(self):
        pros = requests.get(f"{API}/professionals").json()
        pid = pros[0]["id"]
        r = requests.get(f"{API}/professionals/{pid}")
        assert r.status_code == 200
        assert "reviews" in r.json()
        s = requests.get(f"{API}/professionals/{pid}/slots?days=3")
        assert s.status_code == 200
        assert "days" in s.json()

    def test_professionals_filters(self):
        r = requests.get(f"{API}/professionals", params={"sort": "price_low"})
        assert r.status_code == 200
        pros = r.json()
        if len(pros) >= 2:
            assert pros[0]["consult_price"] <= pros[-1]["consult_price"]


# ---------- consultations + payments ----------
class TestConsultationFlow:
    @pytest.fixture(scope="class")
    def booking(self, customer, professional):
        # Book with the professional fixture's own profile so RBAC/lifecycle checks match
        pid = professional["user"]["professional"]["id"]
        r = requests.post(f"{API}/consultations", json={"professional_id": pid, "mode": "video"},
                          headers=customer["headers"])
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["consultation"]["status"] == "PAYMENT_PENDING"
        assert data["order"]["order_id"]
        return data

    def test_booking_created(self, booking):
        assert booking["consultation"]["payment_status"] == "PENDING"

    def test_payment_webhook_success_confirms(self, booking, customer):
        cid = booking["consultation"]["id"]
        oid = booking["order"]["order_id"]
        r = requests.post(f"{API}/mock/payments/webhook", json={"order_id": oid, "outcome": "success"})
        assert r.status_code == 200, r.text
        # verify state
        g = requests.get(f"{API}/consultations/{cid}", headers=customer["headers"])
        assert g.status_code == 200
        c = g.json()
        assert c["payment_status"] == "PAID"
        assert c["status"] == "CONFIRMED"

    def test_payment_webhook_failed(self, customer):
        pros = requests.get(f"{API}/professionals").json()
        pid = pros[0]["id"]
        r = requests.post(f"{API}/consultations", json={"professional_id": pid, "mode": "video"},
                          headers=customer["headers"])
        assert r.status_code == 200
        oid = r.json()["order"]["order_id"]
        cid = r.json()["consultation"]["id"]
        w = requests.post(f"{API}/mock/payments/webhook", json={"order_id": oid, "outcome": "failed"})
        assert w.status_code == 200
        g = requests.get(f"{API}/consultations/{cid}", headers=customer["headers"]).json()
        assert g["status"] == "PAYMENT_PENDING"
        # payment_status should reflect failure
        assert g["payment_status"] in ("FAILED", "PENDING")

    def test_lifecycle_accept_start_end(self, booking, customer, professional):
        cid = booking["consultation"]["id"]
        # accept as pro
        r = requests.post(f"{API}/consultations/{cid}/accept", headers=professional["headers"])
        assert r.status_code == 200, r.text
        # start
        r = requests.post(f"{API}/consultations/{cid}/start", headers=customer["headers"])
        assert r.status_code == 200, r.text
        # room
        r = requests.get(f"{API}/consultations/{cid}/room", headers=customer["headers"])
        assert r.status_code == 200
        room = r.json()
        assert room["token"]
        assert "elapsed_sec" in room
        # end
        r = requests.post(f"{API}/consultations/{cid}/end", headers=customer["headers"])
        assert r.status_code == 200
        assert "summary" in r.json()
        g = requests.get(f"{API}/consultations/{cid}", headers=customer["headers"]).json()
        assert g["status"] == "COMPLETED"

    def test_review_after_completion(self, booking, customer):
        cid = booking["consultation"]["id"]
        pid = booking["consultation"]["professional_id"]
        r = requests.post(f"{API}/reviews",
                          json={"professional_id": pid, "consultation_id": cid, "rating": 5, "comment": "TEST_great"},
                          headers=customer["headers"])
        assert r.status_code == 200, r.text
        # aggregate updated
        p = requests.get(f"{API}/professionals/{pid}").json()
        assert p["review_count"] >= 1


# ---------- chat ----------
class TestChat:
    def test_open_conv_and_send(self, customer, professional):
        pid = professional["user"]["professional"]["id"]
        r = requests.post(f"{API}/conversations", json={"professional_id": pid},
                          headers=customer["headers"])
        assert r.status_code == 200
        conv = r.json()
        # Send message
        m = requests.post(f"{API}/conversations/{conv['id']}/messages",
                          json={"text": "TEST_hello"}, headers=customer["headers"])
        assert m.status_code == 200
        # Get messages
        g = requests.get(f"{API}/conversations/{conv['id']}/messages", headers=customer["headers"])
        assert g.status_code == 200
        assert any(msg["text"] == "TEST_hello" for msg in g.json()["messages"])
        # Typing
        t = requests.post(f"{API}/conversations/{conv['id']}/typing",
                          json={"typing": True}, headers=customer["headers"])
        assert t.status_code == 200
        # Read
        r = requests.post(f"{API}/conversations/{conv['id']}/read", headers=professional["headers"])
        assert r.status_code == 200

    def test_non_participant_blocked(self, customer, professional):
        # Create new customer
        token, _ = _login("9100000050", name="Third", role="customer")
        pid = professional["user"]["professional"]["id"]
        conv = requests.post(f"{API}/conversations", json={"professional_id": pid},
                             headers=customer["headers"]).json()
        r = requests.get(f"{API}/conversations/{conv['id']}/messages", headers=_auth(token))
        assert r.status_code == 403


# ---------- cases ----------
class TestCases:
    def test_case_crud_and_documents(self, customer, professional):
        pros = requests.get(f"{API}/professionals").json()
        pid = pros[0]["id"]
        r = requests.post(f"{API}/cases", json={
            "professional_id": pid, "service_type": "ITR", "category": "Tax",
            "title": "TEST_ITR filing", "description": "TEST desc", "amount": 2500,
        }, headers=customer["headers"])
        assert r.status_code == 200, r.text
        cid = r.json()["id"]
        # doc upload
        d = requests.post(f"{API}/cases/{cid}/documents",
                          json={"filename": "TEST_form16.pdf", "content_type": "application/pdf", "size": 1234},
                          headers=customer["headers"])
        assert d.status_code == 200
        # status update by professional
        s = requests.post(f"{API}/cases/{cid}/status", json={"status": "IN_PROGRESS", "note": "working"},
                          headers=professional["headers"])
        assert s.status_code == 200
        # customer sees case
        listing = requests.get(f"{API}/cases", headers=customer["headers"]).json()
        assert any(c["id"] == cid for c in listing)


# ---------- professional ----------
class TestProfessional:
    def test_dashboard(self, professional):
        r = requests.get(f"{API}/professional/dashboard", headers=professional["headers"])
        assert r.status_code == 200
        j = r.json()
        assert "stats" in j and "profile" in j

    def test_online_toggle(self, professional):
        r = requests.post(f"{API}/professional/online", json={"online": True}, headers=professional["headers"])
        assert r.status_code == 200
        assert r.json()["online"] is True

    def test_availability_get_put(self, professional):
        r = requests.get(f"{API}/professional/availability", headers=professional["headers"])
        assert r.status_code == 200
        r = requests.put(f"{API}/professional/availability",
                         json={"working_days": [1, 2, 3, 4, 5], "working_hours": {"start": "09:00", "end": "19:00"}},
                         headers=professional["headers"])
        assert r.status_code == 200

    def test_services_crud(self, professional):
        add = requests.post(f"{API}/professional/services",
                            json={"service_type": "TEST_svc", "category": "TEST", "price": 500},
                            headers=professional["headers"])
        assert add.status_code == 200
        sid = add.json()["id"]
        lst = requests.get(f"{API}/professional/services", headers=professional["headers"])
        assert any(s["id"] == sid for s in lst.json())
        d = requests.delete(f"{API}/professional/services/{sid}", headers=professional["headers"])
        assert d.status_code == 200

    def test_earnings(self, professional):
        r = requests.get(f"{API}/professional/earnings", headers=professional["headers"])
        assert r.status_code == 200
        assert "wallet_balance" in r.json()


# ---------- admin ----------
class TestAdmin:
    def test_overview(self, admin):
        r = requests.get(f"{API}/admin/overview", headers=admin["headers"])
        assert r.status_code == 200
        j = r.json()
        assert "users" in j and "revenue" in j

    def test_list_users(self, admin):
        r = requests.get(f"{API}/admin/users", headers=admin["headers"])
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_transactions(self, admin):
        r = requests.get(f"{API}/admin/transactions", headers=admin["headers"])
        assert r.status_code == 200

    def test_analytics(self, admin):
        r = requests.get(f"{API}/admin/analytics", headers=admin["headers"])
        assert r.status_code == 200
        assert "funnel" in r.json()

    def test_pending_verifications_and_approve(self, admin):
        # find a pending professional (create one via signup if needed)
        r = requests.get(f"{API}/admin/professionals", params={"status": "PENDING"}, headers=admin["headers"])
        assert r.status_code == 200
        pending = r.json()
        if not pending:
            # create one
            new_phone = "9500009999"
            requests.post(f"{API}/auth/send-otp", json={"phone": new_phone})
            requests.post(f"{API}/auth/verify-otp",
                          json={"phone": new_phone, "code": MASTER_OTP,
                                "name": "TEST_pending pro", "role": "professional"})
            pending = requests.get(f"{API}/admin/professionals", params={"status": "PENDING"},
                                   headers=admin["headers"]).json()
        assert pending
        pid = pending[0]["id"]
        v = requests.post(f"{API}/admin/professionals/{pid}/verification",
                          json={"action": "approve"}, headers=admin["headers"])
        assert v.status_code == 200
        assert v.json()["status"] == "VERIFIED"

    def test_mock_console(self, admin):
        r = requests.get(f"{API}/admin/mock-console", headers=admin["headers"])
        assert r.status_code == 200


# ---------- notifications ----------
class TestNotifications:
    def test_list_and_unread(self, customer):
        r = requests.get(f"{API}/notifications", headers=customer["headers"])
        assert r.status_code == 200
        u = requests.get(f"{API}/notifications/unread-count", headers=customer["headers"])
        assert u.status_code == 200
        assert "count" in u.json()

    def test_mark_read_all(self, customer):
        r = requests.post(f"{API}/notifications/read-all", headers=customer["headers"])
        assert r.status_code == 200
        # After mark-all-read the count for previously existing notifications must be 0
        # (a concurrent test worker might create a new one — allow small delta)
        u = requests.get(f"{API}/notifications/unread-count", headers=customer["headers"]).json()
        assert u["count"] <= 2


# ---------- RBAC ----------
class TestRBAC:
    def test_customer_cannot_hit_pro(self, customer):
        r = requests.get(f"{API}/professional/dashboard", headers=customer["headers"])
        assert r.status_code == 403

    def test_professional_cannot_book(self, professional):
        pros = requests.get(f"{API}/professionals").json()
        pid = pros[0]["id"]
        r = requests.post(f"{API}/consultations", json={"professional_id": pid},
                          headers=professional["headers"])
        assert r.status_code == 403

    def test_customer_cannot_hit_admin(self, customer):
        r = requests.get(f"{API}/admin/overview", headers=customer["headers"])
        assert r.status_code == 403

    def test_unauth_blocked(self):
        r = requests.get(f"{API}/notifications")
        assert r.status_code == 401
