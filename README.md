# InspiredTax

[InspiredTax](https://inspiredtax.co.za/) helps South Africans estimate income tax and plan provisional payments. The website includes a tour of the Android app, a tax calendar, three calculators and a library of practical guides.

![The sunset view of Table Bay on desktop and the daylight version on a phone](docs/inspiredtax-preview.jpg)

## Preview locally

From the repository root, run the following command and open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000
```

The site serves static HTML, CSS and JavaScript. The fonts, illustrations and app previews are local. Try the sun or moon in the header, explore the app screens, then change the deductions in the worked example and print the result.

## Update the site

- Edit [the homepage](index.html) and its [styles and scripts](assets/) directly.
- Write articles in [the source folder](content/articles/sources/) or [queue them](content/articles/queue/) with a publication date. The [publishing guide](docs/PUBLISHING.md) covers templates, artwork, indexing and checks.
- See [article automation](docs/ARTICLE-AUTOMATION.md) for the schedule and [the editorial calendar](docs/EDITORIAL-CALENDAR.md) for planned topics.

Run the offline checks from the repository root with Python 3.11 or later.

```sh
python3 -B scripts/test-article-metadata.py
python3 -B scripts/test-site.py
```
