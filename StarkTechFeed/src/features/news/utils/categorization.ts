const LAYOFF_TERMS =
  /\b(layoffs?|laid off|lay(?:s|ing)? off|job cuts?|cuts? jobs|cutting jobs|redundanc(?:y|ies)|furloughs?|hiring freezes?|mass firings?|staff reductions?|workforce (?:cuts?|reductions?)|people cuts?)\b/i

const TECHNOLOGY_SIGNALS =
  /\b(technology|technologies|tech|software|hardware|artificial intelligence|machine learning|deep learning|neural network|language model|ai model|robotics?|automation|cybersecurity|cyber attack|malware|ransomware|data breach|vulnerability|semiconductors?|microchips?|processors?|cpus?|gpus?|chips?|cloud computing|cloud services?|data cent(?:er|re)|kubernetes|serverless|phones?|smartphones?|tablets?|laptops?|operating systems?|programming|developer tools?|open.source|apis?|browsers?|apps?|gaming|video games|fintech|blockchain|cryptocurrenc(?:y|ies)|bitcoin|ethereum|telecom|broadband|5g|6g|satellites?|rockets?|robotaxis?|electric vehicles?|autonomous driving|biotech|biotechnology|health.?tech|gene editing|crispr|quantum computing|quantum sensors?|qubits?|virtual reality|augmented reality|spatial computing|database|network security|encryption|web3)\b/i

const EXTENDED_TECHNOLOGY_SIGNALS =
  /\b(devops|ci\/cd|github actions|terraform|ansible|observability|prometheus|grafana|postgresql|mysql|mongodb|redis|apache spark|apache kafka|data warehouse|data lake|android|ios|swift|kotlin|flutter|react native|game engine|unreal engine|unity|rce|xss|sql injection|zero.day|vpn|wi-fi|router|dns|cdn|usb4|thunderbolt|esim|bluetooth le|ddr\d*|dram|nand|ssds?|nvme|advanced packaging|photonics?|neuromorphic computing)\b/i

const TECHNOLOGY_COMPANIES =
  /\b(apple|alphabet|google|microsoft|meta|amazon|openai|anthropic|nvidia|intel|amd|qualcomm|samsung|tesla|spacex|oracle|adobe|netflix|spotify|zoom|salesforce|cloudflare|uber|waymo|bytedance|tiktok|arm|tsmc|broadcom|github|mozilla|linux|mongodb|stripe|paypal)\b/i

const TECHNOLOGY_COMPANY_EVENTS =
  /\b(announc(?:es|ed|ement)|launch(?:es|ed)?|unveil(?:s|ed)?|releas(?:es|ed)|introduc(?:es|ed)|acquir(?:es|ed)|acquisition|merger|fund(?:s|ed|ing)|rais(?:es|ed)|invest(?:s|ed|ment)|hir(?:e|es|ing)|recruit(?:s|ed|ing|ment)|appoint(?:s|ed)|ceo|chief executive|partnership|expan(?:ds|ded)|rolls out|tests?|updat(?:es|ed)|adds?|opens?|recall(?:s|ed)?)\b/i

const FINANCIAL_TERMS =
  /\b(earnings|revenue|sales|net income|operating income|profit|profits)\b/i
const FINANCIAL_CONTEXT =
  /\b(quarter(?:ly)?|fiscal|financial results|annual report|year.over.year|investor call|q[1-4])\b/i

export const isLayoffNews = (
  title: string,
  description: string | null,
): boolean => LAYOFF_TERMS.test(`${title} ${description ?? ''}`)

const hasTechnologySignal = (text: string): boolean =>
  TECHNOLOGY_SIGNALS.test(text) || EXTENDED_TECHNOLOGY_SIGNALS.test(text)

export const isTechnologyNews = (
  title: string,
  description: string | null,
): boolean => {
  const text = `${title} ${description ?? ''}`
  return (
    hasTechnologySignal(text) ||
    (TECHNOLOGY_COMPANIES.test(text) &&
      (TECHNOLOGY_COMPANY_EVENTS.test(text) ||
        (FINANCIAL_TERMS.test(text) && FINANCIAL_CONTEXT.test(text))))
  )
}

export const getTechnologyRelevanceScore = (
  title: string,
  description: string | null,
): number => {
  const titleSignal =
    hasTechnologySignal(title)
  const descriptionSignal = hasTechnologySignal(description ?? '')

  if (titleSignal && descriptionSignal) return 1
  if (titleSignal) return 0.9
  if (descriptionSignal) return 0.7
  return TECHNOLOGY_COMPANIES.test(`${title} ${description ?? ''}`) ? 0.65 : 0
}

export const isTechRelatedCategory = (category: string): boolean =>
  category !== 'General'

const includesAny = (text: string, terms: readonly string[]): boolean =>
  terms.some((term) => text.includes(term))

const matchesAny = (text: string, patterns: readonly RegExp[]): boolean =>
  patterns.some((pattern) => pattern.test(text))

export const categorizeNews = (
  title: string,
  description: string | null,
): string => {
  const text = `${title} ${description ?? ''}`.toLowerCase()

  if (isLayoffNews(title, description)) {
    return 'Layoffs & Workforce Changes'
  }

  if (includesAny(text, ['artificial intelligence', 'machine learning', 'chatgpt', 'deep learning', 'neural network', 'large language model', 'ai research', 'ai model']) || /\bai\b/.test(text) || /\bllm\b/.test(text)) {
    return 'Artificial Intelligence'
  }

  if (includesAny(text, ['blockchain', 'cryptocurrency', 'bitcoin', 'ethereum', 'nft', 'smart contract', 'defi', 'web3', 'stablecoin'])) {
    return 'Blockchain'
  }

  if (
    includesAny(text, [
      'cybersecurity', 'hacker', 'malware', 'ransomware', 'phishing',
      'data breach', 'vulnerability', 'ddos', 'cyber attack',
      'information security', 'network security', 'security breach',
      'cybercrime', 'post-quantum cryptography', 'quantum-safe cryptography',
    ])
  ) {
    return 'Gadgets & Cybersecurity'
  }

  if (
    includesAny(text, [
      'gadget', 'smartphone', 'tablet', 'laptop', 'wearable', 'smartwatch',
      'headphones', 'camera', 'drone', 'vr headset', 'fitness tracker',
      'e-reader',
    ])
  ) {
    return 'Gadgets & Consumer Electronics'
  }

  if (
    includesAny(text, ['semiconductor', 'microchip', 'processor', 'silicon', 'foundry', 'wafer', 'transistor', 'nvidia', 'intel', 'qualcomm', 'tsmc', 'asml', 'broadcom', 'micron', 'risc-v', 'advanced packaging']) ||
    matchesAny(text, [/\bddr\d*\b/, /\bdram\b/, /\bnand\b/, /\bssds?\b/, /\bnvme\b/, /\bchips?\b/, /\bcpus?\b/, /\bgpus?\b/, /\bsocs?\b/, /\bnpus?\b/, /\bamd\b/, /\barm\b/])
  ) {
    return 'Semiconductors & Chips'
  }

  if (
    includesAny(text, ['spacecraft', 'astronaut', 'satellite', 'starship', 'starlink', 'falcon 9', 'spacex', 'blue origin', 'rocket lab', 'exoplanet', 'telescope', 'astronomy', 'orbital', 'space station', 'deep space']) ||
    matchesAny(text, [/\bnasa\b/, /\bisro\b/, /\besa\b/, /\brockets?\b/, /\borbits?\b/])
  ) {
    return 'Space Technology'
  }

  if (
    includesAny(text, ['robotics', 'robotic', 'humanoid', 'automation', 'automated', 'autonomous', 'self-driving', 'robotaxi', 'boston dynamics', 'waymo', 'lidar', 'surgical robot', 'end effector', 'slam navigation']) ||
    matchesAny(text, [/\brobots?\b/, /\bbots?\b/, /\buavs?\b/, /\bagvs?\b/, /\bamrs?\b/])
  ) {
    return 'Robotics & Automation'
  }

  if (
    includesAny(text, ['cloud computing', 'cloud infrastructure', 'cloud service', 'data center', 'datacenter', 'hyperscale', 'amazon web services', 'microsoft azure', 'google cloud', 'cloudflare', 'kubernetes', 'docker', 'serverless', 'virtualization', 'vmware', 'edge computing', 'devops', 'continuous integration', 'ci/cd', 'github actions', 'terraform', 'observability']) ||
    matchesAny(text, [/\baws\b/, /\bgcp\b/, /\bazure\b/, /\bcdns?\b/, /\biaas\b/, /\bpaas\b/, /\bsaas\b/])
  ) {
    return 'Cloud & Data Centers'
  }

  if (
    includesAny(text, ['telecommunications', 'telecom', 'broadband', 'fiber optic', 'wireless network', 'cellular', 'mobile network', 'satellite internet', 'bandwidth', 'networking', 'router', 'ethernet', 'bluetooth', 'usb4', 'thunderbolt', 'esim', 'net neutrality', 'submarine cable', 'undersea cable', 'ericsson', 'nokia', 't-mobile', 'verizon']) ||
    matchesAny(text, [/\b5g\b/, /\b6g\b/, /\blte\b/, /\bwi-?fi\b/, /\bisps?\b/, /\bvpns?\b/, /\bdns\b/, /\bfcc\b/])
  ) {
    return 'Telecommunications & Networks'
  }

  if (
    includesAny(text, ['electric vehicle', 'electric car', 'automotive technology', 'carplay', 'android auto', 'infotainment', 'ev charging', 'charging station', 'supercharger', 'solid-state battery', 'adas', 'autonomous driving']) ||
    matchesAny(text, [/\bevs?\b/])
  ) {
    return 'Electric Vehicles & Automotive Tech'
  }

  if (
    includesAny(text, ['biotechnology', 'biotech', 'health tech', 'healthtech', 'medical', 'clinical trial', 'pharmaceutical', 'vaccine', 'gene therapy', 'gene editing', 'crispr', 'genomics', 'telemedicine', 'medical device', 'diagnostics', 'disease', 'public health']) ||
    matchesAny(text, [/\bfda\b/, /\bcdc\b/, /\bnih\b/, /\bdna\b/, /\brna\b/, /\bmrna\b/])
  ) {
    return 'Biotechnology & Health Tech'
  }

  if (
    includesAny(text, ['fintech', 'digital payment', 'mobile payment', 'contactless payment', 'neobank', 'digital banking', 'open banking', 'digital wallet', 'buy now pay later', 'stripe', 'paypal', 'mastercard', 'razorpay', 'paytm', 'phonepe', 'prediction market', 'central bank digital currency']) ||
    matchesAny(text, [/\bupi\b/, /\brbi\b/, /\bnpci\b/, /\bcbdc\b/, /\bbnpl\b/, /\bcrypto\b/])
  ) {
    return 'Fintech & Digital Payments'
  }

  if (
    includesAny(text, ['data engineering', 'big data', 'data analytics', 'data warehouse', 'data lake', 'apache spark', 'apache kafka', 'snowflake', 'databricks', 'database', 'postgresql', 'mongodb']) ||
    /\bsql\b/.test(text)
  ) {
    return 'Data Engineering & Analytics'
  }

  if (includesAny(text, ['internet of things', 'iot device', 'smart home', 'embedded system', 'firmware', 'microcontroller'])) {
    return 'Internet of Things'
  }

  if (includesAny(text, ['mobile app', 'android app', 'ios app', 'flutter', 'react native', 'swiftui', 'jetpack compose'])) {
    return 'Mobile App Development'
  }

  if (
    includesAny(text, ['software', 'unreal engine', 'game engine', 'programming language', 'release notes', 'breaking change', 'changelog', 'compiler', 'python', 'java', 'react', 'angular', 'next.js', 'spring boot', 'express.js', 'node.js', 'llvm', 'operating system', 'open source', 'open-source', 'developer', 'programming', 'framework', 'browser', 'social media', 'typescript', 'javascript', 'github', 'windows', 'macos', 'linux', 'android', 'discord']) ||
    matchesAny(text, [/\bios\b/, /\bos\b/, /\bapis?\b/, /\bsdks?\b/, /\bapps?\b/, /\brust\b/, /\bui\/ux\b/])
  ) {
    return 'Software & Platforms'
  }

  if (
    includesAny(text, ['startup', 'venture capital', 'funding round', 'seed round', 'series a', 'series b', 'series c', 'unicorn', 'acquisition', 'acquire', 'merger', 'antitrust', 'valuation', 'restructuring', 'hiring freeze', 'ceo resignation', 'leadership change', 'executive departure', 'new ceo', 'interim ceo', 'board of directors', 'big tech', 'tech industry', 'market share', 'y combinator']) ||
    matchesAny(text, [/\bipos?\b/, /\bvcs?\b/, /\bm&a\b/, /\bceos?\b/, /\bctos?\b/, /\bcfos?\b/, /\bcoos?\b/, /\bsebi\b/, /\bdpiit\b/])
  ) {
    return 'Tech Business & Industry'
  }

  if (
    includesAny(text, ['emerging technology', 'emerging tech', 'quantum computing', 'quantum computer', 'qubit', 'nuclear fusion', 'nanotechnology', 'brain-computer interface', 'neuralink', 'augmented reality', 'virtual reality', 'mixed reality', 'spatial computing', 'metaverse', 'superconductor', 'graphene', 'digital twin', 'photonics', 'neuromorphic computing']) ||
    matchesAny(text, [/\bweb3\b/, /\bbcis?\b/, /\bvr\b/, /\bar\b/, /\bxr\b/])
  ) {
    return 'Emerging Technology & Research'
  }

  if (
    includesAny(text, ['tech policy', 'technology policy', 'regulation', 'regulatory', 'legislation', 'lawsuit', 'court ruling', 'antitrust', 'monopoly', 'privacy law', 'data protection', 'digital markets act', 'digital services act', 'ai act', 'copyright', 'intellectual property', 'censorship', 'government ban', 'compliance']) ||
    matchesAny(text, [/\bfcc\b/, /\bftc\b/, /\bsec\b/, /\bgdpr\b/, /\bdpdp\b/, /\btrai\b/, /\bcci\b/])
  ) {
    return 'Technology Policy & Regulations'
  }

  return isTechnologyNews(title, description) ? 'Technology News' : 'General'
}
