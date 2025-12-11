import requests
from bs4 import BeautifulSoup
import cssutils
from colour import Color
from urllib.parse import urljoin, unquote

# Минимальные требования для доступности
MIN_CONTRAST_RATIO = 4.5
MIN_FONT_SIZE_PX = 12
MIN_OPACITY = 0.5

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
}

def hex_to_rgb(hex_color: str):
    try:
        c = Color(hex_color)
        return c.rgb
    except:
        return (0, 0, 0)  # дефолт черный

def luminance(rgb):
    r, g, b = rgb
    def f(x):
        return x/12.92 if x <= 0.03928 else ((x+0.055)/1.055)**2.4
    return 0.2126*f(r) + 0.7152*f(g) + 0.0722*f(b)

def contrast_ratio(fg_rgb, bg_rgb):
    L1 = luminance(fg_rgb)
    L2 = luminance(bg_rgb)
    lighter = max(L1, L2)
    darker = min(L1, L2)
    return (lighter + 0.05) / (darker + 0.05)

def severity_level(ratio, font_size, opacity):
    if ratio < MIN_CONTRAST_RATIO or font_size < MIN_FONT_SIZE_PX or opacity < MIN_OPACITY:
        return "CRITICAL"
    elif ratio < MIN_CONTRAST_RATIO + 1 or font_size < MIN_FONT_SIZE_PX + 2:
        return "MEDIUM"
    else:
        return "MINOR"

def extract_css_from_html(html, base_url=""):
    soup = BeautifulSoup(html, "html.parser")
    css_texts = []

    for style in soup.find_all("style"):
        if style.string:
            css_texts.append(style.string)

    for link in soup.find_all("link", rel="stylesheet"):
        href = link.get("href")
        if href:
            full_url = urljoin(base_url, href)
            try:
                r = requests.get(full_url, headers=HEADERS, timeout=5)
                if r.status_code == 200:
                    css_texts.append(r.text)
            except:
                continue

    print(f"[INFO] Found {len(css_texts)} CSS blocks")
    return css_texts

def evaluate_url_css(encoded_url: str):
    url = unquote(unquote(encoded_url))
    print(f"[INFO] Decoded URL: {url}")

    try:
        r = requests.get(url, headers=HEADERS, timeout=10)
    except Exception as e:
        raise Exception(f"Cannot fetch URL: {url}. Error: {e}")

    if r.status_code != 200:
        raise Exception(f"Cannot fetch URL: {url}. Status code: {r.status_code}")

    html = r.text
    css_texts = extract_css_from_html(html, base_url=url)
    results = []

    for css_text in css_texts:
        sheet = cssutils.parseString(css_text)
        for rule in sheet:
            if rule.type == rule.STYLE_RULE:
                selector = rule.selectorText
                style = rule.style

                fg = style.getPropertyValue("color") or "#000000"
                bg = style.getPropertyValue("background-color") or "#ffffff"
                font_size_str = style.getPropertyValue("font-size") or "12px"
                opacity_str = style.getPropertyValue("opacity") or "1"

                try:
                    font_size = int(font_size_str.replace("px", "").strip())
                except:
                    font_size = 12
                try:
                    opacity = float(opacity_str)
                except:
                    opacity = 1.0
                try:
                    fg_rgb = hex_to_rgb(fg)
                    bg_rgb = hex_to_rgb(bg)
                    ratio = contrast_ratio(fg_rgb, bg_rgb)
                except:
                    ratio = 21.0

                severity = severity_level(ratio, font_size, opacity)

                results.append({
                    "selector": selector,
                    "contrastRatio": round(ratio, 2),
                    "fontSize": font_size,
                    "opacity": round(opacity, 2),
                    "severity": severity
                })

    # Возвращаем объект с ключом issues, чтобы Java DTO корректно распарсился
    return {"issues": results}