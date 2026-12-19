# Evals

Checks whether search finds the passage that answers each question in
`golden.json`. Runs locally, with no LLM calls and no cost:

```
cd backend
python -m evals.retrieval
```

## Results (2026-12-18, 25 questions over the project docs)

| Chunk size | Reranker | Similarity cutoff | hit@1 | hit@3 | hit@8 | MRR |
|---|---|---|---|---|---|---|
| 512 | no | 0.25 | 0.32 | 0.36 | 0.36 | 0.34 |
| 512 | no | none | 0.60 | 0.88 | 0.96 | 0.75 |
| 250 | no | none | 0.52 | 0.72 | 0.88 | 0.64 |
| 250 | yes | none | 0.76 | 0.88 | 0.96 | 0.83 |

The first row uses the old app settings and the last row the current ones. Chat
gives the top 8 chunks to the LLM, so hit@8 is how often it gets to see the answer.

With 25 questions, one question moves a score by 0.04, so treat small gaps as noise.
The settings were also chosen using these same questions. Add questions from real
documents before relying on the exact numbers.
