import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

interface CategoryPhotos {
  slug: string;
  photoIds: string[];
}

const categories: CategoryPhotos[] = [
  { slug: "ai", photoIds: ["1485827404703-89b55fcc595e", "1677442136019-21780ecad995", "1561557944-6e7860d1a7eb", "1620712943543-bcc4688e7485", "1518770660439-4636190af475"] },
  { slug: "software", photoIds: ["1498050108023-c5249f4df085", "1461749280684-dccba630e2f6", "1515879218367-8466d910aaa4", "1555066931-4365d14bab8c", "1551650975-87deedd944c3"] },
  { slug: "cloud", photoIds: ["1558494949-ef010cbdcc31", "1451187580459-43490279c0fa", "1544197150-b99a580bb7a8", "1551288049-bebda4e38f71", "1516321318423-f06f85e504b3"] },
  { slug: "gadgets", photoIds: ["1496181133206-80ce9b88a853", "1517336714731-489689fd1ca8", "1516321165247-4aa89a48be28", "1542751371-adc38448a05e", "1505740420928-5e560c06d30e"] },
  { slug: "cybersecurity", photoIds: ["1550751827-4bd374c3f58b", "1563986768609-322da13575f3", "1526374965328-7f61d4dc18c5", "1461749280684-dccba630e2f6", "1558494949-ef010cbdcc31"] },
  { slug: "startups", photoIds: ["1556761175-b413da4baf72", "1552664730-d307ca884978", "1497366754035-f200968a6e72", "1521737604893-d14cc237f11d", "1522202176988-66273c2fd55f"] },
  { slug: "hardware", photoIds: ["1518770660439-4636190af475", "1516321318423-f06f85e504b3", "1535223289827-42f1e9919769", "1593642532400-2682810df593", "1517336714731-489689fd1ca8"] },
  { slug: "robotics", photoIds: ["1485827404703-89b55fcc595e", "1559757175-0eb30cd8c063", "1561557944-6e7860d1a7eb", "1519389950473-47ba0277781c", "1531746790731-6c087fecd65a"] },
  { slug: "space", photoIds: ["1451187580459-43490279c0fa", "1446776811953-b23d57bd21aa", "1462331940025-496dfbfc7564", "1543722530-d2c3201371e7", "1517976547714-720226b864c1"] },
  { slug: "ev", photoIds: ["1597404294360-feeeda04612e", "1593941707882-a5bba14938c7", "1615906655593-ad0386982a0f", "1556189250-72ba954cfc2b", "1549317661-bd32c8ce0db2"] },
  { slug: "telecom", photoIds: ["1516321318423-f06f85e504b3", "1451187580459-43490279c0fa", "1558494949-ef010cbdcc31", "1531297484001-80022131f5a1", "1518770660439-4636190af475"] },
  { slug: "fintech", photoIds: ["1551288049-bebda4e38f71", "1460925895917-afdab827c52f", "1554224155-8d04cb21cd6c", "1556742049-0cfed4f6a45d", "1512941937669-90a1b58e7e9c"] },
  { slug: "health", photoIds: ["1576091160399-112ba8d25d1d", "1532187863486-abf9dbad1b69", "1538108149393-fbbd81895907", "1559757148-5c350d0d3c56", "1582719478250-c89cae4dc85b"] },
  { slug: "blockchain", photoIds: ["1639762681485-074b7f938ba0", "1621761191319-c6fb62004040", "1526374965328-7f61d4dc18c5", "1516245834210-c4c142787335", "1460925895917-afdab827c52f"] },
  { slug: "mobile", photoIds: ["1512941937669-90a1b58e7e9c", "1551650975-87deedd944c3", "1555774698-0b77e0d5fac6", "1512428559087-560fa5ceab42", "1496181133206-80ce9b88a853"] },
  { slug: "iot", photoIds: ["1558346490-a72e53ae2d4f", "1518770660439-4636190af475", "1556761175-b413da4baf72", "1558494949-ef010cbdcc31", "1507925921958-8a62f3d1a50d"] },
  { slug: "data", photoIds: ["1551288049-bebda4e38f71", "1460925895917-afdab827c52f", "1558494949-ef010cbdcc31", "1515879218367-8466d910aaa4", "1554224155-8d04cb21cd6c"] },
  { slug: "emerging", photoIds: ["1535223289827-42f1e9919769", "1500530855697-b586d89ba3ee", "1677442136019-21780ecad995", "1451187580459-43490279c0fa", "1485827404703-89b55fcc595e"] },
  { slug: "policy", photoIds: ["1529107386315-e1a2ed48a620", "1521295121783-8a321d551ad2", "1523995462485-3d171b5c8fa9", "1507679799987-c73779587ccf", "1520607162513-77705c0f0d4a"] },
];

const outputDirectory = path.join(process.cwd(), "public", "images", "categories");
mkdirSync(outputDirectory, { recursive: true });

const main = async (): Promise<void> => {
  let downloaded = 0;
  const failures: string[] = [];

  for (const category of categories) {
    for (let index = 0; index < category.photoIds.length; index += 1) {
      const photoId = category.photoIds[index];
      const url =
        `https://images.unsplash.com/photo-${photoId}` +
        `?fm=webp&fit=crop&w=1280&h=720&q=82&crop=entropy`;
      const filePath = path.join(
        outputDirectory,
        `${category.slug}-${index + 1}.webp`,
      );

      try {
        const response = await fetch(url, {
          headers: { "User-Agent": "TechFeed/1.0" },
        });
        if (!response.ok) {
          failures.push(`${category.slug}-${index + 1}: HTTP ${response.status}`);
          continue;
        }
        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.includes("image")) {
          failures.push(`${category.slug}-${index + 1}: invalid content type`);
          continue;
        }
        const bytes = Buffer.from(await response.arrayBuffer());
        writeFileSync(filePath, bytes);
        downloaded += 1;
      } catch (error) {
        failures.push(
          `${category.slug}-${index + 1}: ${error instanceof Error ? error.message : "unknown error"}`,
        );
      }
    }
  }

  console.log(
    JSON.stringify(
      { categories: categories.length, downloaded, failures },
      null,
      2,
    ),
  );
};

void main();
