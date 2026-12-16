#!/usr/bin/env python3
"""
Build articles from content/articles/sources/.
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
        return datetime.fromisoformat(date_str).strftime("%d %B %Y").lstrip("0")
    except (ValueError, TypeError):
        return datetime.now().strftime("%d %B %Y").lstrip("0")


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


def article_art(slug, category):
    """Keep a story's cover stable when a scheduled article is inserted."""
    by_topic = {
        'medical': 'medical.webp',
        'retirement': 'retirement.webp',
        'ra-top-up': 'retirement.webp',
        'home-office': 'home-office.webp',
        'equipment': 'camera.webp',
        'cash-flow-december': 'durban.webp',
        'vat-registration': 'bo-kaap.webp',
        'client-gifts': 'gifts.webp',
        'missed-irp6-deadline': 'clock-tower.webp',
        'itr12-deadline': 'clock-tower.webp',
        'common-irp6-mistakes': 'paperwork.webp',
        'first-year-freelancer': 'home-office.webp',
        'example-article': 'clock-tower.webp',
        'crypto-tax': 'lighthouse.jpg',
        'basic-amount': 'paperwork.webp',
        'budget-': 'johannesburg.webp',
        'vehicle': 'coast-road.webp',
        'salaried': 'johannesburg.webp',
        'deadline': 'coast-road.webp',
        'filing-season': 'johannesburg.webp',
        'estimating': 'bo-kaap.webp',
        'record-keeping': 'ledger.webp',
        'how-to-reduce-tax': 'retirement.webp',
        'provisional-tax-calculator': 'ledger.webp',
        'paragraph-20': 'paperwork.webp',
        'provisional-payment': 'table-bay-small.webp',
        'freelancers-provisional-tax': 'table-bay-small.webp',
    }
    for topic, image in by_topic.items():
        if topic in slug:
            return image
    return {
        'Business': 'johannesburg.webp',
        'Compliance': 'table-bay-small.webp',
        'Deductions': 'home-office.webp',
        'Tax Planning': 'ledger.webp',
        'Technology': 'lighthouse.jpg',
    }.get(category, 'coast-road.webp')


def build_card(article, related=False):
    """Shared markup for the library and related reading."""
    slug = article['slug']
    category = article.get('category', 'Tax insights')
    image = article_art(slug, category)
    tag = 'h3' if related else 'h2'
    title = article.get('cardTitle') or article['title']
    summary = article.get('summary') or article.get('description', '')
    desc = '' if related else f'\n            <p>{escape(summary)}</p>'
    # Retain full-title and description matches when a card uses a short headline.
    search = ''
    if not related and ('cardTitle' in article or 'summary' in article):
        original = article['title'] + ' ' + article.get('description', '')
        search = f' data-search="{escape(original)}"'
    return f'''        <a class="card article-card" href="{escape(slug)}.html" data-topic="{escape(category)}"{search}>
          <div class="cover"><img loading="lazy" src="../assets/art/{image}" width="860" height="430" alt=""></div>
          <div class="card-body">
            <span class="category">{escape(category)}</span>
            <{tag}>{escape(title)}</{tag}>{desc}
            <span class="card-meta">{escape(article.get('readTime', ''))}
              <svg class="icon" aria-hidden="true"><use href="../assets/icons.svg#arrow-up-right"/></svg>
            </span>
          </div>
        </a>'''


def related_cards(articles, slug):
    """Prefer relevant evergreen articles, with three different covers."""
    by_slug = {a['slug']: a for a in articles}
    category = by_slug[slug]['category']
    topics = {
        'Business': ('sole-proprietor-vs-company-south-africa', 'vat-registration-freelancers-south-africa'),
        'Compliance': ('irp6-deadline-checklist-august', 'paragraph-20-threshold'),
        'Deductions': ('tax-deductions-south-africa-freelancers', 'vehicle-travel-expenses-south-africa'),
        'Tax Planning': ('provisional-tax-calculator-south-africa', 'retirement-annuity-planning-october'),
    }
    picks = topics.get(category, ()) + (
        'freelancers-provisional-tax', 'how-to-reduce-tax-south-africa',
        'paragraph-20-threshold', 'offline-first-security', 'sole-proprietor-vs-company-south-africa',
    )
    images = {article_art(slug, category)}
    cards = []
    for key in picks:
        if key not in by_slug:
            continue
        article = by_slug[key]
        image = article_art(key, article['category'])
        if image not in images:
            cards.append(build_card(article, related=True))
            images.add(image)
        if len(cards) == 3:
            break
    return '\n'.join(cards)


def to_html(text):
    """Render the Markdown subset used by the article sources."""
    def inline(s):
        # Keep the existing inline HTML used for official references.
        s = re.sub(r'\*\*(.*?)\*\*', r'<strong>\1</strong>', s)
        s = re.sub(r'\*(.*?)\*', r'<em>\1</em>', s)
        return re.sub(r'\[([^\]]+)\]\((https://[^\s)]+|[\w./#-]+)\)',
                      lambda m: f'<a href="{escape(m[2])}">{m[1]}</a>', s)

    def cells(row):
        return [inline(value.strip()) for value in row.strip('|').split('|')]

    lines = text.splitlines()
    out = []
    i = 0
    while i < len(lines):
        line = lines[i]
        i += 1
        if not line.strip():
            continue
        if line.strip() == '```':
            formula = []
            while i < len(lines) and lines[i].strip() != '```':
                formula.append(escape(lines[i]))
                i += 1
            out.append('<pre><code>' + '\n'.join(formula) + '</code></pre>')
            i += 1
        elif line.startswith('|') and i < len(lines) and re.fullmatch(r'\|[\s:|\-]+\|', lines[i]):
            i += 1  # skip the Markdown separator
            out.append('<table><thead><tr>')
            out.extend(f'<th scope="col">{v}</th>' for v in cells(line))
            out.append('</tr></thead><tbody>')
            while i < len(lines) and lines[i].startswith('|'):
                out.append('<tr>' + ''.join(f'<td>{v}</td>' for v in cells(lines[i])) + '</tr>')
                i += 1
            out.append('</tbody></table>')
        elif line.startswith('> '):
            out.append(f'<blockquote>{inline(line[2:])}</blockquote>')
        elif line.startswith('### '):
            out.append(f'<h3>{inline(line[4:])}</h3>')
        elif line.startswith('## '):
            out.append(f'<h2>{inline(line[3:])}</h2>')
        elif re.match(r'^(?:[-*]|\d+\.) ', line):
            ordered = line[0].isdigit()
            tag = 'ol' if ordered else 'ul'
            pattern = re.compile(r'^\d+\. (.*)' if ordered else r'^[-*] (.*)')
            start = int(line.split('.')[0]) if ordered else 1
            out.append(f'<ol start="{start}">' if start != 1 else f'<{tag}>')
            i -= 1
            while i < len(lines) and (item := pattern.match(lines[i])):
                out.append('<li>' + inline(item[1]))
                i += 1
                nested = []
                while i < len(lines) and re.match(r'^ +[-*] ', lines[i]):
                    nested.append(lines[i].lstrip())
                    i += 1
                if nested:
                    out.append(to_html('\n'.join(nested)))
                out[-1] += '</li>'
            out.append(f'</{tag}>')
        else:
            out.append(f'<p>{inline(line)}</p>')
    return '\n'.join(out)


def contents_nav(content):
    """Give each article section an anchor and generate a matching contents list."""
    links = []

    def section(match):
        title = match[1]
        anchor = f'section-{len(links) + 1}'
        label = re.sub(r'<[^>]+>', '', title)
        links.append(f'<a href="#{anchor}">{label}</a>')
        return f'<h2 id="{anchor}">{title}</h2>'

    content = re.sub(r'<h2>(.*?)</h2>', section, content)
    return content, '\n            '.join(links)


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
                **({'cardTitle': meta['CARD_TITLE']} if meta.get('CARD_TITLE') else {}),
                **({'summary': meta['SUMMARY']} if meta.get('SUMMARY') else {}),
            })
            existing_ids.add(slug)
            new_articles_added = True
            print(f'  + Registered new article: {slug}')

        content, contents = contents_nav(to_html(raw_content))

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

            faq_html_items = ''.join(
                f'''
            <details class="faq">
              <summary>{escape(f["q"], quote=False)}</summary>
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
            'CATEGORY': category, 'AUTHOR': author,
            'DATE_ISO': date_iso, 'DATE_FORMATTED': format_date(date_iso),
            'READ_TIME': read_time, 'SLUG': slug,
        }
        values = {key: escape(value) for key, value in fields.items()}
        for key in ('TITLE', 'DESCRIPTION', 'CATEGORY', 'AUTHOR', 'DATE_ISO'):
            values['JSON_' + key] = script_json(fields[key])
        values['JSON_URL'] = script_json(f'https://inspiredtax.co.za/articles/{slug}.html')
        values.update(CONTENT=content, FAQ_SCHEMA=faq_schema, FAQ_HTML=faq_html,
                      CONTENTS=contents, ART=article_art(slug, category),
                      RELATED_CARDS=related_cards(data['articles'], slug))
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
