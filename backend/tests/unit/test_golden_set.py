"""The eval questions must stay in step with the documents they refer to."""

from evals.retrieval import REPO, load_golden


def test_every_golden_passage_exists_in_its_document():
    for item in load_golden():
        text = (REPO / item["file"]).read_text(encoding="utf-8")
        assert item["source_text"] in text, item["question"]
