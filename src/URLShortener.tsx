import { useState } from 'react'
import './URLShortener.css'

function validateUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) {
    return 'Please enter a URL'
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'URL must start with http:// or https://'
    }
  } catch {
    return 'Please enter a valid URL (e.g. https://example.com)'
  }
  return null
}

export default function URLShortener() {
  const [url, setUrl] = useState('')
  const [shortenedUrl, setShortenedUrl] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setShortenedUrl('')
    setCopySuccess(false)

    const validationError = validateUrl(url)
    if (validationError) {
      setError(validationError)
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(
        `https://is.gd/create.php?format=json&url=${encodeURIComponent(url.trim())}`
      )

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const data = await response.json()

      if (data.shorturl) {
        setShortenedUrl(data.shorturl)
      } else {
        setError(data.errormessage || 'Failed to shorten URL. Please try again.')
      }
    } catch {
      setError('Request failed. Please check your network and try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shortenedUrl)
      setCopySuccess(true)
      setTimeout(() => setCopySuccess(false), 2000)
    } catch {
      setError('Failed to copy. Please select the link and copy manually.')
    }
  }

  return (
    <div className="url-shortener">
      <h1 className="url-shortener__title">URL Shortener</h1>
      <form className="url-shortener__form" onSubmit={handleSubmit}>
        <input
          className="url-shortener__input"
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Enter a long URL (e.g. https://example.com/very/long/path)"
          disabled={isLoading}
        />
        <button
          className="url-shortener__submit"
          type="submit"
          disabled={isLoading}
        >
          {isLoading ? 'Shortening...' : 'Shorten'}
        </button>
      </form>

      {error && <p className="url-shortener__error">{error}</p>}

      {shortenedUrl && (
        <div className="url-shortener__result">
          <a
            className="url-shortener__link"
            href={shortenedUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {shortenedUrl}
          </a>
          <button
            className={`url-shortener__copy ${copySuccess ? 'url-shortener__copy--success' : ''}`}
            onClick={handleCopy}
          >
            {copySuccess ? 'Copied!' : 'Copy'}
          </button>
        </div>
      )}
    </div>
  )
}
