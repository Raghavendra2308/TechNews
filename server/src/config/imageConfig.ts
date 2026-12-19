export const GLOBAL_FALLBACK_IMAGE = "/images/categories/ai-1.webp";

export const categoryFallbackImages: Record<string, string[]> = {
  "Artificial Intelligence": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/ai-${n}.webp`),
  "Software & Platforms": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/software-${n}.webp`),
  "Cloud & Data Centers": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/cloud-${n}.webp`),
  "Gadgets & Consumer Electronics": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/gadgets-${n}.webp`),
  "Gadgets & Cybersecurity": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/cybersecurity-${n}.webp`),
  "Tech Business & Industry": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/startups-${n}.webp`),
  "Semiconductors & Chips": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/hardware-${n}.webp`),
  "Robotics & Automation": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/robotics-${n}.webp`),
  "Space Technology": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/space-${n}.${n <= 5 ? "webp" : "jpg"}`),
  "Electric Vehicles & Automotive Tech": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/ev-${n}.webp`),
  "Telecommunications & Networks": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/telecom-${n}.webp`),
  "Fintech & Digital Payments": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/fintech-${n}.webp`),
  "Biotechnology & Health Tech": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/health-${n}.webp`),
  "Blockchain": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/blockchain-${n}.webp`),
  "Mobile App Development": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/mobile-${n}.webp`),
  "Internet of Things": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/iot-${n}.webp`),
  "Data Engineering & Analytics": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/data-${n}.webp`),
  "Emerging Technology & Research": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/emerging-${n}.webp`),
  "Technology Policy & Regulations": [1,2,3,4,5,6,7,8,9,10].map((n) => `/images/categories/policy-${n}.webp`),
};
