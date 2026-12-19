import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

interface CategoryPhotos {
  slug: string;
  photoIds: string[];
  imageUrls?: string[];
}

const categories: CategoryPhotos[] = [
  { slug: "ai", photoIds: ["1555255707-c07966088b7b", "1559757175-0eb30cd8c063", "1531746790731-6c087fecd65a", "1488590528505-98d2b5aba04b", "1497366811353-6870744d04b2"] },
  { slug: "software", photoIds: ["1587620962725-abab7fe55159", "1571171637578-41bc2dd41cd2", "1581091226825-a6a2a5aee158", "1531297484001-80022131f5a1", "1519389950473-47ba0277781c"] },
  { slug: "cloud", photoIds: ["1535223289827-42f1e9919769", "1593642532400-2682810df593", "1498050108023-c5249f4df085", "1517336714731-489689fd1ca8", "1526374965328-7f61d4dc18c5"] },
  { slug: "gadgets", photoIds: ["1468495244123-6c6c332eeece", "1498049794561-7780e7231661", "1523275335684-37898b6baf30", "1583394838336-acd977736f90", "1503602642458-232111445657"] },
  { slug: "cybersecurity", photoIds: ["1515879218367-8466d910aaa4", "1555066931-4365d14bab8c", "1587620962725-abab7fe55159", "1571171637578-41bc2dd41cd2", "1531297484001-80022131f5a1"] },
  { slug: "startups", photoIds: ["1556761175-4b46a572b786", "1529107386315-e1a2ed48a620", "1521295121783-8a321d551ad2", "1523995462485-3d171b5c8fa9", "1507679799987-c73779587ccf"] },
  { slug: "hardware", photoIds: ["1496181133206-80ce9b88a853", "1498049794561-7780e7231661", "1468495244123-6c6c332eeece", "1523275335684-37898b6baf30", "1583394838336-acd977736f90"] },
  { slug: "robotics", photoIds: ["1555255707-c07966088b7b", "1488590528505-98d2b5aba04b", "1497366811353-6870744d04b2", "1518770660439-4636190af475", "1593642532400-2682810df593"] },
  {
    slug: "space",
    photoIds: [],
    imageUrls: [
      "https://images-assets.nasa.gov/image/PIA17563/PIA17563~large.jpg",
      "https://images-assets.nasa.gov/image/KSC-20240525-PH-RKL01_0001/KSC-20240525-PH-RKL01_0001~medium.jpg",
      "https://images-assets.nasa.gov/image/iss045e013851/iss045e013851~large.jpg",
      "https://images-assets.nasa.gov/image/iss054e022823/iss054e022823~large.jpg",
      "https://images-assets.nasa.gov/image/PIA07081/PIA07081~small.jpg",
    ],
    
  },

  { slug: "ev", photoIds: ["1492144534655-ae79c964c9d7", "1503376780353-7e6692767b70", "1494976388531-d1058494cdd8", "1533473359331-0135ef1b58bf", "1485291571150-772bcfc10da5"] },
  { slug: "telecom", photoIds: ["1544197150-b99a580bb7a8", "1551288049-bebda4e38f71", "1460925895917-afdab827c52f", "1526374965328-7f61d4dc18c5", "1563986768609-322da13575f3"] },
  { slug: "fintech", photoIds: ["1556761175-b413da4baf72", "1552664730-d307ca884978", "1497366754035-f200968a6e72", "1521737604893-d14cc237f11d", "1522202176988-66273c2fd55f"] },
  { slug: "health", photoIds: ["1579684385127-1ef15d508118", "1584982751601-97dcc096659c", "1579154341098-e4e158cc7f55", "1584515933487-779824d29309", "1576091160550-2173dba999ef"] },
  { slug: "blockchain", photoIds: ["1554224155-8d04cb21cd6c", "1518770660439-4636190af475", "1620712943543-bcc4688e7485", "1559757175-0eb30cd8c063", "1587620962725-abab7fe55159"] },
  { slug: "mobile", photoIds: ["1498049794561-7780e7231661", "1468495244123-6c6c332eeece", "1523275335684-37898b6baf30", "1583394838336-acd977736f90", "1517336714731-489689fd1ca8"] },
  { slug: "iot", photoIds: ["1535223289827-42f1e9919769", "1593642532400-2682810df593", "1526374965328-7f61d4dc18c5", "1550751827-4bd374c3f58b", "1563986768609-322da13575f3"] },
  { slug: "data", photoIds: ["1461749280684-dccba630e2f6", "1587620962725-abab7fe55159", "1556742049-0cfed4f6a45d", "1531297484001-80022131f5a1", "1519389950473-47ba0277781c"] },
  { slug: "emerging", photoIds: ["1561557944-6e7860d1a7eb", "1519389950473-47ba0277781c", "1531746790731-6c087fecd65a", "1555255707-c07966088b7b", "1518770660439-4636190af475"] },
  { slug: "policy", photoIds: ["1556761175-b413da4baf72", "1552664730-d307ca884978", "1497366754035-f200968a6e72", "1521737604893-d14cc237f11d", "1522202176988-66273c2fd55f"] },
];

const outputDirectory = path.join(
  process.cwd(),
  "public",
  "images",
  "categories",
);
mkdirSync(outputDirectory, { recursive: true });

const main = async (): Promise<void> => {
  let downloaded = 0;
  const failures: string[] = [];

  for (const category of categories) {
    const photos = [
      ...category.photoIds.map((photoId) => ({
        url:
          `https://images.unsplash.com/photo-${photoId}` +
          `?fm=webp&fit=crop&w=1280&h=720&q=82&crop=entropy`,
        extension: "webp",
      })),
      ...(category.imageUrls ?? []).map((url) => ({
        url,
        extension: "jpg",
      })),
    ];

    for (let index = 0; index < photos.length; index += 1) {
      const photo = photos[index];
      const fileNumber = index + 6;
      const filePath = path.join(
        outputDirectory,
        `${category.slug}-${fileNumber}.${photo.extension}`,
      );

      try {
        const response = await fetch(photo.url, {
          headers: { "User-Agent": "TechFeed/1.0" },
        });
        if (!response.ok) {
          failures.push(`${category.slug}-${fileNumber}: HTTP ${response.status}`);
          continue;
        }
        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.includes("image")) {
          failures.push(`${category.slug}-${fileNumber}: invalid content type`);
          continue;
        }
        writeFileSync(filePath, Buffer.from(await response.arrayBuffer()));
        downloaded += 1;
      } catch (error) {
        failures.push(
          `${category.slug}-${fileNumber}: ${error instanceof Error ? error.message : "unknown error"}`,
        );
      }
    }
  }

  console.log(JSON.stringify({ downloaded, failures }, null, 2));
};

void main();
