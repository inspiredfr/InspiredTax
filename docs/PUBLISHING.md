# Publishing on InspiredTax

The site serves static HTML. From the repository root, run
`python3 -m http.server 8000` and visit `http://localhost:8000/` to preview it.
Serving over HTTP lets the icon sprite, self-hosted fonts and embedded calculators
work as they do on the site.

## Publish an article

Use a unique hyphenated filename such as `keeping-a-logbook.md`. Its name
becomes the URL at `articles/keeping-a-logbook.html`. Both `.md` and `.txt`
sources work.

- For scheduled publication, put the source in `content/articles/queue/` with
  a future `DATE`. A daily GitHub Action checks the date in South African time.
  It moves due articles into `content/articles/sources/`, generates the pages,
  updates the library and adds the new URLs to `sitemap.xml`. See
  [the scheduling guide](ARTICLE-AUTOMATION.md).
- For an immediate article, put the source in `content/articles/sources/`, run
  the build commands below and add the new URL to `sitemap.xml`.
- To revise a published article, edit its source and rebuild. Check the matching
  entry in `content/articles/data/articles-data.json` if you changed metadata.
  The builder registers new entries and preserves edits to existing ones.

Start the file with a continuous block of headers. Leave a blank line before
the body. A short headline and summary make the library easier to scan on a
phone. The article page and search results still use the full metadata.

```markdown
TITLE: Keeping a Logbook for Business Travel in South Africa
DESCRIPTION: How to record your business trips and keep the documents that support your claim.
CARD_TITLE: What belongs in a travel logbook?
SUMMARY: Record the journey, its purpose and the kilometres travelled.
CATEGORY: Deductions
DATE: 2027-06-01
READ_TIME: 5 min read
AUTHOR: Allan Lombard
KEYWORDS: South Africa, travel, SARS logbook
FAQ: What should I record?|Keep the date, destination, distance and business purpose of the trip.

## Recording a trip

Write down the **business purpose** while the journey is still fresh.

- Keep a record of distances.
- File supporting documents together.

Read the [tax guide](../guides/tax-guide.html).
```

`CARD_TITLE` and `SUMMARY` are optional. Their JSON fields are `cardTitle`
and `summary`. Without overrides, cards use the full title and description.
Each `FAQ` line contains a question and answer separated by a pipe. The builder
uses those pairs for both the visible disclosures and the structured data.

The supported Markdown subset includes level-two and level-three headings,
bold and italic text, links, lists, nested bullets, quotations, pipe tables and
triple-backtick code blocks. Each level-two heading appears in the contents
list. Official references can include inline HTML. Only use trusted sources
and review the output.

## Build and verify

Run these commands from the repository root with Python 3.11 or later.

```sh
python3 -B scripts/build-articles.py
python3 -B scripts/publish-scheduled.py --rebuild-index
python3 -B scripts/test-article-metadata.py
python3 -B scripts/test-site.py
git diff --check
```

The first command generates individual pages from
`templates/article-template.html`. The second replaces the cards between the
`AUTO-CARDS` markers in `articles/index.html` without moving or publishing the
queue. To see which articles are due, use
`python3 -B scripts/publish-scheduled.py --dry-run`.

The tests check metadata, links, anchors, local assets, card destinations and
article markup. Review the generated article, library and search results at
both phone and desktop sizes. Commit the sources, metadata and generated HTML
together. GitHub's push workflow rebuilds individual articles on source or
template changes. The scheduled workflow also handles the library and sitemap.

## Artwork and layout

- Place compressed landscape covers in `assets/art/`. Keep the subject near
  the centre so it fits wide cards and narrow phone thumbnails. The
  `article_art` function in `scripts/build-articles.py` selects covers by slug,
  then by category. `related_cards` picks evergreen articles with different
  covers. Both functions feed the article template and library.
- The homepage has three hand-picked stories in `index.html` under `#articles`.
  Update those links, reading times, copy and images together when changing
  the selection. The historical `featured` field has no effect on this section.
- `assets/site.css` and `assets/site.js` provide the shared layout, navigation
  and local search. `assets/read.css` handles the library, articles, guides,
  policies and FAQs. Keep the older URLs in `content/faq/` and
  `content/guides/` in sync with the main pages, including relative paths.
- `assets/theme.js` and `assets/theme.css` manage the sunset and daylight
  palettes. The website stores the choice in `inspiredtax-theme` on the
  visitor's device. Both themes use a wide Table Bay scene and a smaller
  version up to 600px. Keep the preload in sync with the CSS breakpoints.
- The 1200 × 630 JPEG at `assets/brand/share.jpg` is a screenshot of
  `templates/share-card.html` at that viewport, after the fonts load.
  The invitation and support pages have their own square preview.

## Calculators and the app

`index.html` links directly to each light calculator. With JavaScript and
dialog support, `assets/home.js` chooses the current theme and loads
`assets/calculator.css` inside the frame. Both variants use the same control
IDs so a theme change can retain the current inputs. Closing the dialog clears
the temporary values. Standalone calculators live in `calculators/`. The
older `content/calculators/` URLs redirect there.

Test an input, a conditional field, a theme change and closing with Escape
when changing the calculator interface. Verify that a fresh visit starts
with the default values. App links go through `get/`, which holds the
Google Play launch setting and the installation steps for invited testers.

## Homepage checks

- The app tour pairs each `data-screen` value with a still and a short clip in
  `assets/app/`. Verify the still with reduced motion enabled, then try the
  video, swiping the phone and changing screens in the enlarged preview.
- The calendar follows South African time and moves weekend deadlines back
  to Friday. Confirm any exceptional public holidays or extensions against
  the SARS calendar. The download includes the two payments and the
  optional top-up as all-day events.
- The worked example stays on 2026/27 rates. Its four fixed expenses put
  taxable income between R579,600 and R862,000. If those figures change,
  check the applicable brackets, primary rebate and medical credits in
  `assets/home.js`. Update the fallback figures in `index.html` too. With
  all expenses selected the estimate is R116,539. With none it is R223,189.
- Print the example and dates with a mix of expenses selected. Check that
  only the included expenses appear. Printing the FAQ includes answers
  for the current search results and preserves the reader's open questions.
