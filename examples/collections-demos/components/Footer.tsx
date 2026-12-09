export function Footer() {
  return (
    <footer className="border-t border-border mt-20 py-8">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-gray-400">
          <p>
            Built with{' '}
            <a
              href="https://webcrawl.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-lime hover:underline"
            >
              Webcrawl
            </a>
          </p>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/brainfish-ai/webcrawl"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://webcrawl.app/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Docs
            </a>
            <a
              href="https://webcrawl.app"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Get API Key
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
