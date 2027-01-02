import pytest


@pytest.fixture(autouse=True)
def prevent_model_file_overwrites_during_tests(monkeypatch):
    """Prevent /retrain and /retrain-with-data test calls from overwriting committed model files."""
    import main
    monkeypatch.setattr(main, "background_retrain_task", lambda *args, **kwargs: None)
