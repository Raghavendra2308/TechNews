$client = [System.Net.Http.HttpClient]::new()
$client.Timeout = [TimeSpan]::FromSeconds(20)
$urls = @(
  'https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=100',
  'https://dev.to/api/articles?per_page=100&top=1',
  'https://feeds.arstechnica.com/arstechnica/index',
  'https://www.theverge.com/rss/index.xml',
  'https://techcrunch.com/feed/',
  'https://feeds.bbci.co.uk/news/technology/rss.xml',
  'https://restofworld.org/feed/',
  'https://www.thehindu.com/sci-tech/technology/feeder/default.rss',
  'https://www.theregister.com/headlines.atom',
  'https://www.cnbc.com/id/19854910/device/rss/rss.html',
  'https://www.apple.com/newsroom/rss-feed.rss',
  'https://blog.google/rss/',
  'https://blogs.microsoft.com/feed/',
  'https://nvidianews.nvidia.com/releases.xml',
  'https://about.fb.com/news/feed/',
  'https://openai.com/news/rss.xml',
  'https://blog.python.org/feeds/posts/default?alt=rss',
  'https://nodejs.org/en/feed/blog.xml',
  'https://devblogs.microsoft.com/typescript/feed/',
  'https://blog.rust-lang.org/feed.xml',
  'https://go.dev/blog/feed.atom',
  'https://inside.java/feed.xml',
  'https://www.cppstories.com/index.xml',
  'https://github.com/react/react/releases.atom',
  'https://blog.angular.dev/feed',
  'https://nextjs.org/feed.xml',
  'https://spring.io/blog.atom',
  'https://github.com/expressjs/express/releases.atom',
  'https://github.blog/changelog/feed/',
  'https://github.com/microsoft/vscode/releases.atom',
  'https://www.postgresql.org/news.rss',
  'https://kubernetes.io/feed.xml',
  'https://github.com/llvm/llvm-project/releases.atom',
  'https://developer.nvidia.com/blog/feed/',
  'https://www.bleepingcomputer.com/feed/',
  'https://krebsonsecurity.com/feed/',
  'https://android-developers.googleblog.com/atom.xml',
  'https://www.docker.com/feed/',
  'https://aws.amazon.com/blogs/aws/feed/'
)
foreach ($url in $urls) {
  try {
    $req = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Get, $url)
    $req.Headers.TryAddWithoutValidation('User-Agent','Mozilla/5.0 (compatible; TechFeed CORS probe)') | Out-Null
    $resp = $client.SendAsync($req, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
    $values = $null
    $found = $resp.Headers.TryGetValues('Access-Control-Allow-Origin', [ref]$values)
    $acao = if ($found) { ($values -join ',') } else { '' }
    $code = [int]$resp.StatusCode
    $resp.Dispose()
    "{0}`t{1}`tACAO=[{2}]" -f $code, $url, $acao
  } catch {
    "ERR`t$url`t$($_.Exception.Message)"
  }
}
