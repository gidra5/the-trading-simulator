import { createEffect, createMemo, For, Index, on, Show } from "solid-js";
import { t } from "../i18n/game";
import { clamp } from "../utils";
import "./progression-graph.css";

const statuses = ["complete", "available", "accessible", "inaccessible", "planned"] as const;
export type GraphNode<Id extends string = string> = {
  id: Id;
  title: string;
  subtitle: string;
  cost: string;
  status: (typeof statuses)[number];
  requires: readonly Id[];
  group: string;
  badge?: string;
  progress?: number;
};

const nodeWidth = 212;
const nodeHeight = 94;
const colGap = 54;
const rowGap = 16;
const pad = 18;

function layout<Id extends string>(nodes: readonly GraphNode<Id>[]) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const depths = new Map<Id, number>();
  const depthOf = (id: Id): number => {
    const known = depths.get(id);
    if (known !== undefined) return known;
    const depth = Math.max(0, ...byId.get(id)!.requires.map((parent) => depthOf(parent) + 1));
    depths.set(id, depth);
    return depth;
  };

  const placed: (GraphNode<Id> & { x: number; y: number })[] = [];
  const labels = [];
  let top = 0;
  for (const group of new Set(nodes.map((node) => node.group))) {
    labels.push({ group, top });
    top += 44;
    const members = nodes.filter((node) => node.group === group);
    const parents = (node: GraphNode<Id>) => node.requires.filter((id) => byId.get(id)!.group === group);
    const children = new Map<Id, GraphNode<Id>[]>();
    const roots = [];
    for (const node of members) {
      const prior = parents(node);
      if (prior.length !== 1) {
        roots.push(node);
        continue;
      }
      const siblings = children.get(prior[0]) ?? [];
      siblings.push(node);
      children.set(prior[0], siblings);
    }

    // Give each leaf a row. Its ancestors sit at the center of their leaf span.
    const rowsById = new Map<Id, number>();
    let rows = 0;
    for (const root of roots.sort((a, b) => depthOf(a.id) - depthOf(b.id))) {
      const branch = new Map<Id, number>();
      let leaves = 0;
      const visit = (node: GraphNode<Id>) => {
        const first = leaves;
        const next = children.get(node.id);
        if (next) next.forEach(visit);
        else leaves++;
        branch.set(node.id, (first + leaves - 1) / 2);
      };
      visit(root);
      let offset = rows;
      const prior = parents(root);
      if (prior.length) {
        // A join starts a new branch. Center it on its parents, sliding the
        // whole branch down only if another node occupies the same column.
        const center = prior.reduce((sum, id) => sum + rowsById.get(id)!, 0) / prior.length;
        offset = Math.max(0, center - branch.get(root.id)!);
        const conflicts: number[] = [];
        for (const [id, row] of branch) {
          for (const [other, taken] of rowsById) {
            if (depthOf(id) === depthOf(other)) conflicts.push(taken - row);
          }
        }
        for (const taken of conflicts.sort((a, b) => a - b)) {
          if (Math.abs(offset - taken) < 1) offset = taken + 1;
        }
      }
      for (const [id, row] of branch) rowsById.set(id, offset + row);
      rows = Math.max(rows, offset + leaves);
    }
    for (const node of members) {
      placed.push({
        ...node,
        x: pad + depthOf(node.id) * (nodeWidth + colGap),
        y: top + rowsById.get(node.id)! * (nodeHeight + rowGap),
      });
    }
    top += rows * (nodeHeight + rowGap);
  }
  const positions = new Map(placed.map((node) => [node.id, node]));
  const edges = placed.flatMap((to) =>
    to.requires.map((id) => {
      const from = positions.get(id)!;
      const x = from.x + nodeWidth;
      const y = from.y + nodeHeight / 2;
      const end = to.y + nodeHeight / 2;
      const mid = (x + to.x) / 2;
      return { from, to, curve: `M${x} ${y} C${mid} ${y}, ${mid} ${end}, ${to.x} ${end}` };
    }),
  );
  const width = Math.max(0, ...placed.map((node) => node.x)) + nodeWidth + pad;
  return { placed, labels, edges, width, height: top };
}

export function ProgressionGraph<Id extends string>(props: {
  label: string;
  nodes: readonly GraphNode<Id>[];
  selectedId: Id | null;
  onSelect: (id: Id) => void;
}) {
  const graph = createMemo(() => layout(props.nodes));
  let viewport!: HTMLDivElement;
  // Selecting a skill through a prerequisite or a picker may jump several
  // columns. Only move the map, leaving the page and inspector in place.
  createEffect(
    on(
      () => props.selectedId,
      (id) => {
        const node = graph().placed.find((entry) => entry.id === id);
        if (!node) return;
        const { scrollLeft, scrollTop, clientWidth, clientHeight } = viewport;
        if (node.x < scrollLeft || node.x + nodeWidth > scrollLeft + clientWidth)
          viewport.scrollLeft = node.x + (nodeWidth - clientWidth) / 2;
        if (node.y < scrollTop || node.y + nodeHeight > scrollTop + clientHeight)
          viewport.scrollTop = node.y + (nodeHeight - clientHeight) / 2;
      },
    ),
  );
  return (
    <div class="progression-graph" role="region" aria-label={props.label}>
      <div class="progression-graph-legend">
        <For each={statuses}>{(status) => <span data-status={status}>{t(`progression.status.${status}`)}</span>}</For>
      </div>
      <div ref={viewport} class="progression-graph-scroll">
        <div class="progression-graph-canvas" style={{ width: `${graph().width}px`, height: `${graph().height}px` }}>
          <For each={graph().labels}>
            {({ group, top }) => (
              <div class="progression-graph-group" style={{ top: `${top}px` }}>
                <span>{group}</span>
              </div>
            )}
          </For>
          <svg class="progression-graph-edges" width={graph().width} height={graph().height} aria-hidden="true">
            <For each={graph().edges}>
              {({ from, to, curve }) => (
                <path
                  d={curve}
                  class="progression-graph-edge"
                  data-status={to.status}
                  classList={{ active: props.selectedId === from.id || props.selectedId === to.id }}
                />
              )}
            </For>
          </svg>
          <Index each={graph().placed}>
            {(node) => (
              <button
                type="button"
                class="progression-graph-node"
                data-node={node().id}
                data-status={node().status}
                aria-pressed={props.selectedId === node().id}
                aria-label={[node().title, t(`progression.status.${node().status}`), node().cost]
                  .filter(Boolean)
                  .join(" · ")}
                title={node().subtitle}
                style={{
                  left: `${node().x}px`,
                  top: `${node().y}px`,
                  width: `${nodeWidth}px`,
                  height: `${nodeHeight}px`,
                }}
                onClick={() => props.onSelect(node().id)}
              >
                <span class="progression-graph-node-head">
                  <b>{node().title}</b>
                  <Show when={node().badge}>{(badge) => <span class="progression-graph-badge">{badge()}</span>}</Show>
                </span>
                <span class="progression-graph-subtitle">{node().subtitle}</span>
                <span class="progression-graph-node-foot">
                  <span>{t(`progression.status.${node().status}`)}</span>
                  <Show
                    when={
                      node().progress !== undefined && node().status !== "complete" && node().status !== "inaccessible"
                    }
                  >
                    <span class="progression-graph-bar">
                      <span style={{ width: `${clamp(node().progress!, 0, 1) * 100}%` }} />
                    </span>
                  </Show>
                  <span>{node().cost}</span>
                </span>
              </button>
            )}
          </Index>
        </div>
      </div>
    </div>
  );
}
