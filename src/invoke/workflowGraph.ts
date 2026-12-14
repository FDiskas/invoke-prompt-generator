import {
  NODE_CATALOG,
  type NodeType,
  nodeAcceptsInput,
  nodeHasOutput,
} from "./nodeCatalog";

export const WORKFLOW_SCHEMA_VERSION = "4.0.0";
const NODE_SPACING_X = 480;
const NODE_SPACING_Y = 360;

interface WorkflowInput {
  name: string;
  label: string;
  description: string;
  value: unknown;
}

export interface WorkflowNode {
  id: string;
  type: "invocation";
  position: { x: number; y: number };
  data: {
    id: string;
    type: NodeType;
    version: string;
    nodePack: "invokeai";
    label: string;
    notes: string;
    isOpen: boolean;
    isIntermediate: boolean;
    useCache: boolean;
    inputs: Record<string, WorkflowInput>;
  };
}

export interface WorkflowEdge {
  id: string;
  type: "default";
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
}

export interface FieldIdentifier {
  nodeId: string;
  fieldName: string;
}

type FormElement =
  | {
      id: string;
      parentId?: string;
      type: "container";
      data: { layout: "column" | "row"; children: string[] };
    }
  | { id: string; parentId: string; type: "heading"; data: { content: string } }
  | { id: string; parentId: string; type: "text"; data: { content: string } }
  | {
      id: string;
      parentId: string;
      type: "node-field";
      data: {
        fieldIdentifier: FieldIdentifier;
        showDescription: boolean;
        /** Shows Invoke's dice button, which puts a random value into a number field. */
        showShuffle: boolean;
        settings?: IntegerFieldSettings;
      };
    };

/** Form settings of an integer field, in the shape of Invoke's own default workflows. */
interface IntegerFieldSettings {
  type: "integer-field-config";
  showShuffle: boolean;
  component: "number-input";
}

interface FormField {
  field: FieldIdentifier;
  showShuffle: boolean;
}

export interface WorkflowJson {
  name: string;
  author: string;
  description: string;
  version: string;
  contact: string;
  tags: string;
  notes: string;
  exposedFields: FieldIdentifier[];
  meta: { category: "user"; version: string };
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  form: { elements: Record<string, FormElement>; rootElementId: string };
}

export interface NodeOptions {
  label?: string;
  notes?: string;
  isIntermediate?: boolean;
  useCache?: boolean;
  /** Grid cell on the editor canvas: column and row. */
  cell?: [number, number];
}

export interface WorkflowInfo {
  name: string;
  description: string;
  notes: string;
}

const ROOT_ELEMENT_ID = "root";

/** Builds an Invoke workflow and refuses any node, input or edge that Invoke v7 would not accept. */
export class WorkflowGraph {
  private readonly nodes: WorkflowNode[] = [];
  private readonly edges: WorkflowEdge[] = [];
  private readonly exposed: FieldIdentifier[] = [];
  private readonly formSections = new Map<
    string,
    { label: string; fields: FormField[] }
  >();
  private nextId = 0;

  addNode(
    type: NodeType,
    inputs: Record<string, unknown> = {},
    options: NodeOptions = {},
  ): string {
    const id = `${type}-${this.nextId++}`;
    const spec = NODE_CATALOG[type];
    const values: Record<string, unknown> = { ...spec.inputs, ...inputs };
    for (const name of Object.keys(inputs)) {
      if (!(name in spec.inputs)) {
        throw new Error(`Node ${type} has no stored input "${name}"`);
      }
    }
    const [column, row] = options.cell ?? [0, 0];
    this.nodes.push({
      id,
      type: "invocation",
      position: { x: column * NODE_SPACING_X, y: row * NODE_SPACING_Y },
      data: {
        id,
        type,
        version: spec.version,
        nodePack: "invokeai",
        label: options.label ?? "",
        notes: options.notes ?? "",
        isOpen: true,
        isIntermediate: options.isIntermediate ?? true,
        useCache: options.useCache ?? true,
        inputs: Object.fromEntries(
          Object.entries(values).map(([name, value]) => [
            name,
            { name, label: "", description: "", value },
          ]),
        ),
      },
    });
    return id;
  }

  connect(
    source: string,
    sourceHandle: string,
    target: string,
    targetHandle: string,
  ): void {
    const sourceType = this.nodeType(source);
    const targetType = this.nodeType(target);
    if (!nodeHasOutput(sourceType, sourceHandle)) {
      throw new Error(`Node ${sourceType} has no output "${sourceHandle}"`);
    }
    if (!nodeAcceptsInput(targetType, targetHandle)) {
      throw new Error(`Node ${targetType} has no input "${targetHandle}"`);
    }
    this.edges.push({
      id: `edge-${source}-${sourceHandle}-${target}-${targetHandle}`,
      type: "default",
      source,
      sourceHandle,
      target,
      targetHandle,
    });
  }

  /** Shows a stored input in the workflow's form, under `section`. */
  expose(field: FieldIdentifier, section: string): void {
    this.addFormField({ field, showShuffle: false }, section);
  }

  /** Shows a stored integer input in the form with Invoke's dice button, which picks a random value. */
  exposeWithShuffle(field: FieldIdentifier, section: string): void {
    this.addFormField({ field, showShuffle: true }, section);
  }

  private addFormField(formField: FormField, section: string): void {
    const { field } = formField;
    if (!nodeAcceptsInput(this.nodeType(field.nodeId), field.fieldName)) {
      throw new Error(`Cannot expose unknown field ${field.fieldName}`);
    }
    this.exposed.push(field);
    const sectionEntry = this.formSections.get(section) ?? {
      label: section,
      fields: [],
    };
    sectionEntry.fields.push(formField);
    this.formSections.set(section, sectionEntry);
  }

  /** Sets the label of a stored input, shown next to the field in the form. */
  labelInput(field: FieldIdentifier, label: string): void {
    const input = this.findNode(field.nodeId).data.inputs[field.fieldName];
    if (!input) {
      throw new Error(
        `Node ${field.nodeId} has no stored input "${field.fieldName}"`,
      );
    }
    input.label = label;
  }

  toJson(info: WorkflowInfo): WorkflowJson {
    return {
      name: info.name,
      author: "Film Scene Builder",
      description: info.description,
      version: "1.0.0",
      contact: "",
      tags: "video, minimax h3",
      notes: info.notes,
      exposedFields: [...this.exposed],
      meta: { category: "user", version: WORKFLOW_SCHEMA_VERSION },
      nodes: structuredClone(this.nodes),
      edges: [...this.edges],
      form: this.buildForm(),
    };
  }

  private buildForm(): WorkflowJson["form"] {
    const elements: Record<string, FormElement> = {};
    const rootChildren: string[] = [];
    [...this.formSections.values()].forEach((section, sectionIndex) => {
      const headingId = `heading-${sectionIndex}`;
      elements[headingId] = {
        id: headingId,
        parentId: ROOT_ELEMENT_ID,
        type: "heading",
        data: { content: section.label },
      };
      rootChildren.push(headingId);
      section.fields.forEach(({ field, showShuffle }, fieldIndex) => {
        const fieldId = `field-${sectionIndex}-${fieldIndex}`;
        const settings: IntegerFieldSettings | undefined = showShuffle
          ? {
              type: "integer-field-config",
              showShuffle,
              component: "number-input",
            }
          : undefined;
        elements[fieldId] = {
          id: fieldId,
          parentId: ROOT_ELEMENT_ID,
          type: "node-field",
          data: {
            fieldIdentifier: field,
            showDescription: false,
            showShuffle,
            ...(settings && { settings }),
          },
        };
        rootChildren.push(fieldId);
      });
    });
    elements[ROOT_ELEMENT_ID] = {
      id: ROOT_ELEMENT_ID,
      type: "container",
      data: { layout: "column", children: rootChildren },
    };
    return { elements, rootElementId: ROOT_ELEMENT_ID };
  }

  private findNode(nodeId: string): WorkflowNode {
    const node = this.nodes.find((candidate) => candidate.id === nodeId);
    if (!node) {
      throw new Error(`Unknown node ${nodeId}`);
    }
    return node;
  }

  private nodeType(nodeId: string): NodeType {
    return this.findNode(nodeId).data.type;
  }
}
