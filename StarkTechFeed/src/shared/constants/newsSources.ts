export type NewsSourceKind = 'API' | 'RSS' | 'ATOM' | 'GITHUB_RELEASES'

export interface NewsSourceConfig {
  name: string
  websiteUrl: string
  feedUrl: string
  sourceType: NewsSourceKind
  /** GitHub `owner/repo` for GITHUB_RELEASES sources. */
  githubRepo?: string
  /**
   * Whether the endpoint can be fetched directly by a browser. Sources without
   * CORS support cannot be reached from a frontend-only deployment.
   */
  browserFetchable: boolean
  blockedReason?: string
}

export const newsSources: NewsSourceConfig[] = [
  {
    name: 'Hacker News',
    websiteUrl: 'https://news.ycombinator.com',
    feedUrl:
      'https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=100',
    sourceType: 'API',
    browserFetchable: true,
  },
  {
    name: 'Dev.to',
    websiteUrl: 'https://dev.to',
    feedUrl: 'https://dev.to/api/articles?per_page=100',
    sourceType: 'API',
    browserFetchable: true,
  },
  {
    name: 'Rest of World',
    websiteUrl: 'https://restofworld.org/',
    feedUrl: 'https://restofworld.org/feed/',
    sourceType: 'RSS',
    browserFetchable: true,
  },
  {
    name: 'The Register',
    websiteUrl: 'https://www.theregister.com',
    feedUrl: 'https://www.theregister.com/headlines.atom',
    sourceType: 'RSS',
    browserFetchable: true,
  },
  {
    name: 'CNBC Technology',
    websiteUrl: 'https://www.cnbc.com/technology/',
    feedUrl: 'https://www.cnbc.com/id/19854910/device/rss/rss.html',
    sourceType: 'RSS',
    browserFetchable: true,
  },
  {
    name: 'Google Blog',
    websiteUrl: 'https://blog.google/',
    feedUrl: 'https://blog.google/rss/',
    sourceType: 'RSS',
    browserFetchable: true,
  },
  {
    name: 'NVIDIA Newsroom',
    websiteUrl: 'https://nvidianews.nvidia.com/',
    feedUrl: 'https://nvidianews.nvidia.com/releases.xml',
    sourceType: 'RSS',
    browserFetchable: true,
  },
  {
    name: 'Python Insider',
    websiteUrl: 'https://blog.python.org/',
    feedUrl: 'https://blog.python.org/feeds/posts/default?alt=rss',
    sourceType: 'RSS',
    browserFetchable: true,
  },
  {
    name: 'Rust Blog',
    websiteUrl: 'https://blog.rust-lang.org/',
    feedUrl: 'https://blog.rust-lang.org/feed.xml',
    sourceType: 'ATOM',
    browserFetchable: true,
  },
  {
    name: 'Inside Java',
    websiteUrl: 'https://inside.java/',
    feedUrl: 'https://inside.java/feed.xml',
    sourceType: 'ATOM',
    browserFetchable: true,
  },
  {
    name: 'Spring',
    websiteUrl: 'https://spring.io/blog',
    feedUrl: 'https://spring.io/blog.atom',
    sourceType: 'ATOM',
    browserFetchable: true,
  },
  {
    name: 'React Releases',
    websiteUrl: 'https://github.com/facebook/react/releases',
    feedUrl: 'https://api.github.com/repos/facebook/react/releases?per_page=30',
    sourceType: 'GITHUB_RELEASES',
    githubRepo: 'facebook/react',
    browserFetchable: true,
  },
  {
    name: 'Express Releases',
    websiteUrl: 'https://github.com/expressjs/express/releases',
    feedUrl: 'https://api.github.com/repos/expressjs/express/releases?per_page=30',
    sourceType: 'GITHUB_RELEASES',
    githubRepo: 'expressjs/express',
    browserFetchable: true,
  },
  {
    name: 'Visual Studio Code Releases',
    websiteUrl: 'https://github.com/microsoft/vscode/releases',
    feedUrl: 'https://api.github.com/repos/microsoft/vscode/releases?per_page=30',
    sourceType: 'GITHUB_RELEASES',
    githubRepo: 'microsoft/vscode',
    browserFetchable: true,
  },
  {
    name: 'LLVM Releases',
    websiteUrl: 'https://github.com/llvm/llvm-project/releases',
    feedUrl: 'https://api.github.com/repos/llvm/llvm-project/releases?per_page=30',
    sourceType: 'GITHUB_RELEASES',
    githubRepo: 'llvm/llvm-project',
    browserFetchable: true,
  },
  ...(
    [
      ['Ars Technica', 'https://arstechnica.com', 'https://feeds.arstechnica.com/arstechnica/index'],
      ['The Verge', 'https://www.theverge.com', 'https://www.theverge.com/rss/index.xml'],
      ['TechCrunch', 'https://techcrunch.com', 'https://techcrunch.com/feed/'],
      ['BBC Technology', 'https://www.bbc.com/news/technology', 'https://feeds.bbci.co.uk/news/technology/rss.xml'],
      ['The Hindu Technology', 'https://www.thehindu.com/sci-tech/technology/', 'https://www.thehindu.com/sci-tech/technology/feeder/default.rss'],
      ['Apple Newsroom', 'https://www.apple.com/newsroom/', 'https://www.apple.com/newsroom/rss-feed.rss'],
      ['Microsoft Official Blog', 'https://blogs.microsoft.com/', 'https://blogs.microsoft.com/feed/'],
      ['Meta Newsroom', 'https://about.fb.com/news/', 'https://about.fb.com/news/feed/'],
      ['OpenAI News', 'https://openai.com/news/', 'https://openai.com/news/rss.xml'],
      ['TypeScript', 'https://devblogs.microsoft.com/typescript/', 'https://devblogs.microsoft.com/typescript/feed/'],
      ['Node.js', 'https://nodejs.org/en', 'https://nodejs.org/en/feed/blog.xml'],
      ['C++ Stories', 'https://www.cppstories.com/', 'https://www.cppstories.com/index.xml'],
      ['Angular Blog', 'https://blog.angular.dev/', 'https://blog.angular.dev/feed'],
      ['Next.js', 'https://nextjs.org/blog', 'https://nextjs.org/feed.xml'],
      ['PostgreSQL', 'https://www.postgresql.org/about/news/', 'https://www.postgresql.org/news.rss'],
      ['Kubernetes Blog', 'https://kubernetes.io/blog/', 'https://kubernetes.io/feed.xml'],
      ['GitHub Changelog', 'https://github.blog/changelog/', 'https://github.blog/changelog/feed/'],
      ['NVIDIA Developer Blog', 'https://developer.nvidia.com/blog/', 'https://developer.nvidia.com/blog/feed/'],
      ['BleepingComputer', 'https://www.bleepingcomputer.com/', 'https://www.bleepingcomputer.com/feed/'],
      ['Krebs on Security', 'https://krebsonsecurity.com/', 'https://krebsonsecurity.com/feed/'],
      ['Android Developers Blog', 'https://android-developers.googleblog.com/', 'https://android-developers.googleblog.com/atom.xml'],
      ['Docker Blog', 'https://www.docker.com/blog/', 'https://www.docker.com/feed/'],
      ['AWS News', 'https://aws.amazon.com/blogs/aws/', 'https://aws.amazon.com/blogs/aws/feed/'],
    ] as const
  ).map(([name, websiteUrl, feedUrl]) => ({
    name,
    websiteUrl,
    feedUrl,
    sourceType: 'RSS' as const,
    browserFetchable: false,
    blockedReason:
      'The feed is served without Access-Control-Allow-Origin, so browsers cannot fetch it without a backend or third-party CORS proxy.',
  })),
]

export const fetchableNewsSources = newsSources.filter(
  (source) => source.browserFetchable,
)

export const blockedNewsSources = newsSources.filter(
  (source) => !source.browserFetchable,
)

export const selectScheduledNewsSources = (
  browserSourceNames?: readonly string[],
  serverSourceNames?: readonly string[],
): NewsSourceConfig[] => {
  const enabledBrowserNames = new Set(
    browserSourceNames ?? fetchableNewsSources.map((source) => source.name),
  )
  const enabledServerNames = new Set(
    serverSourceNames ?? blockedNewsSources.map((source) => source.name),
  )
  const browserNames = new Set(
    fetchableNewsSources.map((source) => source.name),
  )
  const serverNames = new Set(
    blockedNewsSources.map((source) => source.name),
  )

  if ([...enabledBrowserNames].some((name) => !browserNames.has(name))) {
    throw new Error('Enabled browser news sources include an unknown source.')
  }
  if ([...enabledServerNames].some((name) => !serverNames.has(name))) {
    throw new Error('Enabled server news sources include an unknown source.')
  }

  return newsSources.filter((source) =>
    source.browserFetchable
      ? enabledBrowserNames.has(source.name)
      : enabledServerNames.has(source.name),
  )
}
