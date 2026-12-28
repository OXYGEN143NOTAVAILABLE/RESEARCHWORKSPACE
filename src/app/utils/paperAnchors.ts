export function locateQuote(text: string, quote: string, start: number) {
  if (!quote) return -1;
  if (text.slice(start, start + quote.length) === quote) return start;
  const first = text.indexOf(quote);
  return first >= 0 && text.indexOf(quote, first + 1) === -1 ? first : -1;
}

export function highlightQuote(root: HTMLElement, quote: string, offset: number) {
  const start = locateQuote(root.textContent ?? '', quote, offset);
  if (start < 0) return false;
  const end = start + quote.length;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let position = 0;
  const range = document.createRange();
  let started = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (!started && start < position + length) { range.setStart(node, start - position); started = true; }
    if (started && end <= position + length) {
      range.setEnd(node, end - position);
      if (typeof Highlight !== 'undefined' && CSS.highlights) CSS.highlights.set('paper-comment-anchor', new Highlight(range));
      else {
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      (range.startContainer.parentElement ?? root).scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return true;
    }
    position += length;
  }
  return false;
}
