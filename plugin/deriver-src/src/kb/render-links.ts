export function renderLinks<Link extends { start: number, end: number }>(text: string, links: readonly Link[], render: (link: Link, written: string) => string): string {
  let rendered = ''
  let position = 0
  for (const link of links) {
    if (link.start < position) continue
    rendered += text.slice(position, link.start) + render(link, text.slice(link.start, link.end))
    position = link.end
  }
  return rendered + text.slice(position)
}
