"""
Retrieval eval: does search find the passage that answers each question?

Uses the real chunker, embedding model and reranker, but no database and no LLM,
so it is free and can be run any time:

    python -m evals.retrieval

A chunk counts as correct when it comes from the right file and contains the
golden source_text. Metrics:
  hit@k  share of questions with a correct chunk in the top k
  MRR    average of 1/rank of the first correct chunk (1.0 = always first)
"""

import json
from pathlib import Path

from langchain_core.documents import Document

from app.config.settings import settings
from app.services.chunking_service import ChunkingService
from app.services.document_parser_service import ParsedDocument
from app.services.embedding_service import _embed_query_sync, _embed_texts_sync
from app.services.reranker_service import score_sync

REPO = Path(__file__).resolve().parents[2]
GOLDEN = Path(__file__).with_name("golden.json")

# (chunk size, overlap, rerank, similarity cutoff), old settings first
CONFIGS = [
    (512, 64, False, 0.25),
    (512, 64, False, 0.0),
    (250, 40, False, 0.0),
    (250, 40, True, 0.0),
]


def load_golden() -> list[dict]:
    return json.loads(GOLDEN.read_text(encoding="utf-8"))


def chunk_corpus(size: int, overlap: int) -> list[tuple[str, str]]:
    """Return (file, text) for every chunk of every file used by the golden set."""
    chunker = ChunkingService(chunk_size=size, chunk_overlap=overlap)
    chunks = []
    for file in sorted({g["file"] for g in load_golden()}):
        text = (REPO / file).read_text(encoding="utf-8")
        parsed = ParsedDocument(
            pages=[Document(page_content=text, metadata={})],
            file_type="txt",
            original_filename=file,
            storage_path=file,
        )
        chunks += [(file, c.content) for c in chunker.split(parsed, document_id=file)]
    return chunks


def evaluate(size: int, overlap: int, rerank: bool, cutoff: float = 0.0) -> dict[str, float]:
    chunks = chunk_corpus(size, overlap)
    vectors = _embed_texts_sync([text for _, text in chunks])
    ranks = []
    for item in load_golden():
        query = _embed_query_sync(item["question"])
        similarity = [sum(a * b for a, b in zip(query, v)) for v in vectors]
        order = sorted(range(len(chunks)), key=similarity.__getitem__, reverse=True)
        order = [i for i in order[: settings.RERANK_CANDIDATES] if similarity[i] >= cutoff]
        if rerank:
            scores = score_sync(item["question"], [chunks[i][1] for i in order])
            order = [i for _, i in sorted(zip(scores, order), key=lambda p: -p[0])]
        ranks.append(
            next(
                (
                    rank
                    for rank, i in enumerate(order, 1)
                    if chunks[i][0] == item["file"] and item["source_text"] in chunks[i][1]
                ),
                None,
            )
        )
    result = {f"hit@{k}": sum(r is not None and r <= k for r in ranks) / len(ranks) for k in (1, 3, 8)}
    result["MRR"] = sum(1 / r for r in ranks if r) / len(ranks)
    return result


def main() -> None:
    print(f"{len(load_golden())} questions\n")
    print("| Chunk size | Reranker | Similarity cutoff | hit@1 | hit@3 | hit@8 | MRR |")
    print("|---|---|---|---|---|---|---|")
    for size, overlap, rerank, cutoff in CONFIGS:
        r = evaluate(size, overlap, rerank, cutoff)
        cells = " | ".join(f"{v:.2f}" for v in r.values())
        print(f"| {size} | {'yes' if rerank else 'no'} | {cutoff or 'none'} | {cells} |")


if __name__ == "__main__":
    main()
