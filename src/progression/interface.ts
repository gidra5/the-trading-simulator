import { batch, createEffect, createMemo, createSignal } from "solid-js";
import {
  careerPaths,
  ProgressionMetric,
  ProgressionNode,
  type ProgressionGraph,
  type ProgressionMetrics,
  type ProgressionNodeData,
} from "./data";
import { assert } from "../utils";
import { Resource, resourceValues, type InventoryState } from "../economy/inventory";

// nodes that have all their progression node requirements fulfilled
export type ProgressionFrontierNode = ProgressionNode;
export type ProgressionFrontier = Array<ProgressionFrontierNode>;

// complete - the node is already completed
// available - the node is available for completion
// accessible - the node is at the frontier but cant be completed yet
// inaccessible - the node is completely outside of the frontier
type ProgressionNodeStatus = "complete" | "available" | "accessible" | "inaccessible";

export type ProgressionTierNodeData = { node: ProgressionNode } & ProgressionNodeData;
type ProgressionTier = ProgressionTierNodeData[];
export type ProgressionTierList = ProgressionTier[];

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

const createNodeScheduler = (onComplete: (node: ProgressionFrontierNode) => boolean) => {
  const [nodes, setNodes] = createSignal<ProgressionFrontierNode[]>([]);
  const toggle = (node: ProgressionFrontierNode) => {
    setNodes((current) =>
      current.includes(node) ? current.filter((scheduledNode) => scheduledNode !== node) : [...current, node],
    );
  };

  const scheduleFirst = (node: ProgressionFrontierNode) => {
    setNodes((current) => [node, ...current.filter((scheduledNode) => scheduledNode !== node)]);
  };

  const scheduleLast = (node: ProgressionFrontierNode) => {
    setNodes((current) => [...current.filter((scheduledNode) => scheduledNode !== node), node]);
  };

  const move = (node: ProgressionFrontierNode, offset: -1 | 1) => {
    setNodes((current) => {
      const index = current.indexOf(node);
      const nextIndex = index + offset;

      if (index === -1 || nextIndex < 0 || nextIndex >= current.length) return current;

      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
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

  return { nodes, getNodeOrder, move, restore, scheduleFirst, scheduleLast, snapshot, toggle };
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
  const fees = [5, 12, 30, 65, 125, 240, 480, 960];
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

  const scheduler = createNodeScheduler((node) => {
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

  const tierListState = createMemo<{ list: ProgressionTierList; frontier: ProgressionFrontier }>(
    (state) => {
      const tiers = state.list;
      const delta = frontier().filter((node) => !state.frontier.includes(node));
      if (delta.length === 0) return state;

      for (const node of delta) {
        const requirements = graph[node].requirements;
        const tier = tiers.findLastIndex((tier) => tier.some((node) => requirements.includes(node.node)));
        const nodeTier = tiers[tier + 1] ?? [];
        tiers[tier + 1] = [...nodeTier, { node, ...graph[node] }];
      }

      return { list: tiers, frontier: frontier() };
    },
    { list: [[]], frontier: [] },
    { equals: false },
  );
  const tierList = () => tierListState().list;

  return {
    graph,

    frontier,
    metrics,
    scheduler,
    addMetric,
    restore,
    snapshot,

    tierList,
    price,
    advanceFrontier,
    getStatus,
    isComplete,
  };
};
