---
name: invoke-v7-workflow-json
description: Shape of an InvokeAI 7.x exported workflow JSON (top-level keys, nodes, edges, meta version)
keywords: [invoke, workflow, json, export, schema, nodes, edges]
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
- `WorkflowGraph.addNode` puts a node without `cell` at (0, 0). Give every node a cell, or nodes stack on the model loader and users think they are missing.

Related: [[invoke-v7-video-nodes]]
