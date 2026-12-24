import { batch, createEffect, createSignal } from "solid-js";
import {
  careerPaths,
  ProgressionMetric,
  ProgressionNode,
  type ProgressionGraph,
  type ProgressionMetrics,
} from "./data";
import { assert } from "../utils";
import { Resource, resourceValues, type InventoryState } from "../economy/inventory";

// nodes that have all their progression node requirements fulfilled
type ProgressionFrontierNode = ProgressionNode;
type ProgressionFrontier = Array<ProgressionFrontierNode>;

// complete - the node is already completed
// available - the node is available for completion
// accessible - the node is at the frontier but cant be completed yet
// inaccessible - the node is completely outside of the frontier
type ProgressionNodeStatus = "complete" | "available" | "accessible" | "inaccessible";

type NodeSchedulerSnapshot = {
  nodes: ProgressionFrontierNode[];
};

export type ProgressionSnapshot = {
  frontier: ProgressionFrontier;
  metrics: ProgressionMetrics;
  scheduler: NodeSchedulerSnapshot;
};

const getInitialFrontier = (graph: ProgressionGraph): ProgressionFrontier => {
  return Object.keys(graph).filter((node) => {
    const graphNode = graph[node as keyof ProgressionGraph];
    return graphNode.requirements.length === 0;
  }) as ProgressionNode[];
};

const metricValues = Object.values(ProgressionMetric) as ProgressionMetric[];

const createNodeScheduler = (
  isAtFrontier: (node: ProgressionNode) => boolean,
  onComplete: (node: ProgressionFrontierNode) => boolean,
) => {
  const [nodes, setNodes] = createSignal<ProgressionFrontierNode[]>([]);
  const canSchedule = (node: ProgressionNode) => isAtFrontier(node) || nodes().includes(node);
  const toggle = (node: ProgressionFrontierNode) => {
    if (!canSchedule(node)) return;
    setNodes((current) =>
      current.includes(node) ? current.filter((scheduledNode) => scheduledNode !== node) : [...current, node],
    );
  };

  const scheduleFirst = (node: ProgressionFrontierNode) => {
    if (!canSchedule(node)) return;
    setNodes((current) => [node, ...current.filter((scheduledNode) => scheduledNode !== node)]);
  };

  const scheduleLast = (node: ProgressionFrontierNode) => {
    if (!canSchedule(node)) return;
    setNodes((current) => [...current.filter((scheduledNode) => scheduledNode !== node), node]);
  };

  const reorder = (fromIndex: number, toIndex: number) => {
    const next = [...nodes()];
    if (fromIndex === toIndex || !next[fromIndex] || !next[toIndex]) return;
    const [node] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, node);
    setNodes(next);
  };
  const move = (node: ProgressionFrontierNode, offset: -1 | 1) => {
    const index = nodes().indexOf(node);
    reorder(index, index + offset);
  };

  const getNodeOrder = (node: ProgressionFrontierNode) => {
    const index = nodes().indexOf(node);
    return index === -1 ? undefined : index + 1;
  };

  const snapshot = (): NodeSchedulerSnapshot => ({
    nodes: nodes(),
  });

  const restore = (snapshot: NodeSchedulerSnapshot): void => {
    setNodes(snapshot.nodes);
  };

  createEffect(() => {
    for (const node of nodes()) {
      if (!onComplete(node)) break;
    }
  });

  return { nodes, getNodeOrder, move, reorder, restore, scheduleFirst, scheduleLast, snapshot, toggle };
};

export type ProgressionState = ReturnType<typeof createProgression>;
export const createProgression = (graph: ProgressionGraph, inventory: InventoryState) => {
  const [frontier, setFrontier] = createSignal<ProgressionFrontier>(getInitialFrontier(graph));
  const [metrics, setMetrics] = createSignal<ProgressionMetrics>({
    [ProgressionMetric.Handwork]: 0,
    [ProgressionMetric.LeveragedTime]: 0,
    [ProgressionMetric.Trades]: 0,
  });

  const nodes = Object.keys(graph) as ProgressionFrontierNode[];

  const compareNodeWithFrontier = (node: ProgressionFrontierNode, currentFrontier: ProgressionFrontier): number => {
    if (currentFrontier.includes(node)) return 0;
    if (graph[node].requirements.every((requiredNode) => compareNodeWithFrontier(requiredNode, currentFrontier) < 0)) {
      return -1;
    }
    return 1;
  };

  const isAtFrontier = (node: ProgressionFrontierNode) => frontier().includes(node);
  const compareWithFrontier = (node: ProgressionFrontierNode): number => compareNodeWithFrontier(node, frontier());
  const isComplete = (node: ProgressionFrontierNode) => compareWithFrontier(node) < 0;

  const specialties = careerPaths.filter((node) => node !== ProgressionNode.Handwork);
  const fees = [5, 12, 45, 100, 200, 400, 800, 1600];
  const price = (node: ProgressionNode) => {
    if (!specialties.some((key) => key === node) || isComplete(node)) return graph[node].prices;
    const earned = specialties.filter(isComplete).length;
    return { ...graph[node].prices, [Resource.Money]: fees[earned] };
  };

  const getStatus = (node: ProgressionFrontierNode): ProgressionNodeStatus => {
    const comparison = compareWithFrontier(node);

    if (comparison < 0) return "complete";
    if (comparison > 0) return "inaccessible";
    if (isAvailable(node)) return "available";
    return "accessible";
  };

  const isMilestoneReached = (metric: ProgressionMetric, value: number) => {
    return metrics()[metric] >= value;
  };

  const isAffordable = (resource: Resource, price: number) => {
    return inventory.resources()[resource] >= price;
  };

  const advanceFrontier = (node: ProgressionFrontierNode) => {
    assert(isAvailable(node));

    const nextFrontier = frontier().filter((frontierNode) => frontierNode !== node);
    const accessibleNodes = nodes.filter((_node) => graph[_node as ProgressionNode].requirements.includes(node));
    nextFrontier.push(...accessibleNodes);

    batch(() => {
      const prices = price(node);
      for (const resource of resourceValues) inventory.removeResource(resource, prices[resource] ?? 0);

      setFrontier(nextFrontier);
      if (scheduler.nodes().includes(node)) scheduler.toggle(node);
    });
  };

  const isAvailable = (node: ProgressionFrontierNode) => {
    if (!isAtFrontier(node)) return false;

    const graphNode = graph[node];
    assert(graphNode.requirements.every(isComplete));

    const areMilestonesReached = metricValues.every((metric) =>
      isMilestoneReached(metric, graphNode.milestones[metric] ?? 0),
    );
    const prices = price(node);
    const arePricesAffordable = resourceValues.every((resource) => isAffordable(resource, prices[resource] ?? 0));

    return areMilestonesReached && arePricesAffordable;
  };

  const scheduler = createNodeScheduler(isAtFrontier, (node) => {
    if (!isAvailable(node)) return false;
    advanceFrontier(node);
    return true;
  });

  const addMetric = (metric: ProgressionMetric, value: number) => {
    setMetrics((current) => ({ ...current, [metric]: current[metric] + value }));
  };

  const snapshot = (): ProgressionSnapshot => ({
    frontier: frontier(),
    metrics: metrics(),
    scheduler: scheduler.snapshot(),
  });

  const restore = (snapshot: ProgressionSnapshot): void => {
    batch(() => {
      setFrontier(snapshot.frontier);
      setMetrics(snapshot.metrics);
      scheduler.restore(snapshot.scheduler);
    });
  };

  return {
    graph,

    frontier,
    metrics,
    scheduler,
    addMetric,
    restore,
    snapshot,

    price,
    advanceFrontier,
    getStatus,
    isComplete,
  };
};
