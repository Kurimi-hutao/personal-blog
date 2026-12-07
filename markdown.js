(function () {
  function escapeHtml(value) {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function inline(value) {
    const math = [];
    const protectedValue = value.replace(
      /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:[^$\n]*\S)\$/g,
      (expression) => {
        const token = `HUTAOMATHTOKEN${math.length}END`;
        math.push(expression);
        return token;
      },
    );

    return escapeHtml(protectedValue)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/HUTAOMATHTOKEN(\d+)END/g, (_, index) => escapeHtml(math[Number(index)]));
  }

  function slugify(value, index) {
    const slug = value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "");
    return slug || `section-${index}`;
  }

  function render(markdown = "") {
    const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
    const output = [];
    let paragraph = [];
    let listType = "";
    let fence = "";
    let language = "";
    let code = [];
    let headingIndex = 0;
    let tableEnd = -1;
    const cells = (row) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));

    const flushParagraph = () => {
      if (!paragraph.length) return;
      output.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    };
    const closeList = () => {
      if (!listType) return;
      output.push(`</${listType}>`);
      listType = "";
    };

    const flushCode = (closed) => {
      const source = code.join("\n") + (closed && code.length ? "\n" : "");
      const label = language ? `<span class="code-language">${escapeHtml(language)}</span>` : "";
      output.push(`<div class="reading-code"><div class="code-toolbar">${label}</div><pre><code>${escapeHtml(source)}</code></pre></div>`);
      fence = "";
      code = [];
    };

    lines.forEach((line, index) => {
      if (index <= tableEnd) return;
      const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (fence) {
        if (marker && marker[1].startsWith(fence) && !marker[2].trim()) flushCode(true);
        else code.push(line);
        return;
      }
      if (marker) {
        flushParagraph();
        closeList();
        fence = marker[1];
        language = marker[2].trim().split(/\s+/, 1)[0];
        return;
      }

      // Keep wide tables inside their own keyboard-accessible scroll region.
      const headerCells = cells(line);
      const divider = cells(lines[index + 1] || "");
      if (line.includes("|") && divider.length === headerCells.length && divider.every((cell) => /^:?-{3,}:?$/.test(cell))) {
        flushParagraph();
        closeList();
        const align = divider.map((cell) => cell.startsWith(":") && cell.endsWith(":") ? "center" : cell.endsWith(":") ? "right" : "left");
        const row = (values, tag) => `<tr>${headerCells.map((_, i) => `<${tag}${tag === "th" ? ' scope="col"' : ""} style="text-align:${align[i]}">${inline(values[i] || "")}</${tag}>`).join("")}</tr>`;
        output.push('<div class="article-table-scroll" role="region" aria-label="文章表格，可横向滚动" tabindex="0"><table><thead>', row(headerCells, "th"), '</thead><tbody>');
        tableEnd = index + 1;
        while (tableEnd + 1 < lines.length && lines[tableEnd + 1].includes("|") && lines[tableEnd + 1].trim()) {
          output.push(row(cells(lines[++tableEnd]), "td"));
        }
        output.push('</tbody></table></div>');
        return;
      }

      const heading = line.match(/^(#{1,3})\s+(.+)$/);
      const unordered = line.match(/^[-*]\s+(.+)$/);
      const ordered = line.match(/^\d+\.\s+(.+)$/);
      if (heading) {
        flushParagraph();
        closeList();
        const level = heading[1].length;
        const text = heading[2].trim();
        headingIndex += 1;
        output.push(`<h${level} id="${slugify(text, headingIndex)}">${inline(text)}</h${level}>`);
      } else if (unordered || ordered) {
        flushParagraph();
        const nextType = unordered ? "ul" : "ol";
        if (listType !== nextType) {
          closeList();
          listType = nextType;
          output.push(`<${listType}>`);
        }
        output.push(`<li>${inline((unordered || ordered)[1])}</li>`);
      } else if (/^>\s?/.test(line)) {
        flushParagraph();
        closeList();
        output.push(`<blockquote>${inline(line.replace(/^>\s?/, ""))}</blockquote>`);
      } else if (/^---+$/.test(line.trim())) {
        flushParagraph();
        closeList();
        output.push("<hr>");
      } else if (!line.trim()) {
        flushParagraph();
        closeList();
      } else {
        paragraph.push(line.trim());
      }
    });
    flushParagraph();
    closeList();
    if (fence) flushCode(false);
    return output.join("");
  }

  // The page template owns the article title. Remove only a matching first H1;
  // a different heading, a later heading, or a heading inside code is content.
  function withoutDuplicateTitle(markdown = "", title = "") {
    const source = String(markdown || "");
    const first = source.match(/^(?:\uFEFF)?[ \t]*(?:\r?\n[ \t]*)*#(?!#)[ \t]+([^\r\n]+)(?:\r?\n|$)/);
    if (!first || !title.trim()) return source;
    const normalize = (text) => text.normalize("NFKC").replace(/\s+/g, "").trim();
    const heading = first[1].replace(/[ \t]+#+[ \t]*$/, "");
    return normalize(heading) === normalize(title) ? source.slice(first[0].length).replace(/^\s*\n/, "") : source;
  }

  function renderArticle(markdown = "", title = "") {
    return render(withoutDuplicateTitle(markdown, title));
  }

  function hasDamagedMath(markdown = "") {
    // These exact signatures were caused by an upstream string escape error.
    // Tabs, indentation, CRLF and ordinary code examples are otherwise valid.
    const prose = String(markdown).replace(/```[^\n]*\n[\s\S]*?(?:```|$)/g, "");
    return /\u0008oxed\{|\text\{|\times\b|\rightarrow\b/.test(prose);
  }

  window.blogMarkdown = { render, renderArticle, withoutDuplicateTitle, hasDamagedMath };
})();
