export interface Heading {
  lvl: number
  content: string
  slug: string
}
class Node {
  parent: Node | null
  lvl: number
  label: string
  slug: string
  children: Node[]
  constructor (item: Heading & { parent: Node | null }) {
    const { parent, lvl, content, slug } = item
    this.parent = parent
    this.lvl = lvl
    this.label = content
    this.slug = slug
    this.children = []
  }

  // Add child node.
  addChild (node: Node) {
    this.children.push(node)
  }
}

const findParent = (item: Heading, lastNode: Node | null, rootNode: Node): Node => {
  if (!lastNode) {
    return rootNode
  }
  const { lvl: lastLvl } = lastNode
  const { lvl } = item

  if (lvl < lastLvl) {
    return findParent(item, lastNode.parent, rootNode)
  } else if (lvl === lastLvl) {
    return lastNode.parent ?? rootNode
  } else {
    return lastNode
  }
}

const listToTree = (list: Heading[]) => {
  const rootNode = new Node({ parent: null, lvl: 0, content: '', slug: '' })
  let lastNode = null

  for (const item of list) {
    const parent = findParent(item, lastNode, rootNode)

    const node = new Node({ parent, ...item })
    parent.addChild(node)
    lastNode = node
  }

  return rootNode.children
}

export default listToTree
