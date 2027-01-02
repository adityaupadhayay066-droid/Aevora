import pytest
from fastapi.testclient import TestClient

from main import app, INTERNAL_SERVICE_KEY

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-Service-Key": INTERNAL_SERVICE_KEY}


@pytest.mark.parametrize("message", [
    "Someone is following me on the train",
    "I am being harassed, help",
    "बचाओ मुझे मदद चाहिए",
])
def test_safety_messages_bypass_classifier(message):
    resp = client.post("/chat", json={"message": message}, headers=AUTH_HEADERS)
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "safety_sos_emergency"
    assert "139" in data["response"] or "112" in data["response"]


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
        json={"train_number": "12301", "route": "DEL-MUM", "weather": "Volcanic", "day_of_week": 1, "month": 5, "season": 1},
        headers=AUTH_HEADERS,
    )
    assert bad_weather.status_code == 400

    bad_train = client.post(
        "/predict-delay",
        json={"train_number": "99999", "route": "DEL-MUM", "weather": "Clear", "day_of_week": 1, "month": 5, "season": 1},
        headers=AUTH_HEADERS,
    )
    assert bad_train.status_code == 400


def test_predict_delay_valid_includes_estimate_and_nonzero_arrival_when_delayed():
    from main import encoders
    valid_route = encoders["delay_route"].classes_[0]
    resp = client.post(
        "/predict-delay",
        json={"train_number": "12301", "route": valid_route, "weather": "Foggy", "day_of_week": 1, "month": 1, "season": 3},
        headers=AUTH_HEADERS,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_estimate"] is True
    assert data["dataset_provenance"] == "synthetic_simulation"
    if data["expected_departure_delay_mins"] > 0:
        assert data["expected_arrival_delay_mins"] > 0


def test_predict_fare_requires_positive_current_fare_and_known_stations():
    missing_fare = client.post(
        "/predict-fare",
        json={"origin": "New Delhi", "destination": "Mumbai", "travel_class": "3A", "days_to_departure": 10},
        headers=AUTH_HEADERS,
    )
    assert missing_fare.status_code == 400

    bad_station = client.post(
        "/predict-fare",
        json={
            "origin": "Atlantis",
            "destination": "Mumbai",
            "travel_class": "3A",
            "days_to_departure": 10,
            "current_fare": 1500,
        },
        headers=AUTH_HEADERS,
    )
    assert bad_station.status_code == 400


def test_predict_crowd_accepts_ndls_and_rejects_fake_station():
    ok_resp = client.post(
        "/predict-crowd",
        json={"station": "NDLS", "hour_of_day": 18, "day_of_week": 4},
        headers=AUTH_HEADERS,
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["is_estimate"] is True

    bad_resp = client.post(
        "/predict-crowd",
        json={"station": "FAKE99", "hour_of_day": 18, "day_of_week": 4},
        headers=AUTH_HEADERS,
    )
    assert bad_resp.status_code == 400


def test_recommend_food_distinct_cities_and_rejects_atlantis():
    puri = client.post("/recommend-food", json={"destination": "Puri"}, headers=AUTH_HEADERS)
    amritsar = client.post("/recommend-food", json={"destination": "Amritsar"}, headers=AUTH_HEADERS)
    atlantis = client.post("/recommend-food", json={"destination": "Atlantis"}, headers=AUTH_HEADERS)

    assert puri.status_code == 200
    assert amritsar.status_code == 200
    assert puri.json()["recommended_dishes"] != amritsar.json()["recommended_dishes"]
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


def test_optimize_route_new_delhi_to_howrah_found():
    resp = client.post(
        "/optimize-route",
        json={"source": "New Delhi", "destination": "Howrah", "preference": "time"},
        headers=AUTH_HEADERS,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["verified"] is True
    assert len(data["route"]) >= 1
