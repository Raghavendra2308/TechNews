export const categoryLabels: Record<string, string> = {
  "Artificial Intelligence": "AI & ML",
  "Cloud & Data Centers": "Cloud",
  "Electric Vehicles & Automotive Tech": "EVs",
  "Fintech & Digital Payments": "FinTech",
  "Gadgets & Cybersecurity": "Cybersecurity",
  "Robotics & Automation": "Robotics",
  "Semiconductors & Chips": "Chips",
  "Space Technology": "Space",
  "Tech Business & Industry": "Tech Business",
  "Software & Platforms": "Software",
  "Gadgets & Consumer Electronics": "Gadgets",
  "Technology Policy & Regulations": "Tech Policy",
  "Telecommunications & Networks": "Telecom",
  "Biotechnology & Health Tech": "Health Tech",
  "Mobile App Development": "Mobile",
  "Internet of Things": "IoT",
  "Data Engineering & Analytics": "Data",
  "Emerging Technology & Research": "Emerging",
  "Blockchain": "Blockchain",
};

export const getCategoryLabel = (category: string | null): string =>
  category ? categoryLabels[category] ?? category : "Technology";
