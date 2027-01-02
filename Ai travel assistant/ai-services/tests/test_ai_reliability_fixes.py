import pytest
from fastapi.testclient import TestClient

from main import app, INTERNAL_SERVICE_KEY

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-Service-Key": INTERNAL_SERVICE_KEY}


@pytest.mark.parametrize("message", [
    "Someone is following me on the train",
    "I am being harassed, help",
    "बचाओ मुझे मदद चाहिए",
    "there is a fire in coach B2",
    "a man is touching me",
    "koi mera peecha kar raha hai",
    "मुझे डर लग रहा है",
])
def test_safety_messages_bypass_classifier(message):
    resp = client.post("/chat", json={"message": message}, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "safety_sos_emergency"
    assert "139" in data["response"] or "112" in data["response"]


@pytest.mark.parametrize("message", [
    "help me book a ticket",
    "what is the emergency quota",
])
def test_non_emergency_queries_do_not_trigger_sos(message):
    resp = client.post("/chat", json={"message": message}, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    assert resp.json()["intent"] != "safety_sos_emergency"


def test_emergency_quota_question_returns_quota_info(monkeypatch):
    monkeypatch.setattr("main.generate_gemini_response", lambda *args, **kwargs: None)
    resp = client.post("/chat", json={"message": "What is the emergency quota"}, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "ticket_quota_info"
    assert "quota" in data["response"].lower()


def test_cancel_ticket_question_returns_cancellation_reply(monkeypatch):
    monkeypatch.setattr("main.generate_gemini_response", lambda *args, **kwargs: None)
    resp = client.post("/chat", json={"message": "How do I cancel my ticket?"}, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "cancellation_refund"
    assert "cancel" in data["response"].lower()


def test_hindi_delay_phrase_detected():
    resp = client.post("/chat", json={"message": "मेरी ट्रेन लेट है"}, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "delay_prediction_hindi"


@pytest.mark.parametrize("message", ["cricket", "asdasd qwerty zxcv"])
def test_unrelated_chat_returns_unknown_intent(message, monkeypatch):
    monkeypatch.setattr("main.generate_gemini_response", lambda *args, **kwargs: None)
    resp = client.post("/chat", json={"message": message}, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "unknown"
    assert "don't understand" in data["response"].lower()


def test_predict_delay_rejects_unknown_weather_and_train():
    bad_weather = client.post(
        "/predict-delay",
        json={"train_number": "12301", "route": "ALL", "weather": "Volcanic", "day_of_week": 1, "month": 5, "season": 1},
        headers=AUTH_HEADERS,
    )
    assert bad_weather.status_code == 400

    bad_train = client.post(
        "/predict-delay",
        json={"train_number": "99999", "route": "ALL", "weather": "Clear", "day_of_week": 1, "month": 5, "season": 1},
        headers=AUTH_HEADERS,
    )
    assert bad_train.status_code == 400


def test_predict_delay_accepts_backend_default_all_route_and_clear_weather():
    resp = client.post(
        "/predict-delay",
        json={"train_number": "12301", "route": "ALL", "weather": "Clear", "day_of_week": 1, "month": 1, "season": 3},
        headers=AUTH_HEADERS,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_estimate"] is True
    assert data["route_unspecified"] is True
    assert data["dataset_provenance"] == "synthetic_simulation"
    assert data["expected_arrival_delay_mins"] is None
    assert data["arrival_delay_hidden"] is True
    assert "expected_departure_delay_mins" in data


def test_predict_fare_requires_positive_current_fare_and_known_stations():
    missing_fare = client.post(
        "/predict-fare",
        json={"source": "NDLS", "destination": "CSMT", "class_code": "3A"},
        headers=AUTH_HEADERS,
    )
    assert missing_fare.status_code == 400

    bad_station = client.post(
        "/predict-fare",
        json={"source": "Atlantis", "destination": "CSMT", "class_code": "3A", "current_fare": 1500},
        headers=AUTH_HEADERS,
    )
    assert bad_station.status_code == 400

    csmt_ok = client.post(
        "/predict-fare",
        json={"source": "NDLS", "destination": "CSMT", "class_code": "3A", "current_fare": 1500},
        headers=AUTH_HEADERS,
    )
    assert csmt_ok.status_code == 200

    ndls_hwh = client.post(
        "/predict-fare",
        json={"source": "NDLS", "destination": "HWH", "class_code": "3A", "current_fare": 1200},
        headers=AUTH_HEADERS,
    ).json()
    ndls_cnb = client.post(
        "/predict-fare",
        json={"source": "NDLS", "destination": "CNB", "class_code": "3A", "current_fare": 1200},
        headers=AUTH_HEADERS,
    ).json()
    assert ndls_hwh["forecasted_fare_7d"] != ndls_cnb["forecasted_fare_7d"]


def test_predict_crowd_accepts_ndls_and_csmt_and_rejects_fake_station():
    for stn in ("NDLS", "CSMT"):
        ok_resp = client.post(
            "/predict-crowd",
            json={"station_code": stn, "hour_of_day": 18, "day_of_week": 4},
            headers=AUTH_HEADERS,
        )
        assert ok_resp.status_code == 200
        assert ok_resp.json()["is_estimate"] is True

    bad_resp = client.post(
        "/predict-crowd",
        json={"station_code": "FAKE99", "hour_of_day": 18, "day_of_week": 4},
        headers=AUTH_HEADERS,
    )
    assert bad_resp.status_code == 400


def test_recommend_food_major_cities_and_rejects_atlantis():
    puri = client.post("/recommend-food", json={"destination": "Puri"}, headers=AUTH_HEADERS)
    amritsar = client.post("/recommend-food", json={"destination": "Amritsar"}, headers=AUTH_HEADERS)
    assert puri.status_code == 200
    assert amritsar.status_code == 200
    assert puri.json()["recommended_dishes"] != amritsar.json()["recommended_dishes"]

    for city in ("Chennai", "Pune", "Agra"):
        r = client.post("/recommend-food", json={"destination": city}, headers=AUTH_HEADERS)
        assert r.status_code == 200
        assert len(r.json()["recommended_dishes"]) >= 1

    atlantis = client.post("/recommend-food", json={"destination": "Atlantis"}, headers=AUTH_HEADERS)
    assert atlantis.status_code == 400


def test_predict_behavior_zero_bookings_low_budget_is_budget_explorer():
    resp = client.post(
        "/predict-behavior",
        json={"bookings": 0, "avg_budget": 100.0, "pref_mode": 1, "frequency": 0.0, "satisfaction": 3.5},
        headers=AUTH_HEADERS,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["persona_name"] == "Budget Explorer"
    assert data["is_estimate"] is True


def test_optimize_route_new_delhi_to_howrah_marked_static_estimate():
    resp = client.post(
        "/optimize-route",
        json={"source": "New Delhi", "destination": "Howrah", "preference": "time"},
        headers=AUTH_HEADERS,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["verified"] is False
    assert data["verification_status"] == "estimated_static"
    assert len(data["route"]) >= 1
