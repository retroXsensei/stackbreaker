"""Build presentation/deck.html from slides.html: one self-contained file.

Reuses the 12 verified slide layouts, drops the baked JPG backdrops (the
live WebGL vortex replaces them), inlines crops as base64, swaps the slide 11
bar rects for a Chart.js canvas, and inlines Chart.js itself.

usage: python make_deck.py <chart.umd.min.js>
"""
import base64
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def data_uri(rel):
    path = os.path.join(HERE, rel)
    mime = "image/png" if rel.endswith(".png") else "image/jpeg"
    with open(path, "rb") as f:
        return f"data:{mime};base64," + base64.b64encode(f.read()).decode()


def main():
    chart_path = sys.argv[1]
    src = open(os.path.join(HERE, "slides.html"), encoding="utf-8").read()
    sections = re.findall(r'<section class="slide">(.*?)</section>', src, re.S)
    assert len(sections) == 12, len(sections)

    out = []
    for i, body in enumerate(sections, 1):
        m = re.search(r'<img data-pptx="image" class="bg" src="img/bg-(\w+)\.jpg">\s*', body)
        tint = m.group(1)
        body = body.replace(m.group(0), "", 1)
        body = re.sub(r'src="(img/[\w-]+\.png)"', lambda mm: f'src="{data_uri(mm.group(1))}"', body)
        if i == 11:
            start = body.index('<div data-pptx="text" class="t disp nw" style="left:76px;top:222px')
            end = body.index('<div data-pptx="text" class="t" style="left:76px;top:566px')
            body = (body[:start]
                    + '<div class="abs" id="bench-wrap" style="left:66px;top:208px;width:700px;height:352px;"><canvas id="bench"></canvas></div>\n  '
                    + body[end:])
        out.append(f'<section class="slide" data-tint="{tint}">\n  <div class="shade"></div>{body}</section>')

    bench = json.load(open(os.path.join(ROOT, "data", "benchmark.json"), encoding="utf-8"))
    rows = {r["algo"]: r for r in bench["results"]}
    order = ["bubble", "selection", "insertion", "merge", "quick"]
    bench_js = json.dumps([
        {"algo": a, "ms": round(rows[a]["durationMsMedian"], 2),
         "cmp": rows[a]["comparisons"], "swaps": rows[a]["swaps"]}
        for a in order
    ])

    tpl = open(os.path.join(HERE, "deck_template.html"), encoding="utf-8").read()
    chart = open(chart_path, encoding="utf-8").read().replace("</script", "<\\/script")
    base_css = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
    html = (tpl.replace("/*{{BASECSS}}*/", base_css)
               .replace("/*{{CHARTJS}}*/", chart)
               .replace("/*{{BENCH}}*/[]", bench_js)
               .replace("<!--{{SLIDES}}-->", "\n\n".join(out)))
    dst = os.path.join(ROOT, "deck.html")
    with open(dst, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"wrote {dst} ({os.path.getsize(dst) // 1024} KB)")


if __name__ == "__main__":
    main()
