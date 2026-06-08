import { useState, useCallback, useRef } from "react";
import "./URLShortener.css";

// ─── Types ──────────────────────────────────────────────────────────────────

type Status = "idle" | "loading" | "success" | "error";

interface ShortenResult {
  shorturl: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Validate whether a string is a well-formed HTTP(S) URL.
 */
function isValidHttpUrl(value: string): boolean {
  if (!value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Copy text to clipboard with fallback for older browsers / insecure contexts.
 */
async function copyToClipboard(text: string): Promise<void> {
  // Prefer the modern async API
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback: hidden textarea + execCommand
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "-9999px";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);

  if (!ok) {
    throw new Error("execCommand copy failed");
  }
}

// ─── Component ──────────────────────────────────────────────────────────────

export default function URLShortener() {
  const [longUrl, setLongUrl] = useState("");
  const [shortUrl, setShortUrl] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);

  // Ref to track the latest request so we can ignore stale responses
  const requestIdRef = useRef(0);

  const handleShorten = useCallback(async () => {
    // Reset previous results
    setShortUrl("");
    setCopied(false);
    setErrorMsg("");

    // 1. Empty check
    if (!longUrl.trim()) {
      setStatus("error");
      setErrorMsg("请输入一个 URL");
      return;
    }

    // 2. URL validity check
    if (!isValidHttpUrl(longUrl)) {
      setStatus("error");
      setErrorMsg("请输入有效的 HTTP/HTTPS 链接");
      return;
    }

    // 3. Call shortening API
    setStatus("loading");
    const currentRequestId = ++requestIdRef.current;

    try {
      const apiUrl = `https://is.gd/create.php?format=json&url=${encodeURIComponent(longUrl.trim())}`;
      const response = await fetch(apiUrl);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data: ShortenResult = await response.json();

      // Ignore stale responses
      if (currentRequestId !== requestIdRef.current) return;

      if (!data.shorturl) {
        throw new Error("API 返回结果中缺少短链接");
      }

      setShortUrl(data.shorturl);
      setStatus("success");
    } catch (err) {
      if (currentRequestId !== requestIdRef.current) return;

      setStatus("error");
      if (err instanceof TypeError && err.message.includes("fetch")) {
        setErrorMsg("网络错误，请检查网络连接后重试");
      } else if (err instanceof Error) {
        setErrorMsg(`短链接生成失败：${err.message}`);
      } else {
        setErrorMsg("短链接生成失败，请稍后重试");
      }
    }
  }, [longUrl]);

  const handleCopy = useCallback(async () => {
    if (!shortUrl) return;

    try {
      await copyToClipboard(shortUrl);
      setCopied(true);
      // Reset "copied" feedback after 2 seconds
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatus("error");
      setErrorMsg("复制失败，请手动选中并复制短链接");
    }
  }, [shortUrl]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        handleShorten();
      }
    },
    [handleShorten]
  );

  return (
    <div className="url-shortener">
      <h1 className="url-shortener__title">🔗 URL 短链接生成器</h1>
      <p className="url-shortener__desc">
        输入一个长链接，快速生成短链接并一键复制
      </p>

      <div className="url-shortener__form">
        <input
          className="url-shortener__input"
          type="text"
          placeholder="请输入长链接，例如 https://example.com/very-long-url..."
          value={longUrl}
          onChange={(e) => setLongUrl(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={status === "loading"}
          aria-label="长链接输入框"
        />
        <button
          className="url-shortener__btn url-shortener__btn--primary"
          onClick={handleShorten}
          disabled={status === "loading"}
        >
          {status === "loading" ? "生成中..." : "生成短链接"}
        </button>
      </div>

      {/* Error message */}
      {status === "error" && errorMsg && (
        <div className="url-shortener__message url-shortener__message--error">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Result */}
      {status === "success" && shortUrl && (
        <div className="url-shortener__result">
          <label className="url-shortener__label">短链接：</label>
          <div className="url-shortener__result-row">
            <input
              className="url-shortener__input url-shortener__input--readonly"
              type="text"
              value={shortUrl}
              readOnly
              aria-label="生成的短链接"
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
            <button
              className="url-shortener__btn url-shortener__btn--copy"
              onClick={handleCopy}
            >
              {copied ? "✅ 已复制" : "📋 复制"}
            </button>
          </div>
          <p className="url-shortener__original">
            原始链接：
            <a href={longUrl} target="_blank" rel="noopener noreferrer">
              {longUrl}
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
