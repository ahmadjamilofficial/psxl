# Daily PSXL Journal publishing

The `Daily PSXL Journal` GitHub Actions workflow runs every day at **07:30 Pakistan Standard Time** and can also be started manually from the Actions tab.

## Required repository Actions secrets

Add these under **Settings → Secrets and variables → Actions → New repository secret**:

- `OPENAI_API_KEY`: an OpenAI API key for Responses API research and article generation. The workflow uses web search to identify and verify current stories.
- `UNSPLASH_ACCESS_KEY`: an Unsplash API access key. The generator searches for a relevant landscape image for each article and records the photographer and photo attribution links.

Do not commit API keys to the repository or place them in source files. The workflow uses the automatically provided GitHub Actions token to publish generated JSON posts and refresh `public/sitemap.xml` on `main`.

## Publishing safeguards

- Generates exactly two distinct articles per day.
- Researches current topics with web search and requires cited sources.
- Validates article length, SEO title and meta description lengths, keywords and source URLs.
- Retrieves a relevant image through the Unsplash API and stores attribution.
- Builds the production app before committing or pushing.
- Skips duplicate runs once two articles for the day already exist.
- If a run is interrupted after only one file is written, the next run removes that partial day's article and regenerates the pair.

The workflow will fail safely rather than publish if the required secrets are missing, research output is incomplete, Unsplash cannot return a suitable image, or the production build fails.
