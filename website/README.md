# The documentation website

Published at <https://koryei.github.io/Orchid/>. It is rebuilt whenever `main`
changes, by `.github/workflows/site.yml`, using
[MDX.new](https://github.com/mdx-new/app).

| File | What it does |
|---|---|
| `docs/` | The written pages. SubQ Savant wrote them from the repository and the run's logs. |
| `generate.py` | Rewrites those pages. Needs `SUBQ_API_KEY` and, for the post-mortem, the run's logs. |
| `collect.py` | Gathers the pages, project documents, package catalog and package READMEs into `content/`. |
| `docs.config.json`, `theme.json` | Site name, address and look. |

## How the pages were checked

Every figure on the written pages was looked up in the source material, the
quickstart was run against the sample package (two mistakes were corrected by
hand), and MDX.new's link check passes. That does not make every sentence right:
they are still a model's summary and were not all reviewed by a person.

## Build it yourself

```bash
git clone https://github.com/mdx-new/app .mdxnew
pnpm --dir .mdxnew install
python3 website/collect.py
pnpm --dir .mdxnew cli build --root "$PWD/website"
```
