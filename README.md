# Film Scene Builder

Browser app to build a Film on a timeline (scenes, characters, dialogue, sounds, camera moves, start images) and export it as one **Invoke Community Edition v7** workflow that renders it with **MiniMax H3** as seamless segments with sound.

- Plan and requirements: [docs/PLAN.md](docs/PLAN.md)
- Domain terms: [GLOSSARY.md](GLOSSARY.md)
- Decisions: [docs/adr/](docs/adr/)

## Commands

```bash
bun install     # install dependencies
bun dev         # dev server with hot reload
bun test        # unit tests
bun check       # type check
bun fmt         # format
bun run build   # production build into dist/
```

## Using the exported workflow

1. In Invoke, open the Workflow Editor and load the downloaded `*.workflow.json`.
2. In the form, select the MiniMax H3 model (and the Ref2VA single-file transformer in reference mode).
3. Fill every empty image and LoRA field (they are pre-filled when an Invoke connection is set in Settings).
4. Run it. Each segment appears in the gallery; the node labelled **Film** is the joined result.

Data (films, images, API keys) is stored in this browser's IndexedDB. Catalog export never includes API keys or Invoke IDs.
