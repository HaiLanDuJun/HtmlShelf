export interface ExtractedHtmlMetadata {
  title: string;
  titleTag: string;
  firstH1: string;
  description: string;
  headings: string[];
  headingsText: string;
}

function normalizeWhitespace(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Extract lightweight metadata from an HTML string without executing scripts
 * or retaining full body content.
 */
export function extractHtmlMetadata(
  html: string,
  fallbackFileName = ''
): ExtractedHtmlMetadata {
  const safeHtml = typeof html === 'string' ? html : '';
  const fallback = normalizeWhitespace(fallbackFileName);

  if (!safeHtml.trim()) {
    return {
      title: fallback,
      titleTag: '',
      firstH1: '',
      description: '',
      headings: [],
      headingsText: '',
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(safeHtml, 'text/html');

  const titleEl = doc.querySelector('title');
  const titleTag = normalizeWhitespace(titleEl?.textContent);

  let firstH1 = '';
  const headings: string[] = [];
  const headingNodes = doc.querySelectorAll('h1, h2, h3');

  for (const node of headingNodes) {
    const text = normalizeWhitespace(node.textContent);
    if (!text) continue;
    if (node.tagName === 'H1' && !firstH1) {
      firstH1 = text;
    }
    headings.push(text);
  }

  let description = '';
  const metaNodes = doc.querySelectorAll('meta[name]');
  for (const meta of metaNodes) {
    const nameAttr = (meta.getAttribute('name') ?? '').trim().toLowerCase();
    if (nameAttr === 'description') {
      const content = normalizeWhitespace(meta.getAttribute('content'));
      if (content) {
        description = content;
        break;
      }
    }
  }

  const title = titleTag || firstH1 || fallback;

  return {
    title,
    titleTag,
    firstH1,
    description,
    headings,
    headingsText: headings.join(' '),
  };
}
