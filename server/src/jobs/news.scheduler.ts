import cron from "node-cron";
import { fetchArsTechnicalNews } from "../services/arsTechnica.service";
import { fetchTheVergeNews } from "../services/theVerge.service";
import { fetchTechCrunchNews } from "../services/techCrunch.service";
import { fetchBbcTechnologyNews } from "../services/bbcTechnology.service";
import { fetchTheRegisterNews } from "../services/theRegister.service";
import { newsSources } from "../config/newsSources";
import { fetchConfiguredRssSource } from "../services/configuredRss.service";

const existingSourceFetchers = [
    { name: "Ars Technica", fetch: fetchArsTechnicalNews },
    { name: "The Verge", fetch: fetchTheVergeNews },
    { name: "TechCrunch", fetch: fetchTechCrunchNews },
    { name: "BBC Technology", fetch: fetchBbcTechnologyNews },
    { name: "The Register", fetch: fetchTheRegisterNews },
];

const existingSourceNames = new Set(
    existingSourceFetchers.map(({ name }) => name),
);
const sourceFetchers = [
    ...existingSourceFetchers,
    ...newsSources
        .filter(({ name }) => !existingSourceNames.has(name))
        .map(({ name }) => ({
            name,
            fetch: () => fetchConfiguredRssSource(name),
        })),
];

export const scheduleNewsFetch = () => {
    cron.schedule('*/30 * * * *', async () => {
        console.log('Fetching news from configured RSS sources...');
        const results = await Promise.all(
            sourceFetchers.map(({ name, fetch }) =>
                fetch().then(
                    () => ({ name, success: true as const }),
                    (error: unknown) => ({ name, success: false as const, error }),
                ),
            ),
        );

        for (const result of results) {
            if (result.success) {
                console.log(`${result.name} news fetched successfully.`);
            } else {
                console.error(`Error fetching ${result.name} news:`, result.error);
            }
        }
    });
    console.log('News Scheduler started: Fetching configured RSS sources every 30 minutes.');
};
