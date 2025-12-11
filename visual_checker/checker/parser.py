"""
Здесь можно разместить функции для разбора CSS JSON в удобный формат.
Пример JSON для одного правила:
{
  "selector": "p",
  "styles": {
    "color": "#888888",
    "background-color": "#ffffff",
    "font-size": "14px"
  }
}
"""
def parse_css_rule(rule: dict):
    selector = rule.get("selector")
    styles = rule.get("styles", {})
    return selector, styles
