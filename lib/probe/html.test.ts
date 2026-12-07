import { describe, expect, it } from 'vitest';
import {
  decodeEntities,
  excerptAround,
  htmlToText,
  oneLine,
  structuredText,
} from './html';

describe('decodeEntities', () => {
  it('decodes named and numeric entities', () => {
    expect(decodeEntities('Fish &amp; chips &hellip; &#8377;500')).toBe(
      'Fish & chips … ₹500',
    );
  });

  it('leaves unknown entities intact', () => {
    expect(decodeEntities('&notarealentity;')).toBe('&notarealentity;');
  });
});

describe('htmlToText', () => {
  it('drops scripts, styles and tags while keeping headings and paragraphs', () => {
    const text = htmlToText(`
      <html><head><style>.x{color:red}</style></head>
      <body>
        <h1>Aliyar Dam</h1>
        <p>Built between 1959 and 1969.</p>
        <script>alert('do not read me')</script>
        <ul><li>Boating</li><li>Park</li></ul>
      </body></html>
    `);

    expect(text).toContain('Aliyar Dam');
    expect(text).toContain('Built between 1959 and 1969.');
    expect(text).toContain('Boating');
    expect(text).not.toContain('color:red');
    expect(text).not.toContain('do not read me');
  });
});

describe('structuredText', () => {
  it('keeps main prose and table cells, and drops page chrome', () => {
    const text = structuredText(`
      <html><body>
        <header>Skip to content | Menu</header>
        <nav>Home / Places</nav>
        <main>
          <h1>Kovai Kutralam</h1>
          <p>Kovai Kutralam is a scenic waterfall in the Siruvani hill ranges.</p>
          <p>Kovai Kutralam is a scenic waterfall in the Siruvani hill ranges.</p>
          <table><tr><td>Distance from Coimbatore</td><td>35 km</td></tr></table>
          <ul><li>Entry is subject to forest permission.</li></ul>
        </main>
        <footer>Copyright 2026</footer>
      </body></html>
    `);

    expect(text).toContain('Kovai Kutralam is a scenic waterfall');
    expect(text).toContain('Distance from Coimbatore');
    expect(text).toContain('35 km');
    expect(text).toContain('Entry is subject to forest permission.');
    expect(text).not.toContain('Skip to content');
    expect(text).not.toContain('Home / Places');
    expect(text).not.toContain('Copyright 2026');
    expect(text.match(/Kovai Kutralam is a scenic/g)).toHaveLength(1);
  });
});

describe('oneLine and excerptAround', () => {
  it('collapses whitespace and caps long text at a word boundary', () => {
    const line = oneLine('alpha   beta\n gamma '.repeat(40), 60);
    expect(line.length).toBeLessThanOrEqual(61);
    expect(line).not.toContain('\n');
    expect(line.endsWith('…')).toBe(true);
  });

  it('returns a readable window around the first matching term', () => {
    const text =
      'The district page lists several places. Siruvani Falls is reached through the forest checkpost. The road closes after heavy rain.';
    const excerpt = excerptAround(text, ['siruvani'], 140);
    expect(excerpt).toContain('Siruvani Falls');
    expect(excerpt?.startsWith('…')).toBe(false);
  });

  it('marks a clipped window with a leading ellipsis', () => {
    const prefix = `${'Background text about other places. '.repeat(8)}`;
    const excerpt = excerptAround(
      `${prefix}Siruvani Falls is reached through the forest checkpost.`,
      ['siruvani'],
      140,
    );
    expect(excerpt?.startsWith('…')).toBe(true);
    expect(excerpt).toContain('Siruvani Falls');
  });

  it('returns null when no term is present or the term is too short', () => {
    expect(excerptAround('Nothing relevant here.', ['waterfall'])).toBeNull();
    expect(excerptAround('A waterfall appears here.', ['a'])).toBeNull();
  });
});
