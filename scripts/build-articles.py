#!/usr/bin/env python3
"""
Build articles from the articles/ folder.
Supports .txt and .md files with simple KEY: Value headers.
Auto-updates articles-data.json and generates HTML pages.
"""

import json
import re
from datetime import datetime
from html import escape
from pathlib import Path


def script_json(value):
    """Serialize a JSON-LD value inside an HTML script element."""
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def format_date(date_str):
    try:
        return datetime.fromisoformat(date_str).strftime("%B %d, %Y")
    except (ValueError, TypeError):
        return datetime.now().strftime("%B %d, %Y")


def parse_file(filepath):
    """Read article file. Extracts KEY: Value headers and FAQ: Q|A pairs from top."""
    text = Path(filepath).read_text(encoding='utf-8')
    meta = {}
    faqs = []
    content_lines = []
    in_header = True

    for line in text.splitlines():
        if in_header and re.match(r'^[A-Z_]+\s*:', line):
            key, _, value = line.partition(':')
            key = key.strip().upper()
            if key == 'FAQ':
                # FAQ: Question text|Answer text
                parts = value.split('|', 1)
                if len(parts) == 2:
                    faqs.append({'q': parts[0].strip(), 'a': parts[1].strip()})
            else:
                meta[key] = value.strip()
        else:
            in_header = False
            content_lines.append(line)

    return meta, '\n'.join(content_lines).strip(), faqs


def to_html(text):
    """Convert simple text/markdown to HTML paragraphs and headings."""
    lines = text.split('\n')
    out = []
    in_ul = False
    in_ol = False

    def close_lists():
        nonlocal in_ul, in_ol
        if in_ul:
            out.append('</ul>')
            in_ul = False
        if in_ol:
            out.append('</ol>')
            in_ol = False

    def inline(s):
        s = re.sub(r'\*\*(.*?)\*\*', r'<strong>\1</strong>', s)
        s = re.sub(r'\*(.*?)\*', r'<em>\1</em>', s)
        return s

    for line in lines:
        if line.startswith('> '):
            close_lists()
            out.append(f'<blockquote>{inline(line[2:])}</blockquote>')
        elif line.startswith('### '):
            close_lists()
            out.append(f'<h3>{inline(line[4:])}</h3>')
        elif line.startswith('## '):
            close_lists()
            out.append(f'<h2>{inline(line[3:])}</h2>')
        elif re.match(r'^[-*] ', line):
            if in_ol:
                out.append('</ol>')
                in_ol = False
            if not in_ul:
                out.append('<ul>')
                in_ul = True
            out.append(f'<li>{inline(line[2:])}</li>')
        elif re.match(r'^\d+\. ', line):
            if in_ul:
                out.append('</ul>')
                in_ul = False
            if not in_ol:
                out.append('<ol>')
                in_ol = True
            item = re.sub(r'^\d+\. ', '', line)
            out.append(f'<li>{inline(item)}</li>')
        elif line.strip() == '':
            close_lists()
        else:
            close_lists()
            out.append(f'<p>{inline(line)}</p>')

    close_lists()
    return '\n'.join(out)


def build_articles():
    with open('templates/article-template.html') as f:
        template = f.read()

    with open('content/articles/data/articles-data.json') as f:
        data = json.load(f)

    articles_dir = Path('content/articles/sources')
    existing_ids = {a['id'] for a in data['articles']}
    new_articles_added = False

    # Find all .md and .txt content files
    content_files = sorted(
        [f for f in articles_dir.glob('*.md')] +
        [f for f in articles_dir.glob('*.txt')]
    )

    built = 0
    for filepath in content_files:
        slug = filepath.stem
        meta, raw_content, faqs = parse_file(filepath)

        title      = meta.get('TITLE',       slug.replace('-', ' ').title())
        description= meta.get('DESCRIPTION', '')
        category   = meta.get('CATEGORY',    'Tax Insights')
        date_iso   = meta.get('DATE',        datetime.now().strftime('%Y-%m-%d'))
        read_time  = meta.get('READ_TIME',   '5 min read')
        author     = meta.get('AUTHOR',      'Allan Lombard')
        hero_text  = meta.get('HERO_TEXT',   category)
        cat_color  = meta.get('COLOR',       'blue')
        keywords   = meta.get('KEYWORDS',    f'provisional tax South Africa, {category.lower()}, SARS, tax planning')

        # Auto-register new articles in articles-data.json
        if slug not in existing_ids:
            data['articles'].insert(0, {
                'id':            slug,
                'slug':          slug,
                'title':         title,
                'description':   description,
                'category':      category,
                'categoryColor': cat_color,
                'author':        author,
                'date':          date_iso,
                'featured':      True,
                'readTime':      read_time,
                'heroColor':     'navy-light',
                'heroText':      hero_text,
            })
            existing_ids.add(slug)
            new_articles_added = True
            print(f'  + Registered new article: {slug}')

        # Get category colour from data (may have been manually set)
        entry = next((a for a in data['articles'] if a['id'] == slug), {})
        category_color = entry.get('categoryColor', cat_color)

        content = to_html(raw_content)

        # Build FAQ schema (JSON-LD) and HTML block if FAQs exist
        if faqs:
            faq_data = {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                'mainEntity': [
                    {'@type': 'Question', 'name': f['q'],
                     'acceptedAnswer': {'@type': 'Answer', 'text': f['a']}}
                    for f in faqs
                ],
            }
            faq_schema = f'<script type="application/ld+json">\n    {script_json(faq_data)}\n    </script>'

            chevron = ('<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">'
                       '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>')
            faq_html_items = ''.join(
                f'''
            <details class="faq">
              <summary>{escape(f["q"], quote=False)}{chevron}</summary>
              <div class="faq-body"><p>{escape(f["a"], quote=False)}</p></div>
            </details>'''
                for f in faqs
            )
            faq_html = f'''<section class="article-faq" aria-labelledby="article-faq-title">
            <h2 id="article-faq-title">Frequently asked questions</h2>
            <div class="faq-list">{faq_html_items}
            </div>
          </section>'''
        else:
            faq_schema = ''
            faq_html = ''

        fields = {
            'TITLE': title, 'DESCRIPTION': description, 'KEYWORDS': keywords,
            'CATEGORY': category, 'CATEGORY_COLOR': category_color, 'AUTHOR': author,
            'DATE_ISO': date_iso, 'DATE_FORMATTED': format_date(date_iso),
            'READ_TIME': read_time, 'SLUG': slug,
        }
        values = {key: escape(value) for key, value in fields.items()}
        for key in ('TITLE', 'DESCRIPTION', 'CATEGORY', 'AUTHOR', 'DATE_ISO'):
            values['JSON_' + key] = script_json(fields[key])
        values['JSON_URL'] = script_json(f'https://inspiredtax.co.za/articles/{slug}.html')
        values.update(CONTENT=content, FAQ_SCHEMA=faq_schema, FAQ_HTML=faq_html)
        html = re.sub(r'{{([A-Z_]+)}}', lambda m: values[m[1]], template)

        out_path = Path('articles') / f'{slug}.html'
        out_path.write_text(html)
        built += 1
        print(f'✓ Built: {slug}.html')

    if new_articles_added:
        with open('content/articles/data/articles-data.json', 'w') as f:
            json.dump(data, f, indent=2)
        print('  ✓ Updated articles-data.json')

    print(f'\nDone. {built} article(s) built.')


if __name__ == '__main__':
    build_articles()
