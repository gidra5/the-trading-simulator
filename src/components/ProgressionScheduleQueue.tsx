import { createSignal, For, type Component } from "solid-js";
import { ArrowDown, ArrowUp, GripVertical, ListEnd, ListStart, X } from "lucide-solid";
import { t } from "../i18n/game";
import { progressionGraph, type ProgressionNode as ProgressionNodeType } from "../progression/data";
import { Button } from "../ui-kit/Button";

type ProgressionScheduleQueueProps = {
  nodes: ProgressionNodeType[];
  onInspect: (node: ProgressionNodeType) => void;
  onReorder: (from: number, to: number) => void;
  onMoveNode: (node: ProgressionNodeType, offset: -1 | 1) => void;
  onRemoveNode: (node: ProgressionNodeType) => void;
  onScheduleFirst: (node: ProgressionNodeType) => void;
  onScheduleLast: (node: ProgressionNodeType) => void;
};

export const ProgressionScheduleQueue: Component<ProgressionScheduleQueueProps> = (props) => {
  const [dragged, drag] = createSignal<ProgressionNodeType>();
  const [target, mark] = createSignal<number>();
  const clear = () => {
    drag(undefined);
    mark(undefined);
  };
  return (
    <div class="skill-queue">
      <small>{t("planner.running")}</small>
      <div class="queue-list">
        <For each={props.nodes}>
          {(node, index) => {
            const nodeTitle = () => t(`progression.node.title.${node}`);

            return (
              <div
                class="queue-item"
                data-skill={node}
                draggable={true}
                classList={{ "opacity-50": dragged() === node }}
                style={{
                  "box-shadow":
                    target() === index() && dragged() !== node
                      ? `inset 0 ${props.nodes.indexOf(dragged()!) < index() ? -2 : 2}px var(--key)`
                      : undefined,
                }}
                onDragStart={(e) => {
                  drag(node);
                  e.dataTransfer!.effectAllowed = "move";
                  e.dataTransfer!.setData("text/plain", node);
                }}
                onDragOver={(e) => {
                  if (!dragged()) return;
                  e.preventDefault();
                  mark(index());
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) mark(undefined);
                }}
                onDrop={(e) => {
                  if (!dragged()) return;
                  e.preventDefault();
                  props.onReorder(props.nodes.indexOf(dragged()!), index());
                  clear();
                }}
                onDragEnd={clear}
              >
                <GripVertical class="cursor-grab shrink-0 text-text-secondary" size={16} aria-hidden="true" />
                <Button size="sm" class="queue-skill" variant="ghost" onClick={() => props.onInspect(node)}>
                  <b>{index() + 1}</b>
                  {nodeTitle()}
                </Button>
                <div class="queue-controls">
                  <Button
                    aria-label={t("progression.scheduleQueue.moveFirst", { node: nodeTitle() })}
                    disabled={index() === 0}
                    onClick={() => props.onScheduleFirst(node)}
                    size="sm"
                    title={t("progression.scheduleQueue.moveFirst", { node: nodeTitle() })}
                    variant="icon"
                  >
                    <ListStart aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                  </Button>
                  <Button
                    aria-label={t("progression.scheduleQueue.moveLast", { node: nodeTitle() })}
                    disabled={index() === props.nodes.length - 1}
                    onClick={() => props.onScheduleLast(node)}
                    size="sm"
                    title={t("progression.scheduleQueue.moveLast", { node: nodeTitle() })}
                    variant="icon"
                  >
                    <ListEnd aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                  </Button>
                  <Button
                    aria-label={t("progression.scheduleQueue.moveUp", { node: nodeTitle() })}
                    disabled={index() === 0 || progressionGraph[node].requirements.includes(props.nodes[index() - 1])}
                    onClick={() => props.onMoveNode(node, -1)}
                    size="sm"
                    title={t("progression.scheduleQueue.moveUp", { node: nodeTitle() })}
                    variant="icon"
                  >
                    <ArrowUp aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                  </Button>
                  <Button
                    aria-label={t("progression.scheduleQueue.moveDown", { node: nodeTitle() })}
                    disabled={
                      index() === props.nodes.length - 1 ||
                      progressionGraph[props.nodes[index() + 1]].requirements.includes(node)
                    }
                    onClick={() => props.onMoveNode(node, 1)}
                    size="sm"
                    title={t("progression.scheduleQueue.moveDown", { node: nodeTitle() })}
                    variant="icon"
                  >
                    <ArrowDown aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                  </Button>
                  <Button
                    aria-label={t("planner.remove", { title: nodeTitle() })}
                    onClick={() => props.onRemoveNode(node)}
                    size="sm"
                    title={t("planner.remove", { title: nodeTitle() })}
                    variant="icon"
                  >
                    <X aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                  </Button>
                </div>
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );
};
