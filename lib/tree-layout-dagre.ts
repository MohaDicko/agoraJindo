import dagre from "@dagrejs/dagre"
import { Position, type Edge, type Node } from "@xyflow/react"

const NODE_WIDTH = 230
const NODE_HEIGHT = 110

export type TreeDirection = "TB" | "LR"

/**
 * Computes a clean, non-overlapping hierarchical layout using Dagre
 * for React Flow genealogy nodes and edges.
 */
export function applyDagreTreeLayout(
  nodes: Node[],
  edges: Edge[],
  direction: TreeDirection = "TB"
): { nodes: Node[]; edges: Edge[] } {
  if (nodes.length === 0) return { nodes, edges }

  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))

  const isHorizontal = direction === "LR"
  g.setGraph({
    rankdir: direction,
    nodesep: isHorizontal ? 55 : 70,
    ranksep: isHorizontal ? 140 : 120,
    edgesep: 30,
  })

  for (const node of nodes) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }

  for (const edge of edges) {
    // Only feed parent-child edges to Dagre hierarchy so spouses stay aligned on the same rank
    if (edge.type !== "spouse") {
      g.setEdge(edge.source, edge.target)
    }
  }

  dagre.layout(g)

  const layoutedNodes = nodes.map((node) => {
    const pos = g.node(node.id)
    if (!pos) return node

    return {
      ...node,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
    }
  })

  return { nodes: layoutedNodes, edges }
}
