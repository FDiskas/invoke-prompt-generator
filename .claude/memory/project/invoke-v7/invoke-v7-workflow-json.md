---
name: invoke-v7-workflow-json
description: Shape of an InvokeAI 7.x exported workflow JSON (top-level keys, nodes, edges, meta version)
keywords: [invoke, workflow, json, export, schema, nodes, edges, form, seed, shuffle, randomize]
source: research of invoke-ai/InvokeAI tag v7.0.0 (webv2/src/features/workflow/core/workflowJson.ts)
updated: 2026-12-14
---

### Rule / Fact
- Top-level: `name, author, description, version, contact, tags, notes, exposedFields, meta {category, version}, nodes, edges, form {elements, rootElementId}`.
- Node: `{id, type:"invocation", position:{x,y}, data:{id, type, version, nodePack:"invokeai", label, notes, isOpen, isIntermediate, useCache, inputs:{<field>:{name,label,description,value}}}}`.
- Edge: `{id, source, sourceHandle, target, targetHandle, type:"default"}` (`"loop_linkage"` for For loops).
- Emit `meta.version: "4.0.0"`.

### Why
Legacy zod schema requires literal `"4.0.0"`; new UI download writes `"3.0.0"` but its importer ignores `meta`. `"4.0.0"` passes both.

### How to apply
- Copy node `data.version` values from `invokeai/app/invocations/` or `default_workflows/*.json` at v7.0.0; wrong versions fail import.
- Reference file: `default_workflows/Text to Video - MiniMax H3.json`.
- Form dice button (View tab): `node-field` element `data.showShuffle: true` (read by webv2 `ui/linear/NodeFieldControl.tsx`; also put `settings: {type:"integer-field-config", showShuffle, component:"number-input"}`). Works only on an unconnected Integer/Float direct input; random range 0…4294967295 when unbounded. Inputs named `seed` with max SEED_MAX get a seed-mode control instead; `minimax_h3_denoise.seed` has no bounds, so it gets neither — expose an `integer` node ("Seed") and wire it (plus `add` 1.0.1 for Segment n) into each denoise.
- `WorkflowGraph.addNode` puts a node without `cell` at (0, 0). Give every node a cell, or nodes stack on the model loader and users think they are missing.

Related: [[invoke-v7-video-nodes]]
