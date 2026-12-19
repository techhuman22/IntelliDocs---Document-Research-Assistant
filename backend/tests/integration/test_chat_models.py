"""Model selection in chat."""

from app.config.settings import settings


async def test_lists_models_with_one_default(client, auth_headers):
    response = await client.get("/api/v1/models", headers=auth_headers)

    assert response.status_code == 200
    models = response.json()
    assert [m["id"] for m in models] == settings.chat_models_list
    assert [m["id"] for m in models if m["is_default"]] == [settings.GROQ_MODEL]


async def test_unknown_model_is_rejected(client, auth_headers):
    response = await client.post(
        "/api/v1/chat/stream",
        json={"query": "Hi", "model": "not-a-model"},
        headers=auth_headers,
    )
    assert response.status_code == 422
