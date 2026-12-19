const LAYOFF_TERMS =
  /\b(layoffs?|laid off|lay(?:s|ing)? off|job cuts?|redundanc(?:y|ies)|furloughs?|hiring freezes?)\b/;
const JOB_REDUCTION_TERMS =
  /\b(cut(?:s|ting)? jobs|cut(?:s|ting)? \d[\d,]* (?:jobs|roles|positions)|(?:workforce|headcount|employee|staff) reductions?|positions? eliminated|roles? eliminated)\b/;

export const isLayoffNews = (
  title: string,
  description: string | null,
): boolean => {
  const text = `${title} ${description ?? ""}`.toLowerCase();
  return (
    LAYOFF_TERMS.test(text) ||
    JOB_REDUCTION_TERMS.test(text) ||
    /\b(mass firings?|employee termination (?:announcements?)?|staff reduction|workforce cuts?|people cuts?)\b/.test(text)
  );
};

const TECHNOLOGY_SIGNALS =
  /\b(technology|technologies|tech|software|hardware|artificial intelligence|machine learning|deep learning|neural network|language model|ai model|robotics?|automation|cybersecurity|cyber attack|malware|ransomware|data breach|vulnerability|semiconductors?|microchips?|processors?|cpus?|gpus?|npus?|chips?|ddr\d*|dram|nand|ssds?|nvme|silicon wafer packaging|advanced packaging|cloud computing|cloud region|cloud services?|cloud storage|cloud infrastructure|data cent(?:er|re)|kubernetes|serverless|phones?|smartphones?|mobile devices?|tablets?|laptops?|macbooks?|pixel|snapdragon|foldable|wearables?|smartwatches?|gadgets?|consumer electronics|operating systems?|programming|developer tools?|source code|open.source|apis?|browsers?|apps?|gaming|video games|graphics|drivers?|podcasts?|streaming|digital payments?|fintech|blockchain|cryptocurrenc(?:y|ies)|bitcoin|ethereum|telecommunications?|telecom|broadband|5g|6g|satellites?|spacecraft|rockets?|robotaxis|electric vehicles?|autonomous driving|biotech|biotechnology|health.?tech|medical devices?|gene editing|crispr|quantum computers?|quantum computing|quantum sensors?|qubits?|virtual reality|augmented reality|spatial computing|digital twins?|photonics?|neuromorphic computing|post.quantum cryptography|quantum.safe cryptography|robotic process automation|slam navigation|simultaneous localization and mapping|end.effectors?|surgical robots?|usb4|thunderbolt|esim|bluetooth le|wi.fi(?:\s*7)?|database|network security|screen sharing|encryption|web3)\b/i;
const EXTENDED_TECHNOLOGY_SIGNALS =
  /\b(devops|ci\/cd|github actions|terraform|ansible|observability|prometheus|grafana|postgresql|mysql|mongodb|redis|apache spark|apache kafka|data warehouse|data lake|android|ios|swift|kotlin|flutter|react native|game engine|unreal engine|unity|console|cybersecurity|rce|xss|sql injection|zero.day|vpn|wi-fi|router|dns|cdn|usb4|thunderbolt|esim|bluetooth le|wi.fi\s*7|ddr\d*|dram|nand|ssds?|nvme|silicon wafer packaging|advanced packaging|quantum computers?|quantum computing|quantum sensors?|qubits?|digital twins?|photonics?|neuromorphic computing|post.quantum cryptography|quantum.safe cryptography|robotic process automation|slam navigation|simultaneous localization and mapping|end.effectors?|surgical robots?)\b/i;
const TECHNOLOGY_COMPANIES =
  /\b(apple|alphabet|google|microsoft|meta|amazon|openai|anthropic|nvidia|intel|amd|qualcomm|samsung|tesla|spacex|oracle|adobe|netflix|spotify|zoom|salesforce|cloudflare|uber|waymo|x\.?ai|bytedance|tiktok|arm|tsmc|broadcom|github|mozilla|linux|mongodb|stripe|paypal)\b/i;
const TECHNOLOGY_COMPANY_EVENTS =
  /\b(announc(?:es|ed|ement)|launch(?:es|ed)?|unveil(?:s|ed)?|releas(?:es|ed)|introduc(?:es|ed)|acquir(?:es|ed)|acquisition|merger|fund(?:s|ed|ing)|rais(?:es|ed)|invest(?:s|ed|ment)|layoffs?|laid off|job cuts?|hir(?:e|es|ing)|recruit(?:s|ed|ing|ment)|appoint(?:s|ed)|ceo|chief executive|partnership|expan(?:ds|ded)|rolls out|tests?|updat(?:es|ed)|adds?|opens?|recall(?:s|ed)?)\b/i;
const TECHNOLOGY_COMPANY_FINANCIAL_TERMS =
  /\b(earnings|revenue|sales|net income|operating income|profit|profits)\b/i;
const TECHNOLOGY_COMPANY_FINANCIAL_CONTEXT =
  /\b(quarter(?:ly)?|fiscal|financial results|annual report|year.over.year|shareholder letter|investor call)\b/i;
const TECHNOLOGY_COMPANY_FINANCIAL_QUARTER =
  /\bq[1-4](?:\s+20\d{2})?\b/i;
const DIGITAL_TECHNOLOGY_POLICY_ACT =
  /\b(digital markets act|digital services act)\b/i;
const DIGITAL_TECHNOLOGY_POLICY_CONTEXT =
  /\b(platforms?|gatekeepers?|app stores?|competition|antitrust|enforcement|compliance|regulat(?:ion|ory)|legislation|rules?|takes effect|comes into force|court ruling|content moderation|systemic risks)\b/i;
const hasNamedTechnologyPolicyAct = (title: string, text: string): boolean =>
  DIGITAL_TECHNOLOGY_POLICY_ACT.test(title) &&
  DIGITAL_TECHNOLOGY_POLICY_CONTEXT.test(text);
const hasTechnologyCompanyFinancialReport = (text: string): boolean =>
  TECHNOLOGY_COMPANY_FINANCIAL_TERMS.test(text) &&
  (TECHNOLOGY_COMPANY_FINANCIAL_CONTEXT.test(text) ||
    TECHNOLOGY_COMPANY_FINANCIAL_QUARTER.test(text));

const hasTechnologySignal = (text: string): boolean =>
  TECHNOLOGY_SIGNALS.test(text) ||
  EXTENDED_TECHNOLOGY_SIGNALS.test(text);

const hasTechnologyContext = (text: string): boolean =>
  hasTechnologySignal(text) || TECHNOLOGY_COMPANIES.test(text);

export const isTechnologyNews = (
  title: string,
  description: string | null,
): boolean => {
  const text = `${title} ${description ?? ""}`;

  return (
    hasTechnologySignal(text) ||
    hasNamedTechnologyPolicyAct(title, text) ||
    (TECHNOLOGY_COMPANIES.test(text) &&
      (TECHNOLOGY_COMPANY_EVENTS.test(text) ||
        hasTechnologyCompanyFinancialReport(text)))
  );
};

export const getTechnologyRelevanceScore = (
  title: string,
  description: string | null,
): number => {
  const titleHasTechnologySignal =
    TECHNOLOGY_SIGNALS.test(title) ||
    EXTENDED_TECHNOLOGY_SIGNALS.test(title);
  const descriptionHasTechnologySignal =
    TECHNOLOGY_SIGNALS.test(description ?? "") ||
    EXTENDED_TECHNOLOGY_SIGNALS.test(description ?? "");

  if (titleHasTechnologySignal && descriptionHasTechnologySignal) return 1;
  if (titleHasTechnologySignal) return 0.9;
  if (descriptionHasTechnologySignal) return 0.7;
  return TECHNOLOGY_COMPANIES.test(`${title} ${description ?? ""}`) ? 0.65 : 0;
};

export const isTechRelatedCategory = (category: string): boolean =>
  category !== "General";

export const categorizeNews = (title: string, description: string | null): string => {
  const text = `${title} ${description ?? ""}`.toLowerCase();

  if (isLayoffNews(title, description)) {
    return "Layoffs & Workforce Changes";
  }

  if (hasNamedTechnologyPolicyAct(title, text)) {
    return "Technology Policy & Regulations";
  }

  if (
    (hasTechnologySignal(text) ||
      (TECHNOLOGY_COMPANIES.test(text) &&
        /\b(hiring|recruitment|recruiting|job openings|open roles)\b/.test(text))) &&
    (/\b(hiring|recruitment|recruiting|job openings|open roles)\b/.test(text) ||
      (/\b(resign(?:s|ed|ation)?|steps down|stepping down|executive departure|leadership change)\b/.test(
        text,
      ) &&
        /\b(ceo|chief executive|cto|chief technology|cfo|chief financial|coo|chief operating|president|chairperson)\b/.test(
          text,
        )) ||
      (/\b(appoints?|appointed|names?|named|elects?|elected)\b/.test(text) &&
        /\b(ceo|chief executive|cto|chief technology|cfo|chief financial|coo|chief operating|president|chairperson)\b/.test(
          text,
        )))
  ) {
    return "Tech Business & Industry";
  }

  if (
    text.includes("artificial intelligence") ||
    text.includes("machine learning") ||
    text.includes("chatgpt") ||
    text.includes("deep learning") ||
    text.includes("neural network") ||
    text.includes("ai research") ||
    text.includes("ai model") ||
    text.includes("ai technology") ||
    text.includes("ai application") ||  
    /\bai\b/.test(text)
  ) {
    return "Artificial Intelligence";
  }

  if(
    text.includes("blockchain") ||
    text.includes("cryptocurrency") ||
    text.includes("bitcoin") ||     
    text.includes("ethereum") ||
    text.includes("nft") ||
    text.includes("decentralized") ||   
    text.includes("smart contract") ||
    text.includes("defi") ||
    text.includes("web3")
  ) {
    return "Blockchain";
  }





  if(

    text.includes("cybersecurity") ||

    text.includes("hacker") ||
    text.includes("malware") ||
    text.includes("ransomware") ||
    text.includes("phishing") ||
    text.includes("data breach") || 
    text.includes("vulnerability") ||
    text.includes("ddos") ||
    text.includes("cyber attack") ||
    text.includes("information security") ||
    text.includes("network security") ||
    text.includes("endpoint security") ||
    text.includes("cloud security") ||
    text.includes("security breach") ||
    text.includes("cyber threat") ||
    text.includes("cyber defense") ||
    text.includes("cyber risk") ||
    text.includes("cyber incident") ||
    text.includes("cyber espionage") ||
    text.includes("cyber warfare") ||
    text.includes("cybercrime") ||
    text.includes("cyber law") ||
    text.includes("cyber policy") ||
    text.includes("cyber governance") ||
    text.includes("cyber resilience") ||
    text.includes("cyber intelligence") ||
    text.includes("cyber operations") ||
    text.includes("cyber strategy") ||
    text.includes("cybersecurity awareness") ||
    text.includes("cybersecurity training") ||
    text.includes("cybersecurity framework") ||
    text.includes("post-quantum cryptography") ||
    text.includes("post quantum cryptography") ||
    text.includes("quantum-safe cryptography") ||
    text.includes("quantum safe cryptography")
  )
  {
    return 'Gadgets & Cybersecurity';
  }

  if(
    text.includes("gadget") ||
    text.includes("smartphone") ||
    text.includes("tablet") ||  
    text.includes("laptop") ||
    text.includes("wearable") ||
    text.includes("smartwatch") ||
    text.includes("headphones") ||
    text.includes("camera") ||
    text.includes("drone") ||   
    text.includes("gaming console") ||
    text.includes("vr headset") ||
    text.includes("smart home device") ||
    text.includes("fitness tracker") ||
    text.includes("portable speaker") ||
    text.includes("e-reader")
  )
  {
    return 'Gadgets & Consumer Electronics';
  }

  if (text.includes("neuromorphic computing")) {
    return "Emerging Technology & Research";
  }

    if (
    text.includes("semiconductor") ||
    text.includes("microchip") ||
    text.includes("processor") ||
    text.includes("silicon") ||
    text.includes("foundry") ||
    text.includes("wafer") ||
    text.includes("transistor") ||
    text.includes("nvidia") ||
    text.includes("intel") ||
    text.includes("qualcomm") ||
    text.includes("tsmc") ||
    text.includes("asml") ||
    text.includes("broadcom") ||
    text.includes("micron") ||
    /\bddr\d*\b/.test(text) ||
    /\bdram\b/.test(text) ||
    /\bnand\b/.test(text) ||
    /\bssds?\b/.test(text) ||
    /\bnvme\b/.test(text) ||
    text.includes("silicon wafer packaging") ||
    text.includes("advanced packaging") ||
    text.includes("risc-v") ||
    /\bchips?\b/.test(text) || // Matches "chip" or "chips" without matching "chipotle"
    /\bcpus?\b/.test(text) ||
    /\bgpus?\b/.test(text) ||
    /\bsocs?\b/.test(text) ||
    /\bnpus?\b/.test(text) ||
    /\bamd\b/.test(text) ||
    /\barm\b/.test(text)
  ) {
    return "Semiconductors & Chips";
  }


    if (
    text.includes("spacecraft") ||
    text.includes("astronaut") ||
    text.includes("satellite") ||
    text.includes("starship") ||
    text.includes("starlink") ||
    text.includes("falcon 9") ||
    text.includes("spacex") ||
    text.includes("blue origin") ||
    text.includes("rocket lab") ||
    text.includes("voyager") ||
    text.includes("exoplanet") ||
    text.includes("exomoon") ||
    text.includes("telescope") ||
    text.includes("astronomy") ||
    text.includes("orbital") ||
    text.includes("launch vehicle") ||
    text.includes("space station") ||
    text.includes("outer space") ||
    text.includes("deep space") ||
    /\bnasa\b/.test(text) ||
    /\bisro\b/.test(text) ||
    /\besa\b/.test(text) ||
    /\brockets?\b/.test(text) ||
    /\borbits?\b/.test(text)
  ) {
    return "Space Technology";
  }


    if (
    text.includes("robotics") ||
    text.includes("robotic") ||
    text.includes("humanoid") ||
    text.includes("automation") ||
    text.includes("automated") ||
    text.includes("autonomous") ||
    text.includes("self-driving") ||
    text.includes("robotaxi") ||
    text.includes("boston dynamics") ||
    text.includes("figure ai") ||
    text.includes("tesla optimus") ||
    text.includes("waymo") ||
    text.includes("industrial robot") ||
    text.includes("cobot") ||
    text.includes("actuator") ||
    text.includes("mechatronics") ||
    text.includes("lidar") ||
    text.includes("robotic process automation") ||
    text.includes("slam navigation") ||
    text.includes("simultaneous localization and mapping") ||
    text.includes("end-effector") ||
    text.includes("end effector") ||
    text.includes("surgical robot") ||
    /\brobots?\b/.test(text) || // Matches "robot" or "robots"
    /\bbots?\b/.test(text) ||   // Matches "bot" or "bots" without matching "both" or "bottom"
    /\buavs?\b/.test(text) ||
    /\bagvs?\b/.test(text) ||
    /\bamrs?\b/.test(text)
  ) {
    return "Robotics & Automation";
  }

  if (
    text.includes("cloud computing") ||
    text.includes("cloud infrastructure") ||
    text.includes("cloud service") ||
    text.includes("cloud storage") ||
    text.includes("data center") ||
    text.includes("datacenter") ||
    text.includes("hyperscale") ||
    text.includes("server farm") ||
    text.includes("amazon web services") ||
    text.includes("microsoft azure") ||
    text.includes("google cloud") ||
    text.includes("cloudflare") ||
    text.includes("kubernetes") ||
    text.includes("docker") ||
    text.includes("serverless") ||
    text.includes("virtualization") ||
    text.includes("vmware") ||
    text.includes("edge computing") ||
    text.includes("colocation") ||
    /\baws\b/.test(text) ||
    /\bgcp\b/.test(text) ||
    /\bazure\b/.test(text) ||
    /\bcdns?\b/.test(text) ||
    /\biaas\b/.test(text) ||
    /\bpaas\b/.test(text) ||
    /\bsaas\b/.test(text)
  ) {
    return "Cloud & Data Centers";
  }

  if (
    text.includes("telecommunications") ||
    text.includes("telecom") ||
    text.includes("broadband") ||
    text.includes("fiber optic") ||
    text.includes("wireless network") ||
    text.includes("cellular") ||
    text.includes("mobile network") ||
    text.includes("satellite internet") ||
    text.includes("spectrum") ||
    text.includes("bandwidth") ||
    text.includes("networking") ||
    text.includes("router") ||
    text.includes("ethernet") ||
    text.includes("bluetooth") ||
    text.includes("bluetooth le") ||
    text.includes("usb4") ||
    text.includes("thunderbolt") ||
    text.includes("esim") ||
    text.includes("net neutrality") ||
    text.includes("submarine cable") ||
    text.includes("undersea cable") ||
    text.includes("qualcomm") ||
    text.includes("ericsson") ||
    text.includes("nokia") ||
    text.includes("t-mobile") ||
    text.includes("verizon") ||
    /\b5g\b/.test(text) ||
    /\b6g\b/.test(text) ||
    /\blte\b/.test(text) ||
    /\bwi-?fi\b/.test(text) || // Matches both "wifi" and "wi-fi"
    /\bwi-?fi\s*7\b/.test(text) ||
    /\bisps?\b/.test(text) ||
    /\bvpns?\b/.test(text) ||
    /\bdns\b/.test(text) ||
    /\bfcc\b/.test(text)
  ) {
    return "Telecommunications & Networks";
  }



    if (
    text.includes("electric vehicle") ||
    text.includes("electric car") ||
    text.includes("electric suv") ||
    text.includes("automotive technology") ||
    text.includes("automotive tech") ||
    text.includes("carplay") ||
    text.includes("android auto") ||
    text.includes("infotainment") ||
    text.includes("ev charging") ||
    text.includes("charging station") ||
    text.includes("supercharger") ||
    text.includes("solid-state battery") ||
    text.includes("hybrid vehicle") ||
    text.includes("plug-in hybrid") ||
    text.includes("adas") ||
    text.includes("autonomous driving") ||
    /\bevs?\b/.test(text) ||
    /\bsuvs?\b/.test(text)
  ) {
    return "Electric Vehicles & Automotive Tech";
  }

  if (
    text.includes("biotechnology") ||
    text.includes("biotech") ||
    text.includes("health tech") ||
    text.includes("healthtech") ||
    text.includes("healthcare") ||
    text.includes("medical") ||
    text.includes("medicine") ||
    text.includes("clinical trial") ||
    text.includes("pharmaceutical") ||
    text.includes("vaccine") ||
    text.includes("gene therapy") ||
    text.includes("gene editing") ||
    text.includes("crispr") ||
    text.includes("genomics") ||
    text.includes("regeneron") ||
    text.includes("telemedicine") ||
    text.includes("telehealth") ||
    text.includes("medical device") ||
    text.includes("diagnostics") ||
    text.includes("epidemiolog") ||
    text.includes("disease") ||
    text.includes("public health") ||
    /\bfda\b/.test(text) ||
    /\bcdc\b/.test(text) ||
    /\bnih\b/.test(text) ||
    /\bwho\b/.test(text) ||
    /\bdna\b/.test(text) ||
    /\brna\b/.test(text) ||
    /\bmrna\b/.test(text)
  ) {
    return "Biotechnology & Health Tech";
  }

  
  if (
    text.includes("fintech") ||
    text.includes("digital payment") ||
    text.includes("mobile payment") ||
    text.includes("contactless payment") ||
    text.includes("payment gateway") ||
    text.includes("neobank") ||
    text.includes("digital banking") ||
    text.includes("open banking") ||
    text.includes("cryptocurrency") ||
    text.includes("blockchain") ||
    text.includes("stablecoin") ||
    text.includes("digital wallet") ||
    text.includes("buy now pay later") ||
    text.includes("stripe") ||
    text.includes("paypal") ||
    text.includes("mastercard") ||
    text.includes("visa") ||
    text.includes("razorpay") ||
    text.includes("paytm") ||
    text.includes("phonepe") ||
    text.includes("polymarket") ||
    text.includes("prediction market") ||
    text.includes("central bank digital currency") ||
    /\bupi\b/.test(text) ||   // Unified Payments Interface
    /\brbi\b/.test(text) ||   // Reserve Bank of India
    /\bnpci\b/.test(text) ||  // National Payments Corporation of India
    /\bcbdc\b/.test(text) ||
    /\bbnpl\b/.test(text) ||
    /\bdefi\b/.test(text) ||
    /\bcrypto\b/.test(text) ||
    /\bbitcoin\b/.test(text) ||
    /\bethereum\b/.test(text)
  ) {
    return "Fintech & Digital Payments";
  }


  if (
    text.includes("devops") ||
    text.includes("continuous integration") ||
    text.includes("continuous delivery") ||
    text.includes("ci/cd") ||
    text.includes("github actions") ||
    text.includes("terraform") ||
    text.includes("ansible") ||
    text.includes("observability") ||
    text.includes("prometheus") ||
    text.includes("grafana")
  ) {
    return "Cloud & Data Centers";
  }

  if (
    text.includes("data engineering") ||
    text.includes("big data") ||
    text.includes("data analytics") ||
    text.includes("data warehouse") ||
    text.includes("data lake") ||
    text.includes("apache spark") ||
    text.includes("apache kafka") ||
    text.includes("snowflake") ||
    text.includes("databricks") ||
    text.includes("database") ||
    text.includes("postgresql") ||
    text.includes("mongodb") ||
    text.includes("sql")
  ) {
    return "Data Engineering & Analytics";
  }

  if (
    text.includes("internet of things") ||
    text.includes("iot device") ||
    text.includes("smart home") ||
    text.includes("embedded system") ||
    text.includes("firmware") ||
    text.includes("microcontroller")
  ) {
    return "Internet of Things";
  }

  if (
    text.includes("mobile app") ||
    text.includes("android app") ||
    text.includes("ios app") ||
    text.includes("flutter") ||
    text.includes("react native") ||
    text.includes("swiftui") ||
    text.includes("jetpack compose")
  ) {
    return "Mobile App Development";
  }

  if (
    text.includes("machine learning") ||
    text.includes("deep learning") ||
    text.includes("neural network") ||
    text.includes("large language model") ||
    text.includes("llm")
  ) {
    return "Artificial Intelligence";
  }

  if (
    text.includes("software") ||
    text.includes("unreal engine") ||
    text.includes("game engine") ||
    text.includes("console gaming") ||
    text.includes("programming language") ||
    text.includes("release notes") ||
    text.includes("breaking change") ||
    text.includes("changelog") ||
    text.includes("compiler") ||
    text.includes("python") ||
    text.includes("java") ||
    text.includes("c++") ||
    text.includes("react") ||
    text.includes("angular") ||
    text.includes("next.js") ||
    text.includes("spring boot") ||
    text.includes("express.js") ||
    text.includes("node.js") ||
    text.includes("postgresql") ||
    text.includes("kubernetes") ||
    text.includes("llvm") ||
    text.includes("operating system") ||
    text.includes("open source") ||
    text.includes("open-source") ||
    text.includes("developer") ||
    text.includes("programming") ||
    text.includes("framework") ||
    text.includes("electron") ||
    text.includes("browser") ||
    text.includes("social media") ||
    text.includes("platform") ||
    text.includes("terms of service") ||
    text.includes("windows") ||
    text.includes("macos") ||
    text.includes("linux") ||
    text.includes("android") ||
    text.includes("discord") ||
    text.includes("microsoft") ||
    text.includes("github") ||
    text.includes("typescript") ||
    text.includes("javascript") ||
    text.includes("python") ||
    /\bios\b/.test(text) ||
    /\bos\b/.test(text) ||
    /\bapis?\b/.test(text) ||
    /\bsdks?\b/.test(text) ||
    /\bapps?\b/.test(text) ||
    /\brust\b/.test(text) ||
    /\bui\/ux\b/.test(text)
  ) {
    return "Software & Platforms";
  }

  if (
    text.includes("startup") ||
    text.includes("venture capital") ||
    text.includes("funding round") ||
    text.includes("seed round") ||
    text.includes("series a") ||
    text.includes("series b") ||
    text.includes("series c") ||
    text.includes("unicorn") ||
    text.includes("acquisition") ||
    text.includes("acquire") ||
    text.includes("merger") ||
    text.includes("antitrust") ||
    text.includes("valuation") ||
    ((text.includes("revenue") || text.includes("earnings")) &&
      (hasTechnologySignal(text) ||
        (TECHNOLOGY_COMPANIES.test(text) &&
          hasTechnologyCompanyFinancialReport(text)))) ||
    text.includes("restructuring") ||
    text.includes("hiring freeze") ||
    text.includes("ceo resignation") ||
    text.includes("resigns as ceo") ||
    text.includes("steps down as ceo") ||
    text.includes("stepping down") ||
    text.includes("leadership change") ||
    text.includes("executive departure") ||
    text.includes("new ceo") ||
    text.includes("interim ceo") ||
    text.includes("c-suite") ||
    text.includes("board of directors") ||
    text.includes("big tech") ||
    text.includes("tech industry") ||
    text.includes("market share") ||
    text.includes("y combinator") ||
    text.includes("sequoia") ||
    text.includes("accel") ||
    /\bipos?\b/.test(text) ||   // Matches "ipo" or "ipos"
    /\bvcs?\b/.test(text) ||    // Matches "vc" or "vcs"
    /\bm&a\b/.test(text) ||
    /\bceos?\b/.test(text) ||   // Matches "ceo" or "ceos"
    /\bctos?\b/.test(text) ||   // Matches "cto" or "ctos"
    /\bcfos?\b/.test(text) ||   // Matches "cfo" or "cfos"
    /\bcoos?\b/.test(text) ||   // Matches "coo" or "coos"
    /\bsebi\b/.test(text) ||
    /\bdpiit\b/.test(text)
  ) {
    return "Tech Business & Industry";
  }

  if (
    text.includes("emerging technology") ||
    text.includes("emerging tech") ||
    text.includes("quantum computing") ||
    text.includes("quantum computer") ||
    text.includes("qubit") ||
    text.includes("nuclear fusion") ||
    text.includes("clean energy") ||
    text.includes("renewable energy") ||
    text.includes("nanotechnology") ||
    text.includes("nanotech") ||
    text.includes("brain-computer interface") ||
    text.includes("neuralink") ||
    text.includes("augmented reality") ||
    text.includes("virtual reality") ||
    text.includes("mixed reality") ||
    text.includes("spatial computing") ||
    text.includes("metaverse") ||
    text.includes("superconductor") ||
    text.includes("graphene") ||
    text.includes("quantum computing") ||
    text.includes("quantum sensor") ||
    text.includes("digital twin") ||
    text.includes("photonics") ||
    text.includes("neuromorphic computing") ||
    /\bweb3\b/.test(text) ||
    /\bbcis?\b/.test(text) || // Brain-Computer Interfaces
    /\bvr\b/.test(text) ||
    /\bar\b/.test(text) ||
    /\bxr\b/.test(text) ||
    /\br&d\b/.test(text)
  ) {
    return "Emerging Technology & Research";
  }



  if (
    hasTechnologySignal(text) &&
      (text.includes("tech policy") ||
    text.includes("technology policy") ||
    text.includes("regulation") ||
    text.includes("regulatory") ||
    text.includes("legislation") ||
    text.includes("lawsuit") ||
    text.includes("court ruling") ||
    text.includes("appeals court") ||
    text.includes("supreme court") ||
    text.includes("first amendment") ||
    text.includes("antitrust") ||
    text.includes("monopoly") ||
    text.includes("privacy law") ||
    text.includes("data protection") ||
    text.includes("digital markets act") ||
    text.includes("digital services act") ||
    text.includes("ai act") ||
    text.includes("ai governance") ||
    text.includes("copyright") ||
    text.includes("intellectual property") ||
    text.includes("censorship") ||
    text.includes("government ban") ||
    text.includes("compliance") ||
    /\bfcc\b/.test(text) ||
    /\bftc\b/.test(text) ||
    /\bsec\b/.test(text) ||
    /\bgdpr\b/.test(text) ||
    /\bdpdp\b/.test(text) ||   // India's Digital Personal Data Protection Act
    /\bmeity\b/.test(text) ||  // Ministry of Electronics and Information Technology (India)
    /\btrai\b/.test(text) ||  // Telecom Regulatory Authority of India
    /\bcci\b/.test(text))     // Competition Commission of India
  ) {
    return "Technology Policy & Regulations";
  }
  return isTechnologyNews(title, description) ? "Technology News" : "General";

};

