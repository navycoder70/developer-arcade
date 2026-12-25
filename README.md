# Dev Arcade

[Play in English](https://navycoder70.github.io/arcade/?lang=en) · [Türkçe oyna](https://navycoder70.github.io/arcade/?lang=tr)

Nine short, original puzzles across three skills.

- Load balancing. Pack a fixed sequence of jobs onto servers without exceeding capacity. Undo and replay decisions.
- SQL hunt. Find a predicate that selects exactly the target set. A local predicate simulator checks the selected rows.
- AI threshold. Explore the cost of false positives and missed positives on labeled synthetic scores.

Completion is stored locally per level. No login or tracking. Use Node 22 for tests and Python 3 for preview.

```sh
npm test
python -m http.server 8000 --directory web
```

Tests enumerate possible server assignments, verify filter targets and evaluate threshold minima. Lesson data is fixed to make decisions reproducible.
