package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/chromedp/chromedp"
	"golang.org/x/net/html"
)

type Issue struct {
	Type        string `json:"type"`
	Selector    string `json:"selector"`
	Explanation string `json:"explanation"`
	Severity    string `json:"severity"`
}

type Response struct {
	Issues []Issue `json:"issues"`
}

func main() {
	http.HandleFunc("/visual", visualHandler)
	fmt.Println("🚀 Accessibility Analyzer (SPA-ready) запущен на :8081")
	fmt.Println("📌 Endpoint: GET /visual?url=<double-encoded-url>")
	http.ListenAndServe(":8081", nil)
}

func visualHandler(w http.ResponseWriter, r *http.Request) {
	encodedURL := r.URL.Query().Get("url")
	if encodedURL == "" {
		http.Error(w, `{"error":"missing 'url' query parameter"}`, http.StatusBadRequest)
		return
	}

	// Двойное декодирование: https%253A... → https://...
	url1, err := url.QueryUnescape(encodedURL)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"first URL decode failed: %v"}`, err), http.StatusBadRequest)
		return
	}
	finalURL, err := url.QueryUnescape(url1)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"second URL decode failed: %v"}`, err), http.StatusBadRequest)
		return
	}

	// === Определяем путь к браузеру вручную (Windows) ===
	var browserExe string
	candidates := []string{
		"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
		"C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
		"C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
		"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
	}

	for _, path := range candidates {
		if _, err := os.Stat(path); err == nil {
			browserExe = path
			break
		}
	}

	if browserExe == "" {
		log.Println("⚠️  Chrome/Edge not found. Falling back to system default.")
	} else {
		log.Printf("✅ Using browser: %s", browserExe)
	}

	// Настройка chromedp с явным путём
	opts := append(chromedp.DefaultExecAllocatorOptions[:],
		chromedp.ExecPath(browserExe),
		chromedp.Flag("headless", "new"),
		chromedp.Flag("disable-gpu", true),
		chromedp.Flag("no-sandbox", true),
		chromedp.Flag("disable-dev-shm-usage", true),
		chromedp.Flag("disable-extensions", true),
		chromedp.Flag("mute-audio", true),
	)

	allocCtx, cancel := chromedp.NewExecAllocator(context.Background(), opts...)
	defer cancel()

	ctx, cancel := chromedp.NewContext(allocCtx)
	defer cancel()

	ctx, _ = context.WithTimeout(ctx, 20*time.Second)

	var htmlContent string
	err = chromedp.Run(ctx,
		chromedp.Navigate(finalURL),
		chromedp.WaitVisible("h1, h2", chromedp.ByQuery),
		chromedp.Sleep(500*time.Millisecond), // опционально, 0.5s достаточно
		chromedp.InnerHTML("html", &htmlContent, chromedp.ByQuery),
	)
	if err != nil {
		errorMsg := fmt.Sprintf("Headless browser failed for %s: %v", finalURL, err)
		log.Println("❌", errorMsg)
		http.Error(w, fmt.Sprintf(`{"error":"%s"}`, errorMsg), http.StatusInternalServerError)
		return
	}

	// Анализ рендернутого HTML
	issues := runAccessibilityChecks([]byte(htmlContent))

	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	encoder := json.NewEncoder(w)
	encoder.SetEscapeHTML(false)
	encoder.Encode(Response{Issues: issues})
}

// === Вспомогательные функции ===

func getText(n *html.Node) string {
	if n.Type == html.TextNode {
		return n.Data
	}
	var sb strings.Builder
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		sb.WriteString(getText(c))
	}
	return sb.String()
}

func attrValue(n *html.Node, key string) string {
	for _, attr := range n.Attr {
		if attr.Key == key {
			return attr.Val
		}
	}
	return ""
}

func hasAttr(n *html.Node, key string) bool {
	for _, attr := range n.Attr {
		if attr.Key == key {
			return true
		}
	}
	return false
}

func generateSelector(n *html.Node) string {
	tag := n.Data
	id := attrValue(n, "id")
	class := attrValue(n, "class")
	src := attrValue(n, "src")
	name := attrValue(n, "name")

	if id != "" {
		return tag + "#" + id
	}
	if class != "" {
		cls := strings.Fields(class)
		if len(cls) > 0 {
			return tag + "." + cls[0]
		}
	}
	if src != "" {
		srcSafe := strings.ReplaceAll(src, `"`, `\"`)
		return fmt.Sprintf("%s[src=\"%s\"]", tag, srcSafe)
	}
	if name != "" {
		nameSafe := strings.ReplaceAll(name, `"`, `\"`)
		return fmt.Sprintf("%s[name=\"%s\"]", tag, nameSafe)
	}

	parent := n.Parent
	idx := 1
	for c := parent.FirstChild; c != nil; c = c.NextSibling {
		if c == n {
			break
		}
		if c.Type == html.ElementNode && c.Data == tag {
			idx++
		}
	}
	return fmt.Sprintf("%s:nth-of-type(%d)", tag, idx)
}

func runAccessibilityChecks(htmlContent []byte) []Issue {
	var issues []Issue

	doc, err := html.Parse(strings.NewReader(string(htmlContent)))
	if err != nil {
		return []Issue{{
			Type:        "parse_error",
			Selector:    "document",
			Explanation: "Не удалось распарсить HTML: " + err.Error(),
			Severity:    "CRITICAL",
		}}
	}

	// === 1. missing_lang ===
	var htmlNode *html.Node
	var findHTML func(*html.Node)
	findHTML = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "html" {
			htmlNode = n
			return
		}
		for c := n.FirstChild; c != nil && htmlNode == nil; c = c.NextSibling {
			findHTML(c)
		}
	}
	findHTML(doc)
	if htmlNode != nil && attrValue(htmlNode, "lang") == "" {
		issues = append(issues, Issue{
			Type:        "missing_lang",
			Selector:    "html",
			Explanation: "Тег <html> не содержит атрибут lang — скринридеры не знают язык содержимого",
			Severity:    "MEDIUM",
		})
	}

	// === 2. h1 analysis ===
	h1Nodes := []*html.Node{}
	var collectH1 func(*html.Node)
	collectH1 = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "h1" {
			h1Nodes = append(h1Nodes, n)
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			collectH1(c)
		}
	}
	collectH1(doc)

	if len(h1Nodes) == 0 {
		issues = append(issues, Issue{
			Type:        "missing_h1",
			Selector:    "body",
			Explanation: "На странице отсутствует основной заголовок <h1> — это нарушает иерархию документа и доступность",
			Severity:    "CRITICAL",
		})
	} else if len(h1Nodes) > 1 {
		selector := generateSelector(h1Nodes[1])
		issues = append(issues, Issue{
			Type:        "multiple_h1",
			Selector:    selector,
			Explanation: "На странице более одного заголовка <h1> — это нарушает структуру документа",
			Severity:    "MEDIUM",
		})
	}

	// === 3. missing_alt ===
	var walkImages func(*html.Node)
	walkImages = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "img" {
			alt := attrValue(n, "alt")
			if alt == "" || strings.TrimSpace(alt) == "" {
				issues = append(issues, Issue{
					Type:        "missing_alt",
					Selector:    generateSelector(n),
					Explanation: "Изображение имеет пустой или отсутствующий alt — скринридеры проигнорируют его, хотя оно несёт смысл",
					Severity:    "CRITICAL",
				})
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkImages(c)
		}
	}
	walkImages(doc)

	// === 4. empty_link ===
	var walkLinks func(*html.Node)
	walkLinks = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "a" {
			href := attrValue(n, "href")
			text := strings.TrimSpace(getText(n))
			ariaLabel := attrValue(n, "aria-label")
			if (href == "" || href == "#" || strings.HasPrefix(href, "javascript:")) &&
				text == "" && ariaLabel == "" {
				issues = append(issues, Issue{
					Type:        "empty_link",
					Selector:    generateSelector(n),
					Explanation: "Ссылка без содержимого, href и aria-label — несёт ложное ожидание интерактивности",
					Severity:    "MEDIUM",
				})
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkLinks(c)
		}
	}
	walkLinks(doc)

	// === 5. missing_iframe_title (на всякий случай) ===
	var walkFrames func(*html.Node)
	walkFrames = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "iframe" && attrValue(n, "title") == "" {
			issues = append(issues, Issue{
				Type:        "missing_iframe_title",
				Selector:    generateSelector(n),
				Explanation: "Фрейм без title недоступен для скринридеров — пользователь не поймёт, что внутри",
				Severity:    "MEDIUM",
			})
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkFrames(c)
		}
	}
	walkFrames(doc)

	// === 6. no_label (input, select) ===
	labelFors := make(map[string]bool)
	var walkLabels func(*html.Node)
	walkLabels = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "label" {
			if forVal := attrValue(n, "for"); forVal != "" {
				labelFors[forVal] = true
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkLabels(c)
		}
	}
	walkLabels(doc)

	var walkFormControls func(*html.Node)
	walkFormControls = func(n *html.Node) {
		if n.Type == html.ElementNode && (n.Data == "input" || n.Data == "select") {
			id := attrValue(n, "id")
			if id == "" || !labelFors[id] {
				issues = append(issues, Issue{
					Type:        "no_label",
					Selector:    generateSelector(n),
					Explanation: "Поле формы не связано с <label> — скринридер не объяснит его назначение",
					Severity:    "CRITICAL",
				})
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkFormControls(c)
		}
	}
	walkFormControls(doc)

	// === 7. empty_button ===
	var walkButtons func(*html.Node)
	walkButtons = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "button" {
			text := strings.TrimSpace(getText(n))
			ariaLabel := attrValue(n, "aria-label")
			if text == "" && ariaLabel == "" {
				issues = append(issues, Issue{
					Type:        "empty_button",
					Selector:    generateSelector(n),
					Explanation: "Кнопка без текста и aria-label недоступна — пользователь не поймёт её назначение",
					Severity:    "CRITICAL",
				})
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkButtons(c)
		}
	}
	walkButtons(doc)

	// === 8. table_missing_headers ===
	var walkTables func(*html.Node)
	walkTables = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "table" {
			hasTH := false
			var checkTH func(*html.Node)
			checkTH = func(m *html.Node) {
				if m.Type == html.ElementNode && m.Data == "th" {
					hasTH = true
					return
				}
				for c := m.FirstChild; c != nil && !hasTH; c = c.NextSibling {
					checkTH(c)
				}
			}
			checkTH(n)
			if !hasTH {
				issues = append(issues, Issue{
					Type:        "table_missing_headers",
					Selector:    "table",
					Explanation: "Таблица без заголовков (<th>) — пользователи скринридеров не поймут структуру данных",
					Severity:    "CRITICAL",
				})
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkTables(c)
		}
	}
	walkTables(doc)

	// === 9. duplicate_heading (h3: "Безопасность") ===
	headingTexts := make(map[string]int)
	var walkHeadings func(*html.Node)
	walkHeadings = func(n *html.Node) {
		if n.Type == html.ElementNode && (n.Data == "h2" || n.Data == "h3") {
			text := strings.TrimSpace(getText(n))
			if text != "" {
				headingTexts[text]++
				if headingTexts[text] == 2 {
					issues = append(issues, Issue{
						Type:        "duplicate_heading",
						Selector:    generateSelector(n),
						Explanation: fmt.Sprintf("Заголовок '%s' повторяется — нарушает структуру и навигацию", text),
						Severity:    "MINOR",
					})
				}
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walkHeadings(c)
		}
	}
	walkHeadings(doc)

	return issues
}
