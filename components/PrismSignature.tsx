import "./prism-signature.css"

export default function PrismSignature() {
  return (
    <div className="prism-signature">
      <a
        className="prism-byline"
        href="https://www.design-prism.com/?utm_source=olympicbootworks&utm_medium=referral&utm_campaign=olympicbootworks_2025-07"
        target="_blank" rel="nofollow noopener noreferrer"
        aria-label="Website design with love by Prism in Silicon Valley"
      >
        <span>
          Website design with{" "}
          <i>
            love
            <svg aria-hidden="true" viewBox="0 0 32 4">
              <path d="M0 3.8Q13 -2 32 1.8Q16 .6 0 3.8Z" />
            </svg>
          </i>
        </span>{" "}
        <span>
          by <span className="prism-mark" aria-hidden="true" /> <strong>Prism</strong> in Silicon Valley
        </span>
      </a>
    </div>
  )
}
